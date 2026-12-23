"""module cat : catalogue multi-types

Révision : 1a2b3c4d5e6f
Précédente : e12c87423466
Créée le : 2026-12-22 00:25:00
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = '1a2b3c4d5e6f'
down_revision: str | Sequence[str] | None = 'e12c87423466'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        'article_family',
        sa.Column('code', sa.String(length=40), nullable=False),
        sa.Column('name', sa.String(length=120), nullable=False),
        sa.Column('article_type_code', sa.String(length=40), nullable=False),
        sa.Column('valuation_method', sa.String(length=16), nullable=False),
        sa.Column('exit_strategy', sa.String(length=16), nullable=False),
        sa.Column('parent_id', sa.Uuid(), nullable=True),
        sa.Column('stock_account_id', sa.Uuid(), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("valuation_method IN ('cmp', 'fifo', 'standard')", name=op.f('ck_article_family_valuation_method')),
        sa.CheckConstraint("exit_strategy IN ('fifo', 'fefo', 'libre')", name=op.f('ck_article_family_exit_strategy')),
        sa.ForeignKeyConstraint(['parent_id'], ['article_family.id'], name=op.f('fk_article_family_parent_id_article_family'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_article_family')),
        sa.UniqueConstraint('code', name=op.f('uq_article_family_code')),
    )
    op.create_index(op.f('ix_article_family_article_type_code'), 'article_family', ['article_type_code'], unique=False)
    op.create_index(op.f('ix_article_family_parent_id'), 'article_family', ['parent_id'], unique=False)

    op.create_table(
        'uom',
        sa.Column('code', sa.String(length=20), nullable=False),
        sa.Column('name', sa.String(length=80), nullable=False),
        sa.Column('category', sa.String(length=40), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_uom')),
        sa.UniqueConstraint('code', name=op.f('uq_uom_code')),
    )

    op.create_table(
        'site',
        sa.Column('code', sa.String(length=40), nullable=False),
        sa.Column('name', sa.String(length=120), nullable=False),
        sa.Column('kind', sa.String(length=20), nullable=False),
        sa.Column('city', sa.String(length=80), nullable=True),
        sa.Column('polygon', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('manager_id', sa.Uuid(), nullable=True),
        sa.Column('agency_id', sa.Uuid(), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("kind IN ('lotissement', 'zone')", name=op.f('ck_site_kind')),
        sa.ForeignKeyConstraint(['agency_id'], ['agency.id'], name=op.f('fk_site_agency_id_agency'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['manager_id'], ['app_user.id'], name=op.f('fk_site_manager_id_app_user'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_site')),
        sa.UniqueConstraint('code', name=op.f('uq_site_code')),
    )
    op.create_index(op.f('ix_site_agency_id'), 'site', ['agency_id'], unique=False)
    op.create_index(op.f('ix_site_manager_id'), 'site', ['manager_id'], unique=False)

    op.create_table(
        'parcel',
        sa.Column('site_id', sa.Uuid(), nullable=False),
        sa.Column('number', sa.String(length=40), nullable=False),
        sa.Column('area_m2', sa.Numeric(precision=18, scale=4), nullable=True),
        sa.Column('polygon', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['site_id'], ['site.id'], name=op.f('fk_parcel_site_id_site'), ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_parcel')),
        sa.UniqueConstraint('site_id', 'number', name='uq_parcel_site_number'),
    )
    op.create_index(op.f('ix_parcel_site_id'), 'parcel', ['site_id'], unique=False)

    op.create_table(
        'parc',
        sa.Column('code', sa.String(length=40), nullable=False),
        sa.Column('name', sa.String(length=120), nullable=False),
        sa.Column('agency_id', sa.Uuid(), nullable=False),
        sa.Column('manager_id', sa.Uuid(), nullable=True),
        sa.Column('gps', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['agency_id'], ['agency.id'], name=op.f('fk_parc_agency_id_agency'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['manager_id'], ['app_user.id'], name=op.f('fk_parc_manager_id_app_user'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_parc')),
        sa.UniqueConstraint('code', name=op.f('uq_parc_code')),
    )
    op.create_index(op.f('ix_parc_agency_id'), 'parc', ['agency_id'], unique=False)
    op.create_index(op.f('ix_parc_manager_id'), 'parc', ['manager_id'], unique=False)

    op.create_table(
        'article',
        sa.Column('code', sa.String(length=60), nullable=False),
        sa.Column('name', sa.String(length=160), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('article_type_code', sa.String(length=40), nullable=False),
        sa.Column('family_id', sa.Uuid(), nullable=True),
        sa.Column('status', sa.String(length=24), nullable=False),
        sa.Column('sale_price', sa.BigInteger(), nullable=False),
        sa.Column('currency', sa.String(length=3), nullable=False),
        sa.Column('uom_stock_id', sa.Uuid(), nullable=True),
        sa.Column('uom_purchase_id', sa.Uuid(), nullable=True),
        sa.Column('uom_sale_id', sa.Uuid(), nullable=True),
        sa.Column('tracking', sa.String(length=10), nullable=False),
        sa.Column('unique_item', sa.Boolean(), nullable=False),
        sa.Column('fields', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('site_id', sa.Uuid(), nullable=True),
        sa.Column('parcel_id', sa.Uuid(), nullable=True),
        sa.Column('parc_id', sa.Uuid(), nullable=True),
        sa.Column('min_threshold', sa.Numeric(precision=18, scale=4), nullable=True),
        sa.Column('max_threshold', sa.Numeric(precision=18, scale=4), nullable=True),
        sa.Column('active', sa.Boolean(), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("status IN ('disponible', 'reserve', 'en_cours_paiement', 'solde', 'remis', 'retire')", name=op.f('ck_article_status')),
        sa.CheckConstraint("tracking IN ('aucun', 'lot', 'serie')", name=op.f('ck_article_tracking')),
        sa.CheckConstraint('sale_price >= 0', name=op.f('ck_article_sale_price')),
        sa.ForeignKeyConstraint(['family_id'], ['article_family.id'], name=op.f('fk_article_family_id_article_family'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['parc_id'], ['parc.id'], name=op.f('fk_article_parc_id_parc'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['parcel_id'], ['parcel.id'], name=op.f('fk_article_parcel_id_parcel'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['site_id'], ['site.id'], name=op.f('fk_article_site_id_site'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['uom_purchase_id'], ['uom.id'], name=op.f('fk_article_uom_purchase_id_uom'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['uom_sale_id'], ['uom.id'], name=op.f('fk_article_uom_sale_id_uom'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['uom_stock_id'], ['uom.id'], name=op.f('fk_article_uom_stock_id_uom'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_article')),
        sa.UniqueConstraint('code', name=op.f('uq_article_code')),
        sa.UniqueConstraint('parcel_id', name=op.f('uq_article_parcel_id')),
    )
    op.create_index(op.f('ix_article_active'), 'article', ['active'], unique=False)
    op.create_index(op.f('ix_article_article_type_code'), 'article', ['article_type_code'], unique=False)
    op.create_index(op.f('ix_article_family_id'), 'article', ['family_id'], unique=False)
    op.create_index(op.f('ix_article_parc_id'), 'article', ['parc_id'], unique=False)
    op.create_index(op.f('ix_article_site_id'), 'article', ['site_id'], unique=False)
    op.create_index(op.f('ix_article_status'), 'article', ['status'], unique=False)

    op.create_table(
        'uom_conversion',
        sa.Column('from_uom_id', sa.Uuid(), nullable=False),
        sa.Column('to_uom_id', sa.Uuid(), nullable=False),
        sa.Column('factor', sa.Numeric(precision=18, scale=4), nullable=False),
        sa.Column('article_id', sa.Uuid(), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint('factor > 0', name=op.f('ck_uom_conversion_factor')),
        sa.ForeignKeyConstraint(['article_id'], ['article.id'], name=op.f('fk_uom_conversion_article_id_article'), ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['from_uom_id'], ['uom.id'], name=op.f('fk_uom_conversion_from_uom_id_uom'), ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['to_uom_id'], ['uom.id'], name=op.f('fk_uom_conversion_to_uom_id_uom'), ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_uom_conversion')),
        sa.UniqueConstraint('from_uom_id', 'to_uom_id', 'article_id', name='uq_uom_conversion_article'),
    )
    op.create_index(op.f('ix_uom_conversion_article_id'), 'uom_conversion', ['article_id'], unique=False)
    op.create_index(op.f('ix_uom_conversion_from_uom_id'), 'uom_conversion', ['from_uom_id'], unique=False)
    op.create_index(op.f('ix_uom_conversion_to_uom_id'), 'uom_conversion', ['to_uom_id'], unique=False)
    op.create_index('ux_uom_conversion_global', 'uom_conversion', ['from_uom_id', 'to_uom_id'], unique=True,
                    postgresql_where=sa.text('article_id IS NULL'))

    op.create_table(
        'article_variant',
        sa.Column('article_id', sa.Uuid(), nullable=False),
        sa.Column('code', sa.String(length=60), nullable=False),
        sa.Column('attributes', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column('price_delta', sa.BigInteger(), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['article_id'], ['article.id'], name=op.f('fk_article_variant_article_id_article'), ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_article_variant')),
        sa.UniqueConstraint('code', name=op.f('uq_article_variant_code')),
    )
    op.create_index(op.f('ix_article_variant_article_id'), 'article_variant', ['article_id'], unique=False)

    op.create_table(
        'bom',
        sa.Column('article_id', sa.Uuid(), nullable=False),
        sa.Column('version', sa.Integer(), nullable=False),
        sa.Column('active', sa.Boolean(), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['article_id'], ['article.id'], name=op.f('fk_bom_article_id_article'), ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_bom')),
    )
    op.create_index(op.f('ix_bom_article_id'), 'bom', ['article_id'], unique=False)

    op.create_table(
        'bom_line',
        sa.Column('bom_id', sa.Uuid(), nullable=False),
        sa.Column('component_id', sa.Uuid(), nullable=False),
        sa.Column('quantity', sa.Numeric(precision=18, scale=4), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint('quantity > 0', name=op.f('ck_bom_line_quantity')),
        sa.ForeignKeyConstraint(['bom_id'], ['bom.id'], name=op.f('fk_bom_line_bom_id_bom'), ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['component_id'], ['article.id'], name=op.f('fk_bom_line_component_id_article'), ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_bom_line')),
    )
    op.create_index(op.f('ix_bom_line_bom_id'), 'bom_line', ['bom_id'], unique=False)
    op.create_index(op.f('ix_bom_line_component_id'), 'bom_line', ['component_id'], unique=False)

    op.create_table(
        'article_document',
        sa.Column('article_id', sa.Uuid(), nullable=False),
        sa.Column('doc_type', sa.String(length=60), nullable=False),
        sa.Column('file_path', sa.String(length=300), nullable=False),
        sa.Column('retained_until_settled', sa.Boolean(), nullable=False),
        sa.Column('file_hash', sa.String(length=64), nullable=True),
        sa.Column('released_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['article_id'], ['article.id'], name=op.f('fk_article_document_article_id_article'), ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_article_document')),
    )
    op.create_index(op.f('ix_article_document_article_id'), 'article_document', ['article_id'], unique=False)

    op.create_table(
        'price_list',
        sa.Column('name', sa.String(length=120), nullable=False),
        sa.Column('currency', sa.String(length=3), nullable=False),
        sa.Column('valid_from', sa.Date(), nullable=False),
        sa.Column('valid_to', sa.Date(), nullable=True),
        sa.Column('active', sa.Boolean(), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_price_list')),
    )

    op.create_table(
        'price_list_item',
        sa.Column('price_list_id', sa.Uuid(), nullable=False),
        sa.Column('article_id', sa.Uuid(), nullable=False),
        sa.Column('price', sa.BigInteger(), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint('price >= 0', name=op.f('ck_price_list_item_price')),
        sa.ForeignKeyConstraint(['article_id'], ['article.id'], name=op.f('fk_price_list_item_article_id_article'), ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['price_list_id'], ['price_list.id'], name=op.f('fk_price_list_item_price_list_id_price_list'), ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_price_list_item')),
        sa.UniqueConstraint('price_list_id', 'article_id', name='uq_price_list_item_article'),
    )
    op.create_index(op.f('ix_price_list_item_article_id'), 'price_list_item', ['article_id'], unique=False)
    op.create_index(op.f('ix_price_list_item_price_list_id'), 'price_list_item', ['price_list_id'], unique=False)

    # Garde PostgreSQL sur le cycle de vie d'un article unique (CAT-03).
    op.execute("""
        CREATE OR REPLACE FUNCTION article_status_guard() RETURNS trigger AS $$
        BEGIN
            IF OLD.status = 'remis' AND NEW.status <> 'remis' THEN
                RAISE EXCEPTION 'Un article remis ne change plus de statut';
            END IF;
            IF OLD.status = 'solde' AND NEW.status NOT IN ('solde', 'remis') THEN
                RAISE EXCEPTION 'Un article soldé ne peut que passer à remis';
            END IF;
            RETURN NEW;
        END;
        $$ LANGUAGE plpgsql;
    """)
    op.execute("""
        CREATE TRIGGER trg_article_status BEFORE UPDATE OF status ON article
        FOR EACH ROW EXECUTE FUNCTION article_status_guard();
    """)


def downgrade() -> None:
    op.execute("DROP TRIGGER IF EXISTS trg_article_status ON article")
    op.execute("DROP FUNCTION IF EXISTS article_status_guard()")
    op.drop_index(op.f('ix_price_list_item_price_list_id'), table_name='price_list_item')
    op.drop_index(op.f('ix_price_list_item_article_id'), table_name='price_list_item')
    op.drop_table('price_list_item')
    op.drop_table('price_list')
    op.drop_index(op.f('ix_article_document_article_id'), table_name='article_document')
    op.drop_table('article_document')
    op.drop_index(op.f('ix_bom_line_component_id'), table_name='bom_line')
    op.drop_index(op.f('ix_bom_line_bom_id'), table_name='bom_line')
    op.drop_table('bom_line')
    op.drop_index(op.f('ix_bom_article_id'), table_name='bom')
    op.drop_table('bom')
    op.drop_index(op.f('ix_article_variant_article_id'), table_name='article_variant')
    op.drop_table('article_variant')
    op.drop_index('ux_uom_conversion_global', table_name='uom_conversion', postgresql_where=sa.text('article_id IS NULL'))
    op.drop_index(op.f('ix_uom_conversion_to_uom_id'), table_name='uom_conversion')
    op.drop_index(op.f('ix_uom_conversion_from_uom_id'), table_name='uom_conversion')
    op.drop_index(op.f('ix_uom_conversion_article_id'), table_name='uom_conversion')
    op.drop_table('uom_conversion')
    op.drop_index(op.f('ix_article_status'), table_name='article')
    op.drop_index(op.f('ix_article_site_id'), table_name='article')
    op.drop_index(op.f('ix_article_parc_id'), table_name='article')
    op.drop_index(op.f('ix_article_family_id'), table_name='article')
    op.drop_index(op.f('ix_article_article_type_code'), table_name='article')
    op.drop_index(op.f('ix_article_active'), table_name='article')
    op.drop_table('article')
    op.drop_index(op.f('ix_parc_manager_id'), table_name='parc')
    op.drop_index(op.f('ix_parc_agency_id'), table_name='parc')
    op.drop_table('parc')
    op.drop_index(op.f('ix_parcel_site_id'), table_name='parcel')
    op.drop_table('parcel')
    op.drop_index(op.f('ix_site_manager_id'), table_name='site')
    op.drop_index(op.f('ix_site_agency_id'), table_name='site')
    op.drop_table('site')
    op.drop_table('uom')
    op.drop_index(op.f('ix_article_family_parent_id'), table_name='article_family')
    op.drop_index(op.f('ix_article_family_article_type_code'), table_name='article_family')
    op.drop_table('article_family')
