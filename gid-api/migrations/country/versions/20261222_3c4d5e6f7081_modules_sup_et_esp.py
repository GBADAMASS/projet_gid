"""modules sup et esp : supervision, geosuivi et espace client (15 tables)

Révision : 3c4d5e6f7081
Précédente : 2b3c4d5e6f70
Créée le : 2026-12-22 00:40:00
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = '3c4d5e6f7081'
down_revision: str | Sequence[str] | None = '2b3c4d5e6f70'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        'work_day',
        sa.Column('commercial_id', sa.Uuid(), nullable=False),
        sa.Column('day', sa.Date(), nullable=False),
        sa.Column('started_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('ended_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('gps_start', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('gps_end', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('status', sa.String(length=16), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("status IN ('ouverte', 'cloturee')", name=op.f('ck_work_day_status')),
        sa.ForeignKeyConstraint(['commercial_id'], ['app_user.id'], name=op.f('fk_work_day_commercial_id_app_user'), ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_work_day')),
        sa.UniqueConstraint('commercial_id', 'day', name='uq_work_day_commercial_day'),
    )
    op.create_index(op.f('ix_work_day_commercial_id'), 'work_day', ['commercial_id'], unique=False)
    op.create_index(op.f('ix_work_day_day'), 'work_day', ['day'], unique=False)

    op.create_table(
        'location_ping',
        sa.Column('work_day_id', sa.Uuid(), nullable=False),
        sa.Column('point', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column('accuracy_m', sa.Numeric(precision=18, scale=4), nullable=True),
        sa.Column('recorded_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('battery', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.ForeignKeyConstraint(['work_day_id'], ['work_day.id'], name=op.f('fk_location_ping_work_day_id_work_day'), ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_location_ping')),
    )
    op.create_index(op.f('ix_location_ping_recorded_at'), 'location_ping', ['recorded_at'], unique=False)
    op.create_index(op.f('ix_location_ping_work_day_id'), 'location_ping', ['work_day_id'], unique=False)

    op.create_table(
        'visit_plan',
        sa.Column('commercial_id', sa.Uuid(), nullable=False),
        sa.Column('day', sa.Date(), nullable=False),
        sa.Column('client_id', sa.Uuid(), nullable=False),
        sa.Column('position', sa.Integer(), nullable=True),
        sa.Column('planned_reason', sa.Text(), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['commercial_id'], ['app_user.id'], name=op.f('fk_visit_plan_commercial_id_app_user'), ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_visit_plan')),
    )
    op.create_index(op.f('ix_visit_plan_client_id'), 'visit_plan', ['client_id'], unique=False)
    op.create_index(op.f('ix_visit_plan_commercial_id'), 'visit_plan', ['commercial_id'], unique=False)
    op.create_index(op.f('ix_visit_plan_day'), 'visit_plan', ['day'], unique=False)

    op.create_table(
        'visit',
        sa.Column('plan_id', sa.Uuid(), nullable=True),
        sa.Column('client_id', sa.Uuid(), nullable=False),
        sa.Column('work_day_id', sa.Uuid(), nullable=True),
        sa.Column('arrived_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('departed_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('done', sa.Boolean(), nullable=False),
        sa.Column('missed_reason', sa.Text(), nullable=True),
        sa.Column('gps', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['plan_id'], ['visit_plan.id'], name=op.f('fk_visit_plan_id_visit_plan'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['work_day_id'], ['work_day.id'], name=op.f('fk_visit_work_day_id_work_day'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_visit')),
    )
    op.create_index(op.f('ix_visit_client_id'), 'visit', ['client_id'], unique=False)
    op.create_index(op.f('ix_visit_plan_id'), 'visit', ['plan_id'], unique=False)
    op.create_index(op.f('ix_visit_work_day_id'), 'visit', ['work_day_id'], unique=False)

    op.create_table(
        'geo_charter_signature',
        sa.Column('commercial_id', sa.Uuid(), nullable=False),
        sa.Column('version', sa.String(length=30), nullable=False),
        sa.Column('signed_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('signature', sa.Text(), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['commercial_id'], ['app_user.id'], name=op.f('fk_geo_charter_signature_commercial_id_app_user'), ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_geo_charter_signature')),
    )
    op.create_index(op.f('ix_geo_charter_signature_commercial_id'), 'geo_charter_signature', ['commercial_id'], unique=False)

    op.create_table(
        'day_close',
        sa.Column('work_day_id', sa.Uuid(), nullable=False),
        sa.Column('commercial_id', sa.Uuid(), nullable=False),
        sa.Column('cash_declared', sa.BigInteger(), nullable=True),
        sa.Column('cash_handed', sa.BigInteger(), nullable=True),
        sa.Column('stock_in_hand', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('variances', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('status', sa.String(length=16), nullable=False),
        sa.Column('supervisor_id', sa.Uuid(), nullable=True),
        sa.Column('commercial_signature', sa.Text(), nullable=True),
        sa.Column('supervisor_signature', sa.Text(), nullable=True),
        sa.Column('closed_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("status IN ('en_cours', 'cloturee', 'constat')", name=op.f('ck_day_close_status')),
        sa.ForeignKeyConstraint(['commercial_id'], ['app_user.id'], name=op.f('fk_day_close_commercial_id_app_user'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['supervisor_id'], ['app_user.id'], name=op.f('fk_day_close_supervisor_id_app_user'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['work_day_id'], ['work_day.id'], name=op.f('fk_day_close_work_day_id_work_day'), ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_day_close')),
        sa.UniqueConstraint('work_day_id', name=op.f('uq_day_close_work_day_id')),
    )
    op.create_index(op.f('ix_day_close_commercial_id'), 'day_close', ['commercial_id'], unique=False)
    op.create_index(op.f('ix_day_close_supervisor_id'), 'day_close', ['supervisor_id'], unique=False)

    op.create_table(
        'alert',
        sa.Column('kind', sa.String(length=24), nullable=False),
        sa.Column('commercial_id', sa.Uuid(), nullable=True),
        sa.Column('severity', sa.String(length=16), nullable=False),
        sa.Column('status', sa.String(length=16), nullable=False),
        sa.Column('details', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('handled_by', sa.Uuid(), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("kind IN ('inactivite', 'hors_zone', 'ecart_caisse', 'synchro_attente', 'autre')", name=op.f('ck_alert_kind')),
        sa.CheckConstraint("severity IN ('info', 'moyenne', 'haute')", name=op.f('ck_alert_severity')),
        sa.CheckConstraint("status IN ('ouverte', 'vue', 'traitee')", name=op.f('ck_alert_status')),
        sa.ForeignKeyConstraint(['commercial_id'], ['app_user.id'], name=op.f('fk_alert_commercial_id_app_user'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['handled_by'], ['app_user.id'], name=op.f('fk_alert_handled_by_app_user'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_alert')),
    )
    op.create_index(op.f('ix_alert_commercial_id'), 'alert', ['commercial_id'], unique=False)
    op.create_index(op.f('ix_alert_kind'), 'alert', ['kind'], unique=False)
    op.create_index(op.f('ix_alert_status'), 'alert', ['status'], unique=False)

    op.create_table(
        'objective',
        sa.Column('commercial_id', sa.Uuid(), nullable=False),
        sa.Column('period_start', sa.Date(), nullable=False),
        sa.Column('period_end', sa.Date(), nullable=False),
        sa.Column('indicator', sa.String(length=60), nullable=False),
        sa.Column('target', sa.Numeric(precision=18, scale=4), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['commercial_id'], ['app_user.id'], name=op.f('fk_objective_commercial_id_app_user'), ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_objective')),
    )
    op.create_index(op.f('ix_objective_commercial_id'), 'objective', ['commercial_id'], unique=False)

    op.create_table(
        'ranking_snapshot',
        sa.Column('period', sa.Date(), nullable=False),
        sa.Column('commercial_id', sa.Uuid(), nullable=False),
        sa.Column('indicator', sa.String(length=60), nullable=False),
        sa.Column('value', sa.Numeric(precision=18, scale=4), nullable=False),
        sa.Column('rank', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.ForeignKeyConstraint(['commercial_id'], ['app_user.id'], name=op.f('fk_ranking_snapshot_commercial_id_app_user'), ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_ranking_snapshot')),
    )
    op.create_index(op.f('ix_ranking_snapshot_commercial_id'), 'ranking_snapshot', ['commercial_id'], unique=False)
    op.create_index(op.f('ix_ranking_snapshot_period'), 'ranking_snapshot', ['period'], unique=False)

    op.create_table(
        'kpi_snapshot',
        sa.Column('day', sa.Date(), nullable=False),
        sa.Column('agency_id', sa.Uuid(), nullable=True),
        sa.Column('indicator', sa.String(length=60), nullable=False),
        sa.Column('value', sa.Numeric(precision=18, scale=4), nullable=False),
        sa.Column('pushed_to_central', sa.Boolean(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.ForeignKeyConstraint(['agency_id'], ['agency.id'], name=op.f('fk_kpi_snapshot_agency_id_agency'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_kpi_snapshot')),
    )
    op.create_index(op.f('ix_kpi_snapshot_agency_id'), 'kpi_snapshot', ['agency_id'], unique=False)
    op.create_index(op.f('ix_kpi_snapshot_day'), 'kpi_snapshot', ['day'], unique=False)
    op.create_index(op.f('ix_kpi_snapshot_indicator'), 'kpi_snapshot', ['indicator'], unique=False)

    op.create_table(
        'client_account',
        sa.Column('client_id', sa.Uuid(), nullable=True),
        sa.Column('user_id', sa.Uuid(), nullable=True),
        sa.Column('phone', sa.String(length=24), nullable=False),
        sa.Column('password_hash', sa.String(length=200), nullable=True),
        sa.Column('status', sa.String(length=16), nullable=False),
        sa.Column('verified_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('last_login_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("status IN ('en_attente', 'actif', 'bloque')", name=op.f('ck_client_account_status')),
        sa.ForeignKeyConstraint(['user_id'], ['app_user.id'], name=op.f('fk_client_account_user_id_app_user'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_client_account')),
        sa.UniqueConstraint('client_id', name=op.f('uq_client_account_client_id')),
        sa.UniqueConstraint('phone', name=op.f('uq_client_account_phone')),
        sa.UniqueConstraint('user_id', name=op.f('uq_client_account_user_id')),
    )

    op.create_table(
        'client_otp_challenge',
        sa.Column('phone', sa.String(length=24), nullable=False),
        sa.Column('channel', sa.String(length=12), nullable=False),
        sa.Column('code_hash', sa.String(length=64), nullable=False),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('attempts', sa.Integer(), nullable=False),
        sa.Column('used', sa.Boolean(), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_client_otp_challenge')),
    )
    op.create_index(op.f('ix_client_otp_challenge_phone'), 'client_otp_challenge', ['phone'], unique=False)

    op.create_table(
        'notification_preference',
        sa.Column('client_id', sa.Uuid(), nullable=False),
        sa.Column('preferred_channel', sa.String(length=16), nullable=True),
        sa.Column('sms', sa.Boolean(), nullable=False),
        sa.Column('whatsapp', sa.Boolean(), nullable=False),
        sa.Column('email', sa.Boolean(), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_notification_preference')),
        sa.UniqueConstraint('client_id', name=op.f('uq_notification_preference_client_id')),
    )

    op.create_table(
        'interest',
        sa.Column('client_id', sa.Uuid(), nullable=False),
        sa.Column('article_id', sa.Uuid(), nullable=False),
        sa.Column('message', sa.Text(), nullable=True),
        sa.Column('status', sa.String(length=16), nullable=False),
        sa.Column('commercial_id', sa.Uuid(), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("status IN ('nouveau', 'traite')", name=op.f('ck_interest_status')),
        sa.ForeignKeyConstraint(['article_id'], ['article.id'], name=op.f('fk_interest_article_id_article'), ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['commercial_id'], ['app_user.id'], name=op.f('fk_interest_commercial_id_app_user'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_interest')),
    )
    op.create_index(op.f('ix_interest_article_id'), 'interest', ['article_id'], unique=False)
    op.create_index(op.f('ix_interest_client_id'), 'interest', ['client_id'], unique=False)
    op.create_index(op.f('ix_interest_commercial_id'), 'interest', ['commercial_id'], unique=False)

    op.create_table(
        'monthly_statement',
        sa.Column('client_id', sa.Uuid(), nullable=False),
        sa.Column('month', sa.Date(), nullable=False),
        sa.Column('file_path', sa.String(length=300), nullable=False),
        sa.Column('generated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_monthly_statement')),
        sa.UniqueConstraint('client_id', 'month', name='uq_monthly_statement_client_month'),
    )
    op.create_index(op.f('ix_monthly_statement_client_id'), 'monthly_statement', ['client_id'], unique=False)


def downgrade() -> None:
    for tbl in (
        'monthly_statement', 'interest', 'notification_preference', 'client_otp_challenge', 'client_account',
        'kpi_snapshot', 'ranking_snapshot', 'objective', 'alert', 'day_close', 'geo_charter_signature',
        'visit', 'visit_plan', 'location_ping', 'work_day',
    ):
        op.drop_table(tbl)
