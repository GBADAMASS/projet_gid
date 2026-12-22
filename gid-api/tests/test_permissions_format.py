"""Test : vérifie que toutes les permissions déclarées dans roles.py sont des tuples de chaînes valides."""
import pytest

from app.modules.security.roles import ROLES


def test_permissions_are_tuples_of_strings():
    """Toutes les permissions doivent être des tuples de chaînes de la forme 'ecran:action'."""
    for role in ROLES:
        for perm in role.grants:
            assert isinstance(perm, str), f"Permission '{perm}' dans rôle '{role.code}' n'est pas une chaîne"
            assert ":" in perm, f"Permission '{perm}' dans rôle '{role.code}' n'est pas de la forme 'ecran:action'"
            screen, action = perm.split(":", 1)
            assert screen, f"Permission '{perm}' dans rôle '{role.code}' : écran vide"
            assert action, f"Permission '{perm}' dans rôle '{role.code}' : action vide"
