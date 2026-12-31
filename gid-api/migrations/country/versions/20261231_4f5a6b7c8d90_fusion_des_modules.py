"""fusion des têtes : BLK, CAT/STK/SUP, CLI/VTE, ENC/REC/CPT/RH

Révision : 4f5a6b7c8d90
Précédentes : e400ad3304b5, 3c4d5e6f7081, 20261224_vte_tables, 43dfe93c369a
Créée le : 2026-12-31
"""
from collections.abc import Sequence

revision: str = '4f5a6b7c8d90'
down_revision: str | Sequence[str] | None = ('e400ad3304b5', '3c4d5e6f7081', '20261224_vte_tables', '43dfe93c369a')
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
