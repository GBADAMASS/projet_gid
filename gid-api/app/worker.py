"""Tâches de fond (Celery + Redis) et planification (celery beat).

    celery -A app.worker worker     # exécute les tâches
    celery -A app.worker beat       # planificateur

Chaque tâche traite chaque pays séparément : jamais deux bases dans la même transaction.
"""
import asyncio
import logging
from collections.abc import Awaitable, Callable
from typing import Any

from celery import Celery
from celery.schedules import crontab

from app.core.config import get_settings
from app.db.session import databases
from app.modules import load_models

load_models()
log = logging.getLogger("gid.worker")

celery = Celery("gid", broker=get_settings().redis_url, backend=get_settings().redis_url)
celery.conf.update(timezone="UTC", task_acks_late=True, worker_prefetch_multiplier=1, task_default_queue="gid")
app = celery  # nom attendu par « celery -A app.worker »


def _run(coro_factory: Callable[[], Awaitable[Any]]) -> Any:
    async def wrapper() -> Any:
        try:
            return await coro_factory()
        finally:
            await databases.dispose()  # moteurs liés à cette boucle : on les ferme avant de la quitter
    return asyncio.run(wrapper())


@celery.task(name="gid.deliver_webhooks")
def deliver_webhooks() -> dict[str, Any]:
    from app.modules.integrations.service import deliver_pending

    async def run() -> dict[str, Any]:
        out = {}
        for country in databases.countries():
            async with databases.session(country) as s:
                out[country] = await deliver_pending(s)
        return out
    return _run(run)


@celery.task(name="gid.dispatch_notifications")
def dispatch_notifications() -> dict[str, int]:
    from app.modules.integrations.notifications import dispatch_pending

    async def run() -> dict[str, int]:
        out = {}
        for country in databases.countries():
            async with databases.session(country) as s:
                out[country] = await dispatch_pending(s, country)
        return out
    return _run(run)


@celery.task(name="gid.verify_audit_chains")
def verify_audit_chains() -> dict[str, Any]:
    """Vérification quotidienne : toute rupture de la chaîne d'audit est signalée (journal ERROR)."""
    from app.core.audit import verify_chain
    from app.db.session import CENTRAL

    async def run() -> dict[str, Any]:
        out = {}
        for key in [CENTRAL, *databases.countries()]:
            async with databases.session(key) as s:
                report = await verify_chain(s, central=key == CENTRAL)
            out[key] = report.__dict__
            if not report.ok:
                log.error("AUDIT %s : %s", key, report.message)
        return out
    return _run(run)


@celery.task(name="gid.submit_anchors")
def submit_anchors() -> dict[str, Any]:
    """Soumet au réseau les ancres en file de chaque pays (BLK-02 : asynchrone, nouvel essai si indisponible)."""
    from app.modules.blockchain.service import submit_pending

    async def run() -> dict[str, Any]:
        out = {}
        for country in databases.countries():
            async with databases.session(country) as s:
                out[country] = await submit_pending(s, country)
        return out
    return _run(run)


@celery.task(name="gid.detect_overdue")
def detect_overdue() -> dict[str, Any]:
    """REC : ouvre chaque jour les dossiers de retard des échéances VTE échues et non soldées, pays par pays."""
    from app.modules.rec.integration import RecIntegrationService

    async def run() -> dict[str, Any]:
        out = {}
        for country in databases.countries():
            async with databases.session(country) as s:
                out[country] = await RecIntegrationService.detect_overdue_installments(s)
                await s.commit()
        return out
    return _run(run)


@celery.task(name="gid.backup_country")
def backup_country(country: str) -> dict[str, Any]:
    from app.modules.security.backups import run_backup

    async def run() -> dict[str, Any]:
        r = await run_backup(country)
        return {"status": r.status, "message": r.message}
    return _run(run)


@celery.task(name="gid.backup_all")
def backup_all() -> None:
    for country in databases.countries():
        backup_country.delay(country)


celery.conf.beat_schedule = {
    "webhooks": {"task": "gid.deliver_webhooks", "schedule": 30.0},
    "ancres-blockchain": {"task": "gid.submit_anchors", "schedule": 60.0},
    "notifications": {"task": "gid.dispatch_notifications", "schedule": 15.0},
    "retards-echeances": {"task": "gid.detect_overdue", "schedule": crontab(hour=0, minute=30)},
    "audit-quotidien": {"task": "gid.verify_audit_chains", "schedule": crontab(hour=2, minute=0)},
    "sauvegarde-nocturne": {"task": "gid.backup_all", "schedule": crontab(hour=1, minute=30)},
}
