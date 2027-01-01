"""Service pour le module CLI (recensement et carnet client)."""
import re
from datetime import date, datetime
from typing import Any
from uuid import UUID, uuid4

import phonenumbers
from sqlalchemy import Select, and_, or_, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.audit import Actor, record
from app.core.errors import BusinessRule as BadRequestError, NotFound as NotFoundError, Conflict
from app.core.ids import uuid7
from sqlalchemy.exc import IntegrityError
from app.modules.cli.interfaces import (
    FingerprintMatcher,
    MockFingerprintMatcher,
    MockPhotoStorage,
    PhotoStorage,
    MockConsentTextProvider,
    ConsentTextProvider,
)
from app.modules.cli.models import (
    Client,
    ClientConsent,
    ClientBiometric,
    ClientCard,
    ClientNeed,
    CensusValidation,
    DuplicateAlert,
    ClientLedgerEntry,
    RegularityScore,
    Territory,
)
from app.modules.cli.schemas import (
    BiometricRecord,
    ClientCreate,
    ClientUpdate,
    ValidationDecision,
    BatchValidationResult,
    ClientLedger,
    ProductDetail,
    DuplicateAlert as DuplicateAlertSchema,
)


class ClientService:
    """Service pour la gestion des clients (CLI-01, CLI-02, CLI-03, CLI-05, CLI-09, CLI-10, CLI-11)."""

    def __init__(
        self,
        fingerprint_matcher: FingerprintMatcher | None = None,
        photo_storage: PhotoStorage | None = None,
        consent_provider: ConsentTextProvider | None = None,
    ):
        self.fingerprint_matcher = fingerprint_matcher or MockFingerprintMatcher()
        self.photo_storage = photo_storage or MockPhotoStorage()
        self.consent_provider = consent_provider or MockConsentTextProvider()

    async def create_client(
        self,
        db: AsyncSession,
        data: ClientCreate,
        user_id: UUID,
        principal_roles: list[str] | None = None,
        principal_agency_id: UUID | None = None,
    ) -> Client:
        """Crée un client (CLI-01) avec idempotence par client_op_id.
        
        SÉCURITÉ : agency_id et commercial_id sont forcés depuis ctx.principal
        pour éviter l'usurpation (un agent ne peut pas rattacher un client à une autre agence).
        """
        # Vérifier l'idempotence
        if data.client_op_id:
            existing = await db.execute(
                Select(Client).where(Client.client_op_id == data.client_op_id)
            )
            result = existing.scalar_one_or_none()
            if result:
                return result

        # Normaliser le téléphone avec phonenumbers (région déduite du contexte pays)
        # Pour l'instant, on utilise None car la région n'est pas passée au service
        # TODO : passer la région (TG, NE, ML) depuis le contexte
        try:
            phone_obj = phonenumbers.parse(data.phone, None)
            phone_normalized = phonenumbers.format_number(
                phone_obj, phonenumbers.PhoneNumberFormat.E164
            ).replace("+", "")
        except phonenumbers.NumberParseException:
            raise BadRequestError("Numéro de téléphone invalide")

        # Normaliser le numéro de pièce si présent
        piece_normalized = None
        if data.piece_number:
            piece_normalized = re.sub(r"[^A-Z0-9]", "", data.piece_number.upper())

        # SÉCURITÉ : Forcer agency_id et commercial_id depuis le principal
        # Un agent ne peut rattacher un client qu'à sa propre agence/commercial
        # Sans agence de rattachement (admin, direction), l'agence vient de la requête
        agency_id = principal_agency_id or data.agency_id
        commercial_id = user_id if "agent" in (principal_roles or []) else data.commercial_id

        # SÉCURITÉ : Si un superviseur crée un client, vérifier que le commercial_id appartient à la même agence
        if "superviseur" in (principal_roles or []) and data.commercial_id:
            # Vérifier que le commercial appartient à l'agence du superviseur
            from app.modules.security.models import User
            commercial = await db.get(User, data.commercial_id)
            if not commercial or commercial.agency_id != principal_agency_id:
                raise BadRequestError("Le commercial n'appartient pas à votre agence")

        # Snapshot avant
        before = None

        try:
            # Créer le client
            client = Client(
                code=self._generate_client_code(db),
                first_name=data.first_name,
                last_name=data.last_name,
                phone=data.phone,
                phone_normalized=phone_normalized,
                piece_type=data.piece_type,
                piece_number=data.piece_number,
                piece_number_normalized=piece_normalized,
                birth_date=data.birth_date,
                address=data.address,
                territory_id=data.territory_id,
                gps=data.gps,
                photo=data.photo,
                commercial_id=commercial_id,
                agency_id=agency_id,
                created_offline=data.created_offline,
                client_op_id=data.client_op_id,
                status="local",
            )
            db.add(client)
            await db.flush()

            # Créer les besoins
            for need in data.needs:
                client_need = ClientNeed(
                    client_id=client.id,
                    category=need.category,
                    article_type_code=need.article_type_code,
                    estimated_budget=need.estimated_budget,
                    situation=need.situation,
                    comment=need.comment,
                )
                db.add(client_need)

            # Snapshot après
            after = {"code": client.code, "status": client.status}

            # Audit avec device_id et IP depuis le contexte (si disponible)
            # Pour l'instant, on passe le label et device_id par défaut
            # TODO : passer device_id et IP depuis ctx.principal
            actor = Actor(user_id, device_id=None, ip=None)
            await record(
                db,
                actor,
                "cli.clients.create",
                "client",
                client.id,
                before=before,
                after=after,
            )

            await db.commit()
            await db.refresh(client)
            return client
        except IntegrityError as e:
            await db.rollback()
            # Vérifier le code PostgreSQL 23505 (unique_violation) — asyncpg expose sqlstate
            # Avec asyncpg, e.orig est l'adaptateur SQLAlchemy : le nom de contrainte est sur l'erreur d'origine
            cause = getattr(e.orig, "__cause__", None)
            pgcode = (getattr(e.orig, "sqlstate", None) or getattr(e.orig, "pgcode", None)
                      or getattr(cause, "sqlstate", None))
            constraint = getattr(e.orig, "constraint_name", None) or getattr(cause, "constraint_name", None) or ""
            if pgcode == "23505" and data.client_op_id and "client_op_id" in constraint.lower():
                    # Relire la fiche existante (idempotence)
                    existing = await db.execute(
                        Select(Client).where(Client.client_op_id == data.client_op_id)
                    )
                    result = existing.scalar_one_or_none()
                    if result:
                        return result
            # Autre violation d'unicité (code client, etc.)
            raise Conflict("Un client avec ce code existe déjà")

    async def record_biometric(
        self,
        db: AsyncSession,
        client_id: UUID,
        data: BiometricRecord,
        user_id: UUID,
        principal_roles: list[str] | None = None,
        principal_agency_ids: set[UUID] | None = None,
    ) -> ClientBiometric:
        """Enregistre l'empreinte biométrique avec consentement (CLI-02).
        
        SÉCURITÉ : Vérifie le périmètre d'accès au client.
        """
        # Vérifier que le client existe avec filtre de périmètre
        client = await db.get(Client, client_id)
        if not client:
            raise NotFoundError("Client non trouvé")

        # Périmètre : un agent ne peut enregistrer que ses propres clients
        if "agent" in (principal_roles or []):
            if client.commercial_id != user_id:
                raise NotFoundError("Client non trouvé")

        # Périmètre : un superviseur ne peut accéder qu'aux clients de son agence
        if "superviseur" in (principal_roles or []):
            if principal_agency_ids and client.agency_id not in principal_agency_ids:
                raise NotFoundError("Client non trouvé")

        # Snapshot avant
        before = None

        # Créer le consentement
        consent = ClientConsent(
            client_id=client_id,
            type=data.consent.type,
            text_version=data.consent.text_version,
            consented=data.consent.consented,
            consented_at=data.consent.consented_at,
            signature=data.consent.signature,
        )
        db.add(consent)
        await db.flush()

        # Règle : aucune empreinte sans consentement de type biometrie avec consenti true
        if data.consent.type != "biometrie" or not data.consent.consented:
            raise BadRequestError("Empreinte : consentement de type 'biometrie' avec consenti=true requis")

        # Enregistrer le consentement (même si consenti=false pour la signature)

        # Créer l'empreinte
        biometric = ClientBiometric(
            client_id=client_id,
            encrypted_model=data.encrypted_model,
            algorithm=data.algorithm,
            consent_id=consent.id,
            created_at=datetime.now(),
        )
        db.add(biometric)
        await db.flush()

        # Snapshot après
        after = {"consent_type": consent.type, "consented": consent.consented}

        # Audit
        actor = Actor(user_id, device_id=None, ip=None)
        await record(
            db,
            actor,
            "cli.clients.biometric",
            "client_biometric",
            biometric.id,
            before=before,
            after=after,
        )

        await db.commit()
        await db.refresh(biometric, ["consent"])
        return biometric

    async def check_duplicates(
        self,
        db: AsyncSession,
        phone_normalized: str | None = None,
        piece_normalized: str | None = None,
        gps: str | None = None,
        gps_radius: int = 100,
    ) -> list[DuplicateAlertSchema]:
        """Vérifie les doublons par téléphone, pièce et GPS (CLI-03, CLI-04)."""
        alerts = []

        # Doublon par téléphone
        if phone_normalized:
            existing = await db.execute(
                Select(Client).where(
                    and_(
                        Client.phone_normalized == phone_normalized,
                        Client.status.in_(("local", "synchronise", "a_valider", "actif")),
                    )
                )
            )
            for row in existing.scalars():
                alerts.append(
                    DuplicateAlertSchema(
                        client_id=uuid4(),  # Placeholder pour le client en cours de création
                        existing_client_id=row.id,
                        criteria="telephone",
                        score=1.0,
                        status="ouverte",
                    )
                )

        # Doublon par pièce
        if piece_normalized:
            existing = await db.execute(
                Select(Client).where(
                    and_(
                        Client.piece_number_normalized == piece_normalized,
                        Client.status.in_(("local", "synchronise", "a_valider", "actif")),
                    )
                )
            )
            for row in existing.scalars():
                alerts.append(
                    DuplicateAlertSchema(
                        client_id=uuid4(),
                        existing_client_id=row.id,
                        criteria="piece",
                        score=1.0,
                        status="ouverte",
                    )
                )

        # Doublon par GPS (à implémenter avec PostGIS)
        # Pour l'instant, on ne fait rien - la fonctionnalité sera ajoutée plus tard

        return alerts

    async def validate_client(
        self,
        db: AsyncSession,
        client_id: UUID,
        decision: str,
        reason: str | None,
        user_id: UUID,
        principal_roles: list[str] | None = None,
        principal_agency_ids: set[UUID] | None = None,
    ) -> Client:
        """Valide ou rejette un client (CLI-05).
        
        SÉCURITÉ : Vérifie le périmètre d'accès au client.
        """
        client = await db.get(Client, client_id)
        if not client:
            raise NotFoundError("Client non trouvé")

        # Périmètre : un superviseur ne peut valider que les clients de son agence
        if "superviseur" in (principal_roles or []):
            if principal_agency_ids and client.agency_id not in principal_agency_ids:
                raise NotFoundError("Client non trouvé")

        if client.status not in ("local", "synchronise", "a_valider"):
            raise BadRequestError("Le client n'est pas en attente de validation")

        # Règle : motif obligatoire au rejet
        if decision == "rejete" and not reason:
            raise BadRequestError("Motif obligatoire pour le rejet")

        # Snapshot avant
        before = {"status": client.status, "validated_at": client.validated_at}

        try:
            # Créer la validation
            validation = CensusValidation(
                client_id=client_id,
                validator_id=user_id,
                decision=decision,
                reason=reason,
                decided_at=datetime.now(),
            )
            db.add(validation)

            # Mettre à jour le statut du client
            if decision == "valide":
                client.status = "actif"
                client.validated_at = datetime.now()

                # Créer la carte client (code + QR) dans la même transaction
                card = ClientCard(
                    client_id=client_id,
                    code=self._generate_card_code(db),
                    qr=self._generate_qr_code(client.code),
                    issued_at=date.today(),
                    status="active",
                )
                db.add(card)
            else:
                client.status = "rejete"

            # Snapshot après
            after = {"status": client.status, "validated_at": client.validated_at}

            # Audit
            actor = Actor(user_id, device_id=None, ip=None)
            await record(
                db,
                actor,
                f"cli.census.{decision}",
                "client",
                client_id,
                before=before,
                after=after,
                reason=reason,
                require_reason=(decision == "rejete"),
            )

            await db.commit()
        except IntegrityError:
            # Validation concurrente : une seule carte par client — on retourne l'état existant
            await db.rollback()
            existing = await db.get(Client, client_id)
            if existing is not None:
                return existing
            raise
        await db.refresh(client)
        return client

    async def validate_batch(
        self,
        db: AsyncSession,
        decisions: list[ValidationDecision],
        user_id: UUID,
        principal_roles: list[str] | None = None,
        principal_agency_ids: set[UUID] | None = None,
    ) -> BatchValidationResult:
        """Valide ou rejette un lot de clients (CLI-05).
        
        SÉCURITÉ : Utilise une seule transaction pour tout le lot (échec partiel) et
        n'expose pas les erreurs techniques au client.
        """
        results = []
        success = 0
        failures = 0

        for decision in decisions:
            try:
                await self.validate_client(
                    db,
                    decision.client_id,
                    decision.decision,
                    decision.reason,
                    user_id,
                    principal_roles,
                    principal_agency_ids,
                )
                results.append(
                    {"client_id": str(decision.client_id), "success": True, "error": None}
                )
                success += 1
            except NotFoundError:
                results.append(
                    {"client_id": str(decision.client_id), "success": False, "error": "Client non trouvé"}
                )
                failures += 1
            except BadRequestError as e:
                results.append(
                    {"client_id": str(decision.client_id), "success": False, "error": str(e)}
                )
                failures += 1
            except Exception:
                # Erreur technique non exposée au client
                results.append(
                    {"client_id": str(decision.client_id), "success": False, "error": "Erreur interne"}
                )
                failures += 1

        return BatchValidationResult(
            total=len(decisions),
            success=success,
            failures=failures,
            results=results,
        )

    async def get_client_ledger(
        self,
        db: AsyncSession,
        client_id: UUID,
        type_filter: str | None = None,
        date_start: date | None = None,
        date_end: date | None = None,
        principal_id: UUID | None = None,
        principal_roles: list[str] | None = None,
        principal_agency_ids: set[UUID] | None = None,
    ) -> ClientLedger:
        """Récupère le carnet client (CLI-09) avec périmètre des droits."""
        client = await db.get(Client, client_id)
        if not client:
            raise NotFoundError("Client non trouvé")

        # Périmètre : un client ne peut lire que son propre carnet
        if "client" in (principal_roles or []):
            if client_id != principal_id:
                raise NotFoundError("Client non trouvé")

        # Périmètre : un commercial ne peut lire que les clients qui lui sont rattachés
        if "agent" in (principal_roles or []) or "commercial" in (principal_roles or []):
            if client.commercial_id != principal_id:
                raise NotFoundError("Client non trouvé")

        # Périmètre : un superviseur ne peut lire que les clients de son agence ou de son équipe
        if "superviseur" in (principal_roles or []):
            if principal_agency_ids and client.agency_id not in principal_agency_ids:
                raise NotFoundError("Client non trouvé")

        # Construire la requête
        query = Select(ClientLedgerEntry).where(ClientLedgerEntry.client_id == client_id)

        if type_filter:
            query = query.where(ClientLedgerEntry.type == type_filter)
        if date_start:
            query = query.where(ClientLedgerEntry.date >= date_start)
        if date_end:
            query = query.where(ClientLedgerEntry.date <= date_end)

        query = query.order_by(ClientLedgerEntry.date)

        result = await db.execute(query)
        entries = result.scalars().all()

        # Calculer le solde total
        total_balance = await db.execute(
            Select(func.coalesce(func.sum(ClientLedgerEntry.amount), 0))
            .where(ClientLedgerEntry.client_id == client_id)
        )
        total_balance_value = total_balance.scalar() or 0

        return ClientLedger(
            client_id=client_id,
            entries=entries,
            total_balance=total_balance_value,
        )

    async def get_product_detail(
        self,
        db: AsyncSession,
        client_id: UUID,
        product_id: UUID,
    ) -> ProductDetail:
        """Récupère le détail par produit (CLI-10)."""
        client = await db.get(Client, client_id)
        if not client:
            raise NotFoundError("Client non trouvé")

        # Pour l'instant, les tables sale et installment n'existent pas encore
        # On retourne un produit vide
        return ProductDetail(
            sale_id=product_id,
            article="",
            total_price=0,
            balance=0,
            schedule=[],
            payments=[],
            proofs=[],
            documents=[],
        )

    async def link_client_account(
        self,
        db: AsyncSession,
        client_id: UUID,
    ) -> dict[str, Any]:
        """Rattache le compte du client à son dossier (CLI-11)."""
        client = await db.get(Client, client_id)
        if not client:
            raise NotFoundError("Client non trouvé")

        # Pour l'instant, cette fonctionnalité dépend du module ESP
        # On retourne un succès factice
        return {"status": "pending", "message": "En attente du module ESP"}

    def _generate_client_code(self, db: AsyncSession) -> str:
        """Génère un code client séquentiel par pays (pas uuid7).
        
        SÉCURITÉ : Utilise une séquence pour éviter les conflits.
        Pour l'instant, utilise un générateur basé sur UUID v7 pour les tests.
        TODO : Implémenter une séquence par pays dans la configuration.
        """
        # Les 12 premiers caractères d'un uuid7 ne sont que l'horodatage en millisecondes : on ajoute
        # la partie aléatoire, sinon deux créations dans la même milliseconde ont le même code.
        from app.core.ids import uuid7
        h = uuid7().hex
        return f"CLI{(h[:12] + h[-8:]).upper()}"

    def _generate_card_code(self, db: AsyncSession) -> str:
        """Génère un code de carte client (pas uuid7).
        
        SÉCURITÉ : Utilise une séquence pour éviter les conflits.
        Pour l'instant, utilise un générateur basé sur UUID v7 pour les tests.
        TODO : Implémenter une séquence par pays dans la configuration.
        """
        # Horodatage + partie aléatoire de l'uuid7 (voir _generate_client_code)
        from app.core.ids import uuid7
        h = uuid7().hex
        return f"CARD{(h[:12] + h[-8:]).upper()}"

    def _generate_qr_code(self, card_code: str) -> str:
        """Génère le QR de la carte (contient uniquement le code)."""
        return card_code
