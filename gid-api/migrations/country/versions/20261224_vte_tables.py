"""Migration pour le module VTE (Vente/Contrat/Échelonnement).

Tables créées :
- payment_plan_config
- installment_contract
- installment
- installment_payment
- collection_case
- client_score
- commission
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "20261224_vte_tables"
down_revision = "20261213_cli_tables"


def upgrade():
    # Table payment_plan_config
    op.create_table(
        "payment_plan_config",
        sa.Column("id", sa.Integer(), autoincrement=True, primary_key=True),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("installment_count", sa.Integer(), nullable=False),
        sa.Column("fee_percent", sa.Integer(), nullable=False),
        sa.Column("frequency", sa.String(20), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default="true"),
        sa.Column("country_code", sa.String(2), nullable=False, index=True),
        sa.Column("contracts_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("installment_count > 0", name="installment_count_positive"),
        sa.CheckConstraint("fee_percent >= 0", name="fee_percent_positive"),
    )

    # Table installment_contract
    op.create_table(
        "installment_contract",
        sa.Column("id", sa.Integer(), autoincrement=True, primary_key=True),
        sa.Column("payment_plan_id", sa.Integer(), nullable=False, index=True),
        sa.Column("plan_name", sa.String(120), nullable=True),
        sa.Column("client_id", postgresql.UUID(), nullable=False, index=True),
        sa.Column("client_name", sa.String(160), nullable=True),
        sa.Column("dossier", sa.String(80), nullable=True),
        sa.Column("country_code", sa.String(2), nullable=False, index=True),
        sa.Column("purchase_id", sa.Integer(), nullable=False),
        sa.Column("product_name", sa.String(200), nullable=True),
        sa.Column("principal_amount", sa.BigInteger(), nullable=False),
        sa.Column("fee_amount", sa.BigInteger(), nullable=False),
        sa.Column("fee_percent", sa.Integer(), nullable=False),
        sa.Column("total_amount", sa.BigInteger(), nullable=False),
        sa.Column("paid_amount", sa.BigInteger(), nullable=False, server_default="0"),
        sa.Column("balance", sa.BigInteger(), nullable=False),
        sa.Column("installment_count", sa.Integer(), nullable=False),
        sa.Column("frequency", sa.String(20), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("rescheduled_from_id", sa.Integer(), nullable=True),
        sa.Column("superseded_by_id", sa.Integer(), nullable=True),
        sa.Column("reschedule_reason", sa.Text(), nullable=True),
        sa.Column("archived_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["payment_plan_id"], ["payment_plan_config.id"], ),
        sa.ForeignKeyConstraint(["rescheduled_from_id"], ["installment_contract.id"], ),
        sa.ForeignKeyConstraint(["superseded_by_id"], ["installment_contract.id"], ),
        sa.CheckConstraint("principal_amount >= 0", name="principal_positive"),
        sa.CheckConstraint("fee_amount >= 0", name="fee_positive"),
    )

    # Table installment
    op.create_table(
        "installment",
        sa.Column("id", sa.Integer(), autoincrement=True, primary_key=True),
        sa.Column("contract_id", sa.Integer(), nullable=False, index=True),
        sa.Column("number", sa.Integer(), nullable=False),
        sa.Column("due_date", sa.Date(), nullable=False, index=True),
        sa.Column("amount", sa.BigInteger(), nullable=False),
        sa.Column("paid_amount", sa.BigInteger(), nullable=False, server_default="0"),
        sa.Column("balance", sa.BigInteger(), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("paid_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["contract_id"], ["installment_contract.id"], ),
        sa.CheckConstraint("amount >= 0", name="amount_positive"),
        sa.CheckConstraint("balance >= 0", name="balance_positive"),
    )

    # Table installment_payment
    op.create_table(
        "installment_payment",
        sa.Column("id", sa.Integer(), autoincrement=True, primary_key=True),
        sa.Column("contract_id", sa.Integer(), nullable=False, index=True),
        sa.Column("installment_id", sa.Integer(), nullable=False, index=True),
        sa.Column("amount", sa.BigInteger(), nullable=False),
        sa.Column("paid_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_by_id", postgresql.UUID(), nullable=False),
        sa.Column("created_by_name", sa.String(160), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["contract_id"], ["installment_contract.id"], ),
        sa.ForeignKeyConstraint(["installment_id"], ["installment.id"], ),
        sa.CheckConstraint("amount > 0", name="amount_positive"),
    )

    # Table collection_case
    op.create_table(
        "collection_case",
        sa.Column("id", sa.Integer(), autoincrement=True, primary_key=True),
        sa.Column("installment_contract_id", sa.Integer(), nullable=False, index=True),
        sa.Column("client_id", postgresql.UUID(), nullable=False, index=True),
        sa.Column("client_name", sa.String(160), nullable=True),
        sa.Column("dossier", sa.String(80), nullable=True),
        sa.Column("country_code", sa.String(2), nullable=False, index=True),
        sa.Column("agent_name", sa.String(160), nullable=True),
        sa.Column("agency_name", sa.String(160), nullable=True),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("balance", sa.BigInteger(), nullable=False),
        sa.Column("total_amount", sa.BigInteger(), nullable=False),
        sa.Column("promise_date", sa.Date(), nullable=True),
        sa.Column("promise_amount", sa.BigInteger(), nullable=True),
        sa.Column("last_contact_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("closed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["installment_contract_id"], ["installment_contract.id"], ),
        sa.CheckConstraint("balance >= 0", name="balance_positive"),
    )

    # Table client_score
    op.create_table(
        "client_score",
        sa.Column("id", sa.Integer(), autoincrement=True, primary_key=True),
        sa.Column("client_id", postgresql.UUID(), nullable=False, unique=True, index=True),
        sa.Column("country_code", sa.String(2), nullable=False, index=True),
        sa.Column("score", sa.Integer(), nullable=False),
        sa.Column("on_time_installments", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("late_installments", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("missed_installments", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("computed_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("score >= 0 AND score <= 100", name="score_range"),
    )

    # Table commission
    op.create_table(
        "commission",
        sa.Column("id", sa.Integer(), autoincrement=True, primary_key=True),
        sa.Column("agent_id", postgresql.UUID(), nullable=False, index=True),
        sa.Column("agent_name", sa.String(160), nullable=True),
        sa.Column("country_code", sa.String(2), nullable=False, index=True),
        sa.Column("period_start", sa.Date(), nullable=False),
        sa.Column("period_end", sa.Date(), nullable=False),
        sa.Column("conversion_amount", sa.BigInteger(), nullable=False),
        sa.Column("collection_amount", sa.BigInteger(), nullable=False),
        sa.Column("conversion_count", sa.Integer(), nullable=False),
        sa.Column("per_conversion", sa.BigInteger(), nullable=False),
        sa.Column("eligible_sales", sa.BigInteger(), nullable=False),
        sa.Column("commission_rate", sa.Integer(), nullable=False),
        sa.Column("rate_on_collected", sa.Integer(), nullable=False),
        sa.Column("conversion_commission", sa.BigInteger(), nullable=False),
        sa.Column("collection_commission", sa.BigInteger(), nullable=False),
        sa.Column("commission_amount", sa.BigInteger(), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("validated_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("paid_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("commission_amount >= 0", name="commission_positive"),
    )


def downgrade():
    op.drop_table("commission")
    op.drop_table("client_score")
    op.drop_table("collection_case")
    op.drop_table("installment_payment")
    op.drop_table("installment")
    op.drop_table("installment_contract")
    op.drop_table("payment_plan_config")
