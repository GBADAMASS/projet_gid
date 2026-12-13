"""Sauvegarde restaurée (SEC-08) et briques communes (argent, identifiants)."""
import pytest

from app.core.ids import uuid7
from app.core.money import apply_rate, round_to, split_evenly
from app.modules.security.backups import run_backup


async def test_backup_is_restored_successfully_in_a_test_database():
    run = await run_backup("ML")
    assert run.status == "succeeded", run.message
    assert run.restore_tested and run.restore_ok and run.size_bytes and run.size_bytes > 0


@pytest.mark.parametrize("amount,bp,mode,expected", [
    (100_000, 3000, "nearest", 30_000), (99_999, 3333, "down", 33_329), (99_999, 3333, "up", 33_330),
    (5, 5000, "nearest", 3),
])
def test_rates_are_integer_and_explicitly_rounded(amount, bp, mode, expected):
    assert apply_rate(amount, bp, mode) == expected


def test_last_installment_settles_the_total():
    parts = split_evenly(100_000, 3)
    assert parts == [33_333, 33_333, 33_334] and sum(parts) == 100_000
    assert round_to(1_234, 5) == 1_235 and round_to(1_232, 5, "down") == 1_230


def test_uuid7_is_time_ordered_and_versioned():
    ids = [uuid7() for _ in range(50)]
    assert all(i.version == 7 for i in ids)
    assert [i.int >> 80 for i in ids] == sorted(i.int >> 80 for i in ids)


def test_backup_retention_keeps_recent_and_minimum(tmp_path):
    import os
    from datetime import UTC, datetime, timedelta

    from app.modules.security.backups import prune

    now = datetime.now(UTC)
    ages = [1, 10, 40, 50, 60, 70]  # jours
    for i, days in enumerate(ages):
        f = tmp_path / f"gid_togo-{i}.dump"
        f.write_bytes(b"x")
        ts = (now - timedelta(days=days)).timestamp()
        os.utime(f, (ts, ts))
    (tmp_path / "gid_niger-0.dump").write_bytes(b"x")  # autre base : jamais touchée
    removed = prune("gid_togo", tmp_path, now=now)
    left = sorted(p.name for p in tmp_path.glob("gid_togo-*.dump"))
    # 3 plus récentes gardées (1, 10, 40 j) ; 50, 60, 70 j supprimées (> 30 j).
    assert removed == 3 and left == ["gid_togo-0.dump", "gid_togo-1.dump", "gid_togo-2.dump"]
    assert (tmp_path / "gid_niger-0.dump").exists()
