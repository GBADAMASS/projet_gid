"""Module BLK · Ancrage blockchain (UC-15).

Flux :
1. `request_anchor` — appelé par les autres modules dans LEUR transaction : calcule
   l'empreinte canonique du document et crée la demande de façon idempotente
   (objet_type + objet_id + hash uniques). Aucune donnée personnelle n'est transmise.
2. `submit_pending` — tâche worker : soumet les empreites `en_file` au réseau
   (adaptateur mock en développement), enregistre tx_id/bloc, et écrit le registre
   central `anchor_registry` (ajout seul). Réseau indisponible → nouvel essai.
3. `verify` — scan QR : recoupe l'ancre locale avec le registre central et journalise.
"""
import hashlib
import json
import logging
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.errors import BusinessRule, NotFound
from app.db.session import CENTRAL, databases
from app.modules.blockchain.models import OBJECT_TYPES, Anchor

log = logging.getLogger("gid.blockchain")

MAX_ATTEMPTS = 10


# ── Empreinte canonique ────────────────────────────────────────────────────────────────

def canonical_hash(payload: Any) -> str:
    """SHA-256 de la sérialisation canonique (clés triées) — même donnée, même empreinte."""
    blob = json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False, default=str)
    return hashlib.sha256(blob.encode("utf-8")).hexdigest()


def payload_hash(payload: dict[str, Any]) -> str:
    """Empreinte d'un objet métier : le payload ne doit contenir AUCUNE donnée personnelle."""
    return canonical_hash(payload)


# ── Demande d'ancrage (idempotente) ────────────────────────────────────────────────────

async def request_anchor(session: AsyncSession, *, objet_type: str, objet_id: UUID,
                         payload: dict[str, Any]) -> tuple[Anchor, bool]:
    """Crée la demande d'ancrage dans la transaction appelante.

    Retourne (ancre, créée) — `créée=False` si la même empreinte était déjà demandée
    (le consommateur ne doit pas soumettre deux fois : BLK-01)."""
    if objet_type not in OBJECT_TYPES:
        raise BusinessRule(f"Type d'objet inconnu : {objet_type}.",
                           fields={"objetType": f"Valeurs : {', '.join(OBJECT_TYPES)}"})
    h = payload_hash(payload)
    existing = (await session.execute(select(Anchor).where(
        Anchor.objet_type == objet_type, Anchor.objet_id == objet_id, Anchor.hash == h))).scalar_one_or_none()
    if existing is not None:
        return existing, False
    await session.execute(
        insert(Anchor).values(objet_type=objet_type, objet_id=objet_id, hash=h)
        .on_conflict_do_nothing(constraint="uq_anchor_objet_hash"))
    anchor = (await session.execute(select(Anchor).where(
        Anchor.objet_type == objet_type, Anchor.objet_id == objet_id, Anchor.hash == h))).scalar_one()
    return anchor, True


# ── Réseau : adaptateur ────────────────────────────────────────────────────────────────

async def _network_anchor(hash_hex: str) -> tuple[str, int, str]:
    """Soumet l'empreinte au réseau. Retourne (tx_id, bloc, canal).

    Développement : réseau simulé déterministe (même empreinte → même tx). En production,
    brancher ici l'appel au réseau privé du pays (variable BLOCKCHAIN_DRIVER/URL)."""
    settings = get_settings()
    driver = settings.blockchain_driver
    if driver == "mock":
        digest = hashlib.sha256(f"gid-anchor:{hash_hex}".encode()).hexdigest()
        bloc = 8_000_000 + int(digest[:8], 16) % 1_000_000
        return f"0x{digest}", bloc, "mock"
    # Réseau privé : à implémenter avec l'URL du fournisseur (BLOCKCHAIN_URL).
    raise BusinessRule("Réseau blockchain non configuré.", code="reseau_absent")


# ── Soumission au réseau (worker) ──────────────────────────────────────────────────────

async def submit_pending(session: AsyncSession, country: str, *, limit: int = 50) -> dict[str, int]:
    """Traite la file `en_file` du pays : ancre ce qui peut l'être, réessaie le reste."""
    rows = list((await session.execute(
        select(Anchor).where(Anchor.statut == "en_file").order_by(Anchor.created_at).limit(limit)
        .with_for_update(skip_locked=True))).scalars())
    stats = {"ancre": 0, "retry": 0, "echec": 0}
    for anchor in rows:
        anchor.tentatives += 1
        try:
            tx_id, bloc, canal = await _network_anchor(anchor.hash)
        except Exception as exc:  # noqa: BLE001 — réseau indisponible : file d'attente, nouvel essai
            log.warning("Ancrage %s en échec (essai %s) : %s", anchor.id, anchor.tentatives, exc)
            if anchor.tentatives >= MAX_ATTEMPTS:
                anchor.statut = "echec"
                stats["echec"] += 1
            else:
                stats["retry"] += 1
            continue
        anchor.tx_id, anchor.bloc, anchor.canal_reseau = tx_id, bloc, canal
        anchor.ancre_le, anchor.statut = datetime.now(UTC), "ancre"
        stats["ancre"] += 1
        await _register_central(anchor, tx_id, country)
    await session.commit()
    return stats


async def _register_central(anchor: Anchor, tx_id: str, country: str) -> None:
    """Registre central des ancres (ajout seul) — prouve l'existence sans données métier."""
    from app.modules.blockchain.models import AnchorRegistry
    try:
        async with databases.session(CENTRAL) as s:
            existing = (await s.execute(select(AnchorRegistry).where(
                AnchorRegistry.country_code == country, AnchorRegistry.objet_type == anchor.objet_type,
                AnchorRegistry.hash == anchor.hash, AnchorRegistry.tx_id == tx_id))).scalar_one_or_none()
            if existing is None:
                s.add(AnchorRegistry(country_code=country, objet_type=anchor.objet_type,
                                     hash=anchor.hash, tx_id=tx_id, ancre_le=anchor.ancre_le))
                await s.commit()
    except Exception as exc:  # noqa: BLE001 — le registre central ne doit jamais bloquer l'ancrage pays
        log.error("Registre central non mis à jour pour l'ancre %s : %s", anchor.id, exc)


async def retry_anchor(session: AsyncSession, anchor: Anchor) -> Anchor:
    """Remet une ancre en échec dans la file (action supervisée)."""
    if anchor.statut != "echec":
        raise BusinessRule("Seule une ancre en échec peut être relancée.")
    anchor.statut, anchor.tentatives = "en_file", 0
    return anchor


# ── Vérification publique (scan QR) ────────────────────────────────────────────────────

async def verify(session: AsyncSession, anchor_id: UUID, country: str,
                 *, user_id: UUID | None = None) -> dict[str, Any]:
    """Recoupe l'ancre de la base pays avec le registre central. Journalise chaque vérification."""
    from app.modules.blockchain.models import VerificationLog

    anchor = await session.get(Anchor, anchor_id)
    if anchor is None:
        raise NotFound("Ancre introuvable.")
    registry = await _registry_lookup(anchor, country)
    conforme = bool(registry and registry.get("txId") and registry["hash"] == anchor.hash
                    and anchor.statut == "ancre")
    session.add(VerificationLog(objet_type=anchor.objet_type, objet_id=anchor.objet_id,
                                hash_calcule=anchor.hash, hash_ancre=registry.get("hash") if registry else None,
                                conforme=conforme, verifie_par=user_id, verifie_le=datetime.now(UTC)))
    await session.commit()
    return {
        "anchorId": str(anchor.id), "objetType": anchor.objet_type, "objetId": str(anchor.objet_id),
        "hash": anchor.hash, "statut": anchor.statut, "txId": anchor.tx_id, "bloc": anchor.bloc,
        "ancreLe": anchor.ancre_le.isoformat() if anchor.ancre_le else None,
        "canalReseau": anchor.canal_reseau, "conforme": conforme,
        "registry": registry,
    }


async def _registry_lookup(anchor: Anchor, country: str) -> dict[str, Any] | None:
    """Recherche l'empreinte dans le registre central du pays (la plus récente si plusieurs)."""
    from app.modules.blockchain.models import AnchorRegistry

    try:
        async with databases.session(CENTRAL) as s:
            row = (await s.execute(
                select(AnchorRegistry)
                .where(AnchorRegistry.objet_type == anchor.objet_type, AnchorRegistry.hash == anchor.hash,
                       AnchorRegistry.country_code == country)
                .order_by(AnchorRegistry.ancre_le.desc()).limit(1))).scalar_one_or_none()
            if row is None:
                return None
            return {"hash": row.hash, "txId": row.tx_id, "ancreLe": row.ancre_le.isoformat(),
                    "country": row.country_code}
    except Exception as exc:  # noqa: BLE001
        log.warning("Registre central illisible : %s", exc)
        return None
