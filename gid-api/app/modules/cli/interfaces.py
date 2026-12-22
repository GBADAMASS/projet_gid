"""Interfaces pour le module CLI (implémentations à fournir par l'équipe)."""
from abc import ABC, abstractmethod
from uuid import UUID


class FingerprintMatcher(ABC):
    """Interface pour la comparaison d'empreintes biométriques.

    L'implémentation réelle sera fournie par le chef IT après choix du lecteur
    et de l'algorithme. Pour l'instant, une implémentation factice est utilisée.
    """

    @abstractmethod
    async def match(self, fingerprint: bytes, candidate_ids: list[UUID]) -> UUID | None:
        """Compare une empreinte avec des candidats et retourne l'ID correspondant si trouvé.

        Args:
            fingerprint: Modèle chiffré de l'empreinte à comparer
            candidate_ids: Liste des IDs de clients candidats (présélectionnés)

        Returns:
            UUID du client correspondant si match trouvé, None sinon
        """
        pass

    @abstractmethod
    async def get_candidates(
        self,
        phone_normalized: str | None = None,
        piece_normalized: str | None = None,
        territory_id: UUID | None = None,
        agency_id: UUID | None = None,
    ) -> list[UUID]:
        """Présélectionne les candidats pour comparaison d'empreinte.

        Args:
            phone_normalized: Numéro de téléphone normalisé
            piece_normalized: Numéro de pièce normalisé
            territory_id: Territoire du client
            agency_id: Agence du client

        Returns:
            Liste des IDs de clients candidats (même agence ou territoire, téléphone ou pièce proches)
        """
        pass


class MockFingerprintMatcher(FingerprintMatcher):
    """Implémentation factice pour le matching d'empreintes."""

    async def match(self, fingerprint: bytes, candidate_ids: list[UUID]) -> UUID | None:
        # MOCK : en environnement de test, retourne None (pas de doublon)
        # Hors environnement de test, lèverait une erreur
        import os
        if os.getenv("APP_ENV") != "development":
            raise RuntimeError("FingerprintMatcher non configuré : aucune implémentation réelle disponible")
        return None

    async def get_candidates(
        self,
        phone_normalized: str | None = None,
        piece_normalized: str | None = None,
        territory_id: UUID | None = None,
        agency_id: UUID | None = None,
    ) -> list[UUID]:
        # MOCK : retourne une liste vide
        return []


class PhotoStorage(ABC):
    """Interface pour le stockage des photos clients."""

    @abstractmethod
    async def store(self, file_data: bytes, filename: str) -> str:
        """Stocke une photo et retourne le chemin d'accès.

        Args:
            file_data: Données binaires de la photo
            filename: Nom du fichier

        Returns:
            Chemin d'accès (URL ou chemin S3)
        """
        pass

    @abstractmethod
    async def delete(self, path: str) -> bool:
        """Supprime une photo.

        Args:
            path: Chemin de la photo

        Returns:
            True si supprimée, False sinon
        """
        pass


class MockPhotoStorage(PhotoStorage):
    """Implémentation factice pour le stockage de photos."""

    async def store(self, file_data: bytes, filename: str) -> str:
        # MOCK : retourne un chemin factice
        return f"/mock/photos/{filename}"

    async def delete(self, path: str) -> bool:
        # MOCK : toujours retourne True
        return True


class ConsentTextProvider(ABC):
    """Interface pour fournir le texte de consentement biométrique."""

    @abstractmethod
    async def get_text(self, version: str) -> str:
        """Retourne le texte de consentement pour une version donnée.

        Args:
            version: Version du texte

        Returns:
            Texte de consentement
        """
        pass


class MockConsentTextProvider(ConsentTextProvider):
    """Implémentation factice pour le texte de consentement."""

    async def get_text(self, version: str) -> str:
        # MOCK : retourne un texte factice
        return "J'autorise GID à collecter et traiter mes données biométriques dans le cadre du recensement client."
