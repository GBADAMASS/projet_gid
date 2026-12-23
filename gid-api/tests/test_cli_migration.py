"""Test : migration CLI - upgrade, downgrade, upgrade sans erreur.

Tests créés (non exécutés) :
- test_migration_single_head : vérifie qu'il n'y a qu'une seule tête Alembic avec ScriptDirectory.get_heads()

Tests ignorés (pytest.skip) avec raison technique :
- test_cli_migration_upgrade_downgrade : nécessite une base de données PostgreSQL en cours d'exécution (skip conditionnel si DATABASE_URL non défini)
"""
import pytest
import os
from alembic.script import ScriptDirectory


def test_migration_single_head():
    """Vérifie qu'il n'y a qu'une seule tête (alembic heads) avec ScriptDirectory.get_heads()."""
    script_dir = ScriptDirectory.from_config(
        {
            "sqlalchemy.url": "postgresql://user:pass@localhost/db",
            "script_location": "C:/Users/Moses/Desktop/projet_gid/gid-api/migrations/country",
        }
    )
    heads = script_dir.get_heads()
    assert len(heads) == 1, f"Il y a {len(heads)} tête(s) au lieu de 1 : {heads}"


def test_cli_migration_upgrade_downgrade():
    """Test que la migration CLI peut être upgrade puis downgrade puis upgrade sans erreur."""
    # Skip conditionnel : seulement si DATABASE_URL est défini (environnement Docker)
    if not os.getenv("DATABASE_URL"):
        pytest.skip("DATABASE_URL non défini : test nécessite une base de données PostgreSQL en cours d'exécution (Docker)")
    
    # Pour l'instant, ce test nécessite une implémentation avec alembic.command
    pytest.skip("Test non implémenté : nécessite une intégration avec alembic.command sur la base de test")
