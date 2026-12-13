"""chiffrement des secrets de webhook

Révision : 7d0096d06772
Précédente : 57ec024e54ce
Créée le : 2026-12-13 21:01:22.091342
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op


revision: str = '7d0096d06772'
down_revision: str | Sequence[str] | None = '57ec024e54ce'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _rewrite(transform) -> None:
    """Réécrit chaque secret (chiffrement à la montée, déchiffrement à la descente)."""
    bind = op.get_bind()
    rows = bind.execute(sa.text("SELECT id, secret FROM webhook_subscription")).all()
    for row_id, secret in rows:
        bind.execute(sa.text("UPDATE webhook_subscription SET secret = :s WHERE id = :i"),
                     {"s": transform(secret), "i": row_id})


def upgrade() -> None:
    from app.core.security import ENC_PREFIX, encrypt_secret
    op.alter_column('webhook_subscription', 'secret',
               existing_type=sa.VARCHAR(length=100),
               type_=sa.Text(),
               existing_nullable=False)
    _rewrite(lambda v: v if v.startswith(ENC_PREFIX) else encrypt_secret(v))


def downgrade() -> None:
    from app.core.security import decrypt_secret
    _rewrite(decrypt_secret)
    op.alter_column('webhook_subscription', 'secret',
               existing_type=sa.Text(),
               type_=sa.VARCHAR(length=100),
               existing_nullable=False)
