"""Sauvegardes (SEC-08) : pg_dump de chaque base, puis restauration testée dans une base temporaire.

Lancé chaque nuit par Celery (app/worker.py) ou à la demande (POST /api/v1/admin/backups).
"""
import os
import subprocess
from datetime import UTC, datetime, timedelta
from pathlib import Path

from sqlalchemy import select

from app.core.config import get_settings
from app.db.session import CENTRAL, databases
from app.modules.security.models import BackupRun


def _env() -> dict[str, str]:
    s = get_settings()
    return {**os.environ, "PGHOST": s.db_host, "PGPORT": str(s.db_port), "PGUSER": s.db_user, "PGPASSWORD": s.db_password}


def _run(args: list[str]) -> None:
    subprocess.run(args, check=True, env=_env(), capture_output=True, text=True, timeout=3600)


def dump_and_test(db_name: str, target_dir: Path) -> tuple[Path, int]:
    """Sauvegarde une base et la restaure dans <base>_restore_test pour prouver qu'elle est exploitable."""
    stamp = datetime.now(UTC).strftime("%Y%m%dT%H%M%SZ")
    target_dir.mkdir(parents=True, exist_ok=True)
    path = target_dir / f"{db_name}-{stamp}.dump"
    _run(["pg_dump", "--format=custom", f"--file={path}", db_name])
    test_db = f"{db_name}_restore_test"
    _run(["dropdb", "--if-exists", test_db])
    _run(["createdb", test_db])
    try:
        _run(["pg_restore", "--no-owner", f"--dbname={test_db}", str(path)])
    finally:
        _run(["dropdb", "--if-exists", test_db])
    return path, path.stat().st_size


def prune(db_name: str, target_dir: Path, *, now: datetime | None = None) -> int:
    """Rétention : supprime les sauvegardes plus anciennes que BACKUP_RETENTION_DAYS, en gardant toujours
    les BACKUP_KEEP_MIN plus récentes de la base (même si plus aucune sauvegarde récente n'a réussi)."""
    settings = get_settings()
    limit = (now or datetime.now(UTC)) - timedelta(days=settings.backup_retention_days)
    files = sorted(target_dir.glob(f"{db_name}-*.dump"), key=lambda p: p.stat().st_mtime, reverse=True)
    removed = 0
    for path in files[settings.backup_keep_min:]:
        if datetime.fromtimestamp(path.stat().st_mtime, UTC) < limit:
            path.unlink(missing_ok=True)
            removed += 1
    return removed


async def run_backup(country: str) -> BackupRun:
    """Sauvegarde la base du pays (et la base centrale avec le premier pays), trace le résultat dans le pays."""
    settings = get_settings()
    async with databases.session(country) as session:
        run = BackupRun(status="running")
        session.add(run)
        await session.commit()
        try:
            names = [settings.database_name(country)]
            if country == databases.countries()[0]:
                names.append(settings.database_name(CENTRAL))
            total, paths, pruned = 0, [], 0
            for name in names:
                path, size = dump_and_test(name, Path(settings.backup_dir))
                total += size
                paths.append(str(path))
                pruned += prune(name, Path(settings.backup_dir))  # seulement après une sauvegarde réussie
            run.status, run.restore_tested, run.restore_ok = "succeeded", True, True
            run.file_path, run.size_bytes = ";".join(paths), total
            run.message = "Sauvegarde et restauration de contrôle réussies." + (
                f" {pruned} ancienne(s) sauvegarde(s) supprimée(s) (rétention {settings.backup_retention_days} jours)."
                if pruned else "")
        except (subprocess.SubprocessError, OSError) as exc:
            detail = getattr(exc, "stderr", "") or str(exc)
            run.status, run.restore_ok, run.message = "failed", False, f"Échec : {detail[:500]}"
        run.finished_at = datetime.now(UTC)
        await session.commit()
        return run


async def latest(country: str, limit: int = 30) -> list[BackupRun]:
    async with databases.session(country) as session:
        return list((await session.execute(select(BackupRun).order_by(BackupRun.id.desc()).limit(limit))).scalars())
