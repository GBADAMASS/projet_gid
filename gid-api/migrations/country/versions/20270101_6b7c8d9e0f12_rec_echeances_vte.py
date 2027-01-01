"""rec : échéances et ventes référencées par les identifiants entiers du module VTE

Révision : 6b7c8d9e0f12
Précédente : 5a6b7c8d9e01
Créée le : 2027-01-01

Les références UUID existantes ne pointaient vers aucune échéance VTE (VTE numérote en entiers) :
elles ne peuvent pas être converties. Les lignes liées à une échéance sont donc retirées
(dossiers de retard, pénalités, journal des relances) et la vente d'une réclamation est remise à vide.
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = '6b7c8d9e0f12'
down_revision: str | Sequence[str] | None = '5a6b7c8d9e01'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# (table, colonne, table VTE référencée, nullable, action à la suppression)
COLUMNS = (
    ('reminder_log', 'installment_id', 'installment', False, 'CASCADE'),
    ('overdue_case', 'installment_id', 'installment', False, 'CASCADE'),
    ('overdue_case', 'sale_id', 'installment_contract', False, 'CASCADE'),
    ('penalty', 'installment_id', 'installment', False, 'CASCADE'),
    ('claim', 'sale_id', 'installment_contract', True, 'SET NULL'),
)


def upgrade() -> None:
    for table in ('reminder_log', 'penalty', 'overdue_case'):  # payment_promise suit overdue_case (CASCADE)
        op.execute(f'DELETE FROM {table}')
    op.execute('UPDATE claim SET sale_id = NULL')
    for table, column, target, nullable, ondelete in COLUMNS:
        op.alter_column(table, column, type_=sa.Integer(), existing_type=sa.Uuid(), existing_nullable=nullable,
                        postgresql_using='NULL' if nullable else f'NULL::integer')
        op.create_foreign_key(f'fk_{table}_{column}_{target}', table, target, [column], ['id'], ondelete=ondelete)
        op.create_index(f'ix_{table}_{column}', table, [column])


def downgrade() -> None:
    for table in ('reminder_log', 'penalty', 'overdue_case'):
        op.execute(f'DELETE FROM {table}')
    op.execute('UPDATE claim SET sale_id = NULL')
    for table, column, target, nullable, _ in reversed(COLUMNS):
        op.drop_index(f'ix_{table}_{column}', table_name=table)
        op.drop_constraint(f'fk_{table}_{column}_{target}', table, type_='foreignkey')
        op.alter_column(table, column, type_=sa.Uuid(), existing_type=sa.Integer(), existing_nullable=nullable,
                        postgresql_using='NULL::uuid')
