"""enc : statut de paiement sur 20 caractères (« pending_validation » dépassait 12)

Révision : 5a6b7c8d9e01
Précédente : 4f5a6b7c8d90
Créée le : 2027-01-01
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = '5a6b7c8d9e01'
down_revision: str | Sequence[str] | None = '4f5a6b7c8d90'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.alter_column('payment', 'status', type_=sa.String(length=20), existing_type=sa.String(length=12),
                    existing_nullable=False)


def downgrade() -> None:
    op.alter_column('payment', 'status', type_=sa.String(length=12), existing_type=sa.String(length=20),
                    existing_nullable=False)
