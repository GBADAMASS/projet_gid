"""Test : migration CLI - une seule tête Alembic.

- test_migration_single_head : vérifie qu'il n'y a qu'une seule tête Alembic
  avec ScriptDirectory.get_heads() sur les migrations country.
"""
import os

import pytest
from alembic.config import Config
from alembic.script import ScriptDirectory


def test_migration_single_head():
    """Vérifie qu'il n'y a qu'une seule tête (alembic heads) avec ScriptDirectory.get_heads()."""
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    cfg = Config(os.path.join(root, "alembic.ini"))
    cfg.set_main_option("script_location", os.path.join(root, "migrations", "country"))
    script_dir = ScriptDirectory.from_config(cfg)
    heads = script_dir.get_heads()
    assert len(heads) == 1, f"Il y a {len(heads)} tête(s) au lieu de 1 : {heads}"


def test_cli_migration_upgrade_downgrade():
    """Test que la migration CLI peut être upgrade puis downgrade puis upgrade sans erreur."""
    if not os.getenv("DATABASE_URL"):
        pytest.skip("DATABASE_URL non défini : test nécessite une base de données PostgreSQL en cours d'exécution (Docker)")
    pytest.skip("Test non implémenté : nécessite une intégration avec alembic.command sur la base de test")
