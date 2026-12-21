"""add integration secret table

Révision : add_integration_secret
Précédente : fcf2cc280507
Créée le : 2026-12-21
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = 'add_integration_secret'
down_revision: str | Sequence[str] | None = 'fcf2cc280507'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table('integration_secret',
    sa.Column('country_code', sa.String(length=2), nullable=False),
    sa.Column('provider', sa.String(length=40), nullable=False),
    sa.Column('secret_key', sa.String(length=100), nullable=False),
    sa.Column('secret_value', sa.Text(), nullable=False),
    sa.Column('active', sa.Boolean(), nullable=False),
    sa.Column('notes', sa.Text(), nullable=True),
    sa.Column('id', sa.Uuid(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_integration_secret')),
    sa.UniqueConstraint('country_code', 'provider', 'secret_key', name=op.f('uq_integration_secret_country_provider_key'))
    )
    op.create_foreign_key(op.f('fk_integration_secret_country_code_country'), 'integration_secret', 'country', ['country_code'], ['code'])
    op.create_index(op.f('ix_integration_secret_country_code'), 'integration_secret', ['country_code'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_integration_secret_country_code'), table_name='integration_secret')
    op.drop_constraint(op.f('fk_integration_secret_country_code_country'), 'integration_secret', type_='foreignkey')
    op.drop_table('integration_secret')
