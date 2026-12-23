"""module stk : stock, magasins et stock avancé (32 tables)

Révision : 2b3c4d5e6f70
Précédente : 1a2b3c4d5e6f
Créée le : 2026-12-22 00:32:00
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = '2b3c4d5e6f70'
down_revision: str | Sequence[str] | None = '1a2b3c4d5e6f'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        'warehouse',
        sa.Column('agency_id', sa.Uuid(), nullable=False),
        sa.Column('code', sa.String(length=40), nullable=False),
        sa.Column('name', sa.String(length=120), nullable=False),
        sa.Column('kind', sa.String(length=24), nullable=False),
        sa.Column('manager_id', sa.Uuid(), nullable=True),
        sa.Column('capacity', sa.Numeric(precision=18, scale=4), nullable=True),
        sa.Column('address', sa.String(length=200), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("kind IN ('magasin', 'site', 'parc', 'vehicule_commercial')", name=op.f('ck_warehouse_kind')),
        sa.ForeignKeyConstraint(['agency_id'], ['agency.id'], name=op.f('fk_warehouse_agency_id_agency'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['manager_id'], ['app_user.id'], name=op.f('fk_warehouse_manager_id_app_user'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_warehouse')),
        sa.UniqueConstraint('code', name=op.f('uq_warehouse_code')),
    )
    op.create_index(op.f('ix_warehouse_agency_id'), 'warehouse', ['agency_id'], unique=False)
    op.create_index(op.f('ix_warehouse_manager_id'), 'warehouse', ['manager_id'], unique=False)

    op.create_table(
        'location',
        sa.Column('warehouse_id', sa.Uuid(), nullable=False),
        sa.Column('parent_id', sa.Uuid(), nullable=True),
        sa.Column('code', sa.String(length=60), nullable=False),
        sa.Column('kind', sa.String(length=20), nullable=False),
        sa.Column('capacity', sa.Numeric(precision=18, scale=4), nullable=True),
        sa.Column('qr_code', sa.String(length=120), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint(
            "kind IN ('entrepot', 'zone', 'allee', 'rack', 'niveau', 'case', 'reception', 'quarantaine', 'expedition', 'rebut', 'perte')",
            name=op.f('ck_location_kind'),
        ),
        sa.ForeignKeyConstraint(['parent_id'], ['location.id'], name=op.f('fk_location_parent_id_location'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['warehouse_id'], ['warehouse.id'], name=op.f('fk_location_warehouse_id_warehouse'), ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_location')),
        sa.UniqueConstraint('qr_code', name=op.f('uq_location_qr_code')),
        sa.UniqueConstraint('warehouse_id', 'code', name='uq_location_warehouse_code'),
    )
    op.create_index(op.f('ix_location_parent_id'), 'location', ['parent_id'], unique=False)
    op.create_index(op.f('ix_location_warehouse_id'), 'location', ['warehouse_id'], unique=False)

    op.create_table(
        'supplier',
        sa.Column('code', sa.String(length=40), nullable=False),
        sa.Column('name', sa.String(length=160), nullable=False),
        sa.Column('phone', sa.String(length=30), nullable=True),
        sa.Column('email', sa.String(length=160), nullable=True),
        sa.Column('address', sa.Text(), nullable=True),
        sa.Column('avg_lead_days', sa.Integer(), nullable=True),
        sa.Column('active', sa.Boolean(), nullable=False),
        sa.Column('partner_id', sa.Uuid(), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_supplier')),
        sa.UniqueConstraint('code', name=op.f('uq_supplier_code')),
    )
    op.create_index(op.f('ix_supplier_partner_id'), 'supplier', ['partner_id'], unique=False)

    op.create_table(
        'supplier_score',
        sa.Column('supplier_id', sa.Uuid(), nullable=False),
        sa.Column('period', sa.Date(), nullable=False),
        sa.Column('on_time_pct', sa.Numeric(precision=18, scale=4), nullable=True),
        sa.Column('conformity_pct', sa.Numeric(precision=18, scale=4), nullable=True),
        sa.Column('price_variance_pct', sa.Numeric(precision=18, scale=4), nullable=True),
        sa.Column('score', sa.Numeric(precision=18, scale=4), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['supplier_id'], ['supplier.id'], name=op.f('fk_supplier_score_supplier_id_supplier'), ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_supplier_score')),
        sa.UniqueConstraint('supplier_id', 'period', name='uq_supplier_score_period'),
    )
    op.create_index(op.f('ix_supplier_score_supplier_id'), 'supplier_score', ['supplier_id'], unique=False)

    op.create_table(
        'stock_lot',
        sa.Column('article_id', sa.Uuid(), nullable=False),
        sa.Column('number', sa.String(length=80), nullable=False),
        sa.Column('expiry_date', sa.Date(), nullable=True),
        sa.Column('supplier_id', sa.Uuid(), nullable=True),
        sa.Column('received_on', sa.Date(), nullable=True),
        sa.Column('status', sa.String(length=16), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("status IN ('libre', 'quarantaine', 'bloque')", name=op.f('ck_stock_lot_status')),
        sa.ForeignKeyConstraint(['article_id'], ['article.id'], name=op.f('fk_stock_lot_article_id_article'), ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['supplier_id'], ['supplier.id'], name=op.f('fk_stock_lot_supplier_id_supplier'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_stock_lot')),
        sa.UniqueConstraint('article_id', 'number', name='uq_stock_lot_article_number'),
    )
    op.create_index(op.f('ix_stock_lot_article_id'), 'stock_lot', ['article_id'], unique=False)
    op.create_index(op.f('ix_stock_lot_expiry_date'), 'stock_lot', ['expiry_date'], unique=False)
    op.create_index(op.f('ix_stock_lot_status'), 'stock_lot', ['status'], unique=False)
    op.create_index(op.f('ix_stock_lot_supplier_id'), 'stock_lot', ['supplier_id'], unique=False)

    op.create_table(
        'stock_serial',
        sa.Column('article_id', sa.Uuid(), nullable=False),
        sa.Column('lot_id', sa.Uuid(), nullable=True),
        sa.Column('number', sa.String(length=80), nullable=False),
        sa.Column('imei', sa.String(length=60), nullable=True),
        sa.Column('chassis', sa.String(length=60), nullable=True),
        sa.Column('status', sa.String(length=16), nullable=False),
        sa.Column('location_id', sa.Uuid(), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("status IN ('en_stock', 'reserve', 'vendu', 'en_main', 'rendu', 'perdu')", name=op.f('ck_stock_serial_status')),
        sa.ForeignKeyConstraint(['article_id'], ['article.id'], name=op.f('fk_stock_serial_article_id_article'), ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['location_id'], ['location.id'], name=op.f('fk_stock_serial_location_id_location'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['lot_id'], ['stock_lot.id'], name=op.f('fk_stock_serial_lot_id_stock_lot'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_stock_serial')),
        sa.UniqueConstraint('article_id', 'number', name='uq_stock_serial_article_number'),
    )
    op.create_index(op.f('ix_stock_serial_article_id'), 'stock_serial', ['article_id'], unique=False)
    op.create_index(op.f('ix_stock_serial_location_id'), 'stock_serial', ['location_id'], unique=False)
    op.create_index(op.f('ix_stock_serial_lot_id'), 'stock_serial', ['lot_id'], unique=False)
    op.create_index(op.f('ix_stock_serial_status'), 'stock_serial', ['status'], unique=False)

    op.create_table(
        'stock_quant',
        sa.Column('article_id', sa.Uuid(), nullable=False),
        sa.Column('lot_id', sa.Uuid(), nullable=True),
        sa.Column('location_id', sa.Uuid(), nullable=False),
        sa.Column('qty_physical', sa.Numeric(precision=18, scale=4), nullable=False),
        sa.Column('qty_reserved', sa.Numeric(precision=18, scale=4), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint('qty_physical >= 0', name=op.f('ck_stock_quant_qty_physical')),
        sa.CheckConstraint('qty_reserved >= 0', name=op.f('ck_stock_quant_qty_reserved')),
        sa.CheckConstraint('qty_reserved <= qty_physical', name=op.f('ck_stock_quant_reserved_le_physical')),
        sa.ForeignKeyConstraint(['article_id'], ['article.id'], name=op.f('fk_stock_quant_article_id_article'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['location_id'], ['location.id'], name=op.f('fk_stock_quant_location_id_location'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['lot_id'], ['stock_lot.id'], name=op.f('fk_stock_quant_lot_id_stock_lot'), ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_stock_quant')),
    )
    op.create_index(op.f('ix_stock_quant_article_id'), 'stock_quant', ['article_id'], unique=False)
    op.create_index(op.f('ix_stock_quant_location_id'), 'stock_quant', ['location_id'], unique=False)
    op.create_index(op.f('ix_stock_quant_lot_id'), 'stock_quant', ['lot_id'], unique=False)
    op.create_index(
        'ux_stock_quant', 'stock_quant',
        ['article_id', sa.text("coalesce(lot_id, '00000000-0000-0000-0000-000000000000'::uuid)"), 'location_id'],
        unique=True,
    )

    op.create_table(
        'stock_move',
        sa.Column('kind', sa.String(length=24), nullable=False),
        sa.Column('article_id', sa.Uuid(), nullable=False),
        sa.Column('lot_id', sa.Uuid(), nullable=True),
        sa.Column('serial_id', sa.Uuid(), nullable=True),
        sa.Column('from_location_id', sa.Uuid(), nullable=True),
        sa.Column('to_location_id', sa.Uuid(), nullable=True),
        sa.Column('quantity', sa.Numeric(precision=18, scale=4), nullable=False),
        sa.Column('unit_cost', sa.BigInteger(), nullable=True),
        sa.Column('reason', sa.Text(), nullable=True),
        sa.Column('piece_type', sa.String(length=40), nullable=True),
        sa.Column('piece_id', sa.Uuid(), nullable=True),
        sa.Column('user_id', sa.Uuid(), nullable=False),
        sa.Column('occurred_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('commercial_id', sa.Uuid(), nullable=True),
        sa.Column('client_op_id', sa.Uuid(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.CheckConstraint(
            "kind IN ('reception', 'sortie', 'remise_commercial', 'retour_commercial', 'transfert_sortie', 'transfert_entree', 'ajustement', 'rebut', 'perte', 'retour_fournisseur', 'retour_client', 'inventaire', 'consignation')",
            name=op.f('ck_stock_move_kind'),
        ),
        sa.CheckConstraint('quantity <> 0', name=op.f('ck_stock_move_nonzero_qty')),
        sa.ForeignKeyConstraint(['article_id'], ['article.id'], name=op.f('fk_stock_move_article_id_article'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['commercial_id'], ['app_user.id'], name=op.f('fk_stock_move_commercial_id_app_user'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['from_location_id'], ['location.id'], name=op.f('fk_stock_move_from_location_id_location'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['lot_id'], ['stock_lot.id'], name=op.f('fk_stock_move_lot_id_stock_lot'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['serial_id'], ['stock_serial.id'], name=op.f('fk_stock_move_serial_id_stock_serial'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['to_location_id'], ['location.id'], name=op.f('fk_stock_move_to_location_id_location'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['user_id'], ['app_user.id'], name=op.f('fk_stock_move_user_id_app_user'), ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_stock_move')),
        sa.UniqueConstraint('client_op_id', name=op.f('uq_stock_move_client_op_id')),
    )
    op.create_index(op.f('ix_stock_move_article_id'), 'stock_move', ['article_id'], unique=False)
    op.create_index(op.f('ix_stock_move_commercial_id'), 'stock_move', ['commercial_id'], unique=False)
    op.create_index(op.f('ix_stock_move_from_location_id'), 'stock_move', ['from_location_id'], unique=False)
    op.create_index(op.f('ix_stock_move_kind'), 'stock_move', ['kind'], unique=False)
    op.create_index(op.f('ix_stock_move_lot_id'), 'stock_move', ['lot_id'], unique=False)
    op.create_index(op.f('ix_stock_move_piece_id'), 'stock_move', ['piece_id'], unique=False)
    op.create_index(op.f('ix_stock_move_serial_id'), 'stock_move', ['serial_id'], unique=False)
    op.create_index(op.f('ix_stock_move_to_location_id'), 'stock_move', ['to_location_id'], unique=False)
    op.create_index(op.f('ix_stock_move_user_id'), 'stock_move', ['user_id'], unique=False)

    op.create_table(
        'stock_in_hand',
        sa.Column('commercial_id', sa.Uuid(), nullable=False),
        sa.Column('article_id', sa.Uuid(), nullable=False),
        sa.Column('lot_id', sa.Uuid(), nullable=True),
        sa.Column('serial_id', sa.Uuid(), nullable=True),
        sa.Column('quantity', sa.Numeric(precision=18, scale=4), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint('quantity >= 0', name=op.f('ck_stock_in_hand_quantity')),
        sa.ForeignKeyConstraint(['article_id'], ['article.id'], name=op.f('fk_stock_in_hand_article_id_article'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['commercial_id'], ['app_user.id'], name=op.f('fk_stock_in_hand_commercial_id_app_user'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['lot_id'], ['stock_lot.id'], name=op.f('fk_stock_in_hand_lot_id_stock_lot'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['serial_id'], ['stock_serial.id'], name=op.f('fk_stock_in_hand_serial_id_stock_serial'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_stock_in_hand')),
    )
    op.create_index(op.f('ix_stock_in_hand_article_id'), 'stock_in_hand', ['article_id'], unique=False)
    op.create_index(op.f('ix_stock_in_hand_commercial_id'), 'stock_in_hand', ['commercial_id'], unique=False)
    op.create_index(op.f('ix_stock_in_hand_lot_id'), 'stock_in_hand', ['lot_id'], unique=False)
    op.create_index(op.f('ix_stock_in_hand_serial_id'), 'stock_in_hand', ['serial_id'], unique=False)

    op.create_table(
        'label_print',
        sa.Column('kind', sa.String(length=20), nullable=False),
        sa.Column('target_id', sa.Uuid(), nullable=False),
        sa.Column('code', sa.String(length=120), nullable=False),
        sa.Column('printed_by', sa.Uuid(), nullable=True),
        sa.Column('printed_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.CheckConstraint("kind IN ('emplacement', 'lot', 'article')", name=op.f('ck_label_print_kind')),
        sa.ForeignKeyConstraint(['printed_by'], ['app_user.id'], name=op.f('fk_label_print_printed_by_app_user'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_label_print')),
    )
    op.create_index(op.f('ix_label_print_printed_by'), 'label_print', ['printed_by'], unique=False)

    op.create_table(
        'hand_over',
        sa.Column('commercial_id', sa.Uuid(), nullable=False),
        sa.Column('storekeeper_id', sa.Uuid(), nullable=False),
        sa.Column('warehouse_id', sa.Uuid(), nullable=False),
        sa.Column('status', sa.String(length=16), nullable=False),
        sa.Column('signature', sa.Text(), nullable=True),
        sa.Column('confirmed_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("status IN ('demandee', 'validee', 'confirmee', 'annulee')", name=op.f('ck_hand_over_status')),
        sa.ForeignKeyConstraint(['commercial_id'], ['app_user.id'], name=op.f('fk_hand_over_commercial_id_app_user'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['storekeeper_id'], ['app_user.id'], name=op.f('fk_hand_over_storekeeper_id_app_user'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['warehouse_id'], ['warehouse.id'], name=op.f('fk_hand_over_warehouse_id_warehouse'), ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_hand_over')),
    )
    op.create_index(op.f('ix_hand_over_commercial_id'), 'hand_over', ['commercial_id'], unique=False)
    op.create_index(op.f('ix_hand_over_storekeeper_id'), 'hand_over', ['storekeeper_id'], unique=False)
    op.create_index(op.f('ix_hand_over_warehouse_id'), 'hand_over', ['warehouse_id'], unique=False)

    op.create_table(
        'hand_over_line',
        sa.Column('hand_over_id', sa.Uuid(), nullable=False),
        sa.Column('article_id', sa.Uuid(), nullable=False),
        sa.Column('lot_id', sa.Uuid(), nullable=True),
        sa.Column('serial_id', sa.Uuid(), nullable=True),
        sa.Column('quantity', sa.Numeric(precision=18, scale=4), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint('quantity > 0', name=op.f('ck_hand_over_line_quantity')),
        sa.ForeignKeyConstraint(['article_id'], ['article.id'], name=op.f('fk_hand_over_line_article_id_article'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['hand_over_id'], ['hand_over.id'], name=op.f('fk_hand_over_line_hand_over_id_hand_over'), ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['lot_id'], ['stock_lot.id'], name=op.f('fk_hand_over_line_lot_id_stock_lot'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['serial_id'], ['stock_serial.id'], name=op.f('fk_hand_over_line_serial_id_stock_serial'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_hand_over_line')),
    )
    op.create_index(op.f('ix_hand_over_line_article_id'), 'hand_over_line', ['article_id'], unique=False)
    op.create_index(op.f('ix_hand_over_line_hand_over_id'), 'hand_over_line', ['hand_over_id'], unique=False)

    op.create_table(
        'stock_return',
        sa.Column('kind', sa.String(length=20), nullable=False),
        sa.Column('sale_id', sa.Uuid(), nullable=True),
        sa.Column('supplier_id', sa.Uuid(), nullable=True),
        sa.Column('reason', sa.Text(), nullable=False),
        sa.Column('condition', sa.String(length=16), nullable=True),
        sa.Column('status', sa.String(length=16), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("kind IN ('commercial', 'client', 'fournisseur')", name=op.f('ck_stock_return_kind')),
        sa.CheckConstraint("condition IS NULL OR condition IN ('bon', 'endommage', 'perdu')", name=op.f('ck_stock_return_condition')),
        sa.CheckConstraint("status IN ('brouillon', 'valide', 'clos')", name=op.f('ck_stock_return_status')),
        sa.ForeignKeyConstraint(['supplier_id'], ['supplier.id'], name=op.f('fk_stock_return_supplier_id_supplier'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_stock_return')),
    )
    op.create_index(op.f('ix_stock_return_sale_id'), 'stock_return', ['sale_id'], unique=False)
    op.create_index(op.f('ix_stock_return_supplier_id'), 'stock_return', ['supplier_id'], unique=False)

    op.create_table(
        'stock_return_line',
        sa.Column('return_id', sa.Uuid(), nullable=False),
        sa.Column('article_id', sa.Uuid(), nullable=False),
        sa.Column('lot_id', sa.Uuid(), nullable=True),
        sa.Column('quantity', sa.Numeric(precision=18, scale=4), nullable=False),
        sa.Column('destination_location_id', sa.Uuid(), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['article_id'], ['article.id'], name=op.f('fk_stock_return_line_article_id_article'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['destination_location_id'], ['location.id'], name=op.f('fk_stock_return_line_destination_location_id_location'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['lot_id'], ['stock_lot.id'], name=op.f('fk_stock_return_line_lot_id_stock_lot'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['return_id'], ['stock_return.id'], name=op.f('fk_stock_return_line_return_id_stock_return'), ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_stock_return_line')),
    )
    op.create_index(op.f('ix_stock_return_line_article_id'), 'stock_return_line', ['article_id'], unique=False)
    op.create_index(op.f('ix_stock_return_line_return_id'), 'stock_return_line', ['return_id'], unique=False)

    op.create_table(
        'transfer',
        sa.Column('number', sa.String(length=60), nullable=False),
        sa.Column('kind', sa.String(length=20), nullable=False),
        sa.Column('from_warehouse_id', sa.Uuid(), nullable=False),
        sa.Column('to_warehouse_id', sa.Uuid(), nullable=True),
        sa.Column('to_country', sa.String(length=2), nullable=True),
        sa.Column('to_agency_code', sa.String(length=30), nullable=True),
        sa.Column('status', sa.String(length=16), nullable=False),
        sa.Column('validated_agency_by', sa.Uuid(), nullable=True),
        sa.Column('validated_direction_by', sa.Uuid(), nullable=True),
        sa.Column('shipped_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('received_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('value_fcfa', sa.BigInteger(), nullable=True),
        sa.Column('rate', sa.Numeric(precision=18, scale=4), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("kind IN ('inter_agence', 'inter_pays')", name=op.f('ck_transfer_kind')),
        sa.CheckConstraint("status IN ('demande', 'valide', 'en_transit', 'recu', 'ecart', 'annule')", name=op.f('ck_transfer_status')),
        sa.ForeignKeyConstraint(['from_warehouse_id'], ['warehouse.id'], name=op.f('fk_transfer_from_warehouse_id_warehouse'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['to_warehouse_id'], ['warehouse.id'], name=op.f('fk_transfer_to_warehouse_id_warehouse'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['validated_agency_by'], ['app_user.id'], name=op.f('fk_transfer_validated_agency_by_app_user'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['validated_direction_by'], ['app_user.id'], name=op.f('fk_transfer_validated_direction_by_app_user'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_transfer')),
        sa.UniqueConstraint('number', name=op.f('uq_transfer_number')),
    )
    op.create_index(op.f('ix_transfer_from_warehouse_id'), 'transfer', ['from_warehouse_id'], unique=False)
    op.create_index(op.f('ix_transfer_status'), 'transfer', ['status'], unique=False)
    op.create_index(op.f('ix_transfer_to_warehouse_id'), 'transfer', ['to_warehouse_id'], unique=False)

    op.create_table(
        'transfer_line',
        sa.Column('transfer_id', sa.Uuid(), nullable=False),
        sa.Column('article_id', sa.Uuid(), nullable=False),
        sa.Column('lot_id', sa.Uuid(), nullable=True),
        sa.Column('serial_id', sa.Uuid(), nullable=True),
        sa.Column('qty_sent', sa.Numeric(precision=18, scale=4), nullable=False),
        sa.Column('qty_received', sa.Numeric(precision=18, scale=4), nullable=True),
        sa.Column('variance_reason', sa.Text(), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['article_id'], ['article.id'], name=op.f('fk_transfer_line_article_id_article'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['lot_id'], ['stock_lot.id'], name=op.f('fk_transfer_line_lot_id_stock_lot'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['serial_id'], ['stock_serial.id'], name=op.f('fk_transfer_line_serial_id_stock_serial'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['transfer_id'], ['transfer.id'], name=op.f('fk_transfer_line_transfer_id_transfer'), ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_transfer_line')),
    )
    op.create_index(op.f('ix_transfer_line_article_id'), 'transfer_line', ['article_id'], unique=False)
    op.create_index(op.f('ix_transfer_line_transfer_id'), 'transfer_line', ['transfer_id'], unique=False)

    op.create_table(
        'inventory',
        sa.Column('warehouse_id', sa.Uuid(), nullable=False),
        sa.Column('kind', sa.String(length=16), nullable=False),
        sa.Column('status', sa.String(length=16), nullable=False),
        sa.Column('counter_id', sa.Uuid(), nullable=True),
        sa.Column('validator_id', sa.Uuid(), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("kind IN ('tournant', 'complet')", name=op.f('ck_inventory_kind')),
        sa.CheckConstraint("status IN ('ouvert', 'comptage', 'ecarts', 'valide', 'clos')", name=op.f('ck_inventory_status')),
        sa.ForeignKeyConstraint(['counter_id'], ['app_user.id'], name=op.f('fk_inventory_counter_id_app_user'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['validator_id'], ['app_user.id'], name=op.f('fk_inventory_validator_id_app_user'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['warehouse_id'], ['warehouse.id'], name=op.f('fk_inventory_warehouse_id_warehouse'), ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_inventory')),
    )
    op.create_index(op.f('ix_inventory_warehouse_id'), 'inventory', ['warehouse_id'], unique=False)

    op.create_table(
        'inventory_line',
        sa.Column('inventory_id', sa.Uuid(), nullable=False),
        sa.Column('article_id', sa.Uuid(), nullable=False),
        sa.Column('lot_id', sa.Uuid(), nullable=True),
        sa.Column('location_id', sa.Uuid(), nullable=True),
        sa.Column('qty_theoretical', sa.Numeric(precision=18, scale=4), nullable=True),
        sa.Column('qty_counted', sa.Numeric(precision=18, scale=4), nullable=True),
        sa.Column('variance', sa.Numeric(precision=18, scale=4), nullable=True),
        sa.Column('reason', sa.Text(), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['article_id'], ['article.id'], name=op.f('fk_inventory_line_article_id_article'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['inventory_id'], ['inventory.id'], name=op.f('fk_inventory_line_inventory_id_inventory'), ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['location_id'], ['location.id'], name=op.f('fk_inventory_line_location_id_location'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['lot_id'], ['stock_lot.id'], name=op.f('fk_inventory_line_lot_id_stock_lot'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_inventory_line')),
    )
    op.create_index(op.f('ix_inventory_line_article_id'), 'inventory_line', ['article_id'], unique=False)
    op.create_index(op.f('ix_inventory_line_inventory_id'), 'inventory_line', ['inventory_id'], unique=False)

    op.create_table(
        'stock_adjustment',
        sa.Column('number', sa.String(length=60), nullable=False),
        sa.Column('warehouse_id', sa.Uuid(), nullable=False),
        sa.Column('inventory_id', sa.Uuid(), nullable=True),
        sa.Column('kind', sa.String(length=16), nullable=False),
        sa.Column('reason', sa.Text(), nullable=False),
        sa.Column('attachment', sa.String(length=300), nullable=True),
        sa.Column('amount', sa.BigInteger(), nullable=True),
        sa.Column('threshold_exceeded', sa.Boolean(), nullable=False),
        sa.Column('status', sa.String(length=16), nullable=False),
        sa.Column('proposed_by', sa.Uuid(), nullable=False),
        sa.Column('validated_by', sa.Uuid(), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("kind IN ('casse', 'perte', 'vol', 'rebut', 'ecart', 'autre')", name=op.f('ck_stock_adjustment_kind')),
        sa.CheckConstraint("status IN ('propose', 'valide', 'refuse')", name=op.f('ck_stock_adjustment_status')),
        sa.ForeignKeyConstraint(['inventory_id'], ['inventory.id'], name=op.f('fk_stock_adjustment_inventory_id_inventory'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['proposed_by'], ['app_user.id'], name=op.f('fk_stock_adjustment_proposed_by_app_user'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['validated_by'], ['app_user.id'], name=op.f('fk_stock_adjustment_validated_by_app_user'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['warehouse_id'], ['warehouse.id'], name=op.f('fk_stock_adjustment_warehouse_id_warehouse'), ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_stock_adjustment')),
        sa.UniqueConstraint('number', name=op.f('uq_stock_adjustment_number')),
    )
    op.create_index(op.f('ix_stock_adjustment_inventory_id'), 'stock_adjustment', ['inventory_id'], unique=False)
    op.create_index(op.f('ix_stock_adjustment_proposed_by'), 'stock_adjustment', ['proposed_by'], unique=False)
    op.create_index(op.f('ix_stock_adjustment_validated_by'), 'stock_adjustment', ['validated_by'], unique=False)
    op.create_index(op.f('ix_stock_adjustment_warehouse_id'), 'stock_adjustment', ['warehouse_id'], unique=False)

    op.create_table(
        'stock_adjustment_line',
        sa.Column('adjustment_id', sa.Uuid(), nullable=False),
        sa.Column('article_id', sa.Uuid(), nullable=False),
        sa.Column('lot_id', sa.Uuid(), nullable=True),
        sa.Column('location_id', sa.Uuid(), nullable=True),
        sa.Column('quantity', sa.Numeric(precision=18, scale=4), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['adjustment_id'], ['stock_adjustment.id'], name=op.f('fk_stock_adjustment_line_adjustment_id_stock_adjustment'), ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['article_id'], ['article.id'], name=op.f('fk_stock_adjustment_line_article_id_article'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['location_id'], ['location.id'], name=op.f('fk_stock_adjustment_line_location_id_location'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['lot_id'], ['stock_lot.id'], name=op.f('fk_stock_adjustment_line_lot_id_stock_lot'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_stock_adjustment_line')),
    )
    op.create_index(op.f('ix_stock_adjustment_line_adjustment_id'), 'stock_adjustment_line', ['adjustment_id'], unique=False)
    op.create_index(op.f('ix_stock_adjustment_line_article_id'), 'stock_adjustment_line', ['article_id'], unique=False)

    op.create_table(
        'consignment',
        sa.Column('kind', sa.String(length=16), nullable=False),
        sa.Column('partner_name', sa.String(length=160), nullable=False),
        sa.Column('warehouse_id', sa.Uuid(), nullable=True),
        sa.Column('status', sa.String(length=16), nullable=False),
        sa.Column('last_reconciled_on', sa.Date(), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("kind IN ('chez_tiers', 'depot_recu')", name=op.f('ck_consignment_kind')),
        sa.CheckConstraint("status IN ('ouvert', 'rapproche', 'clos')", name=op.f('ck_consignment_status')),
        sa.ForeignKeyConstraint(['warehouse_id'], ['warehouse.id'], name=op.f('fk_consignment_warehouse_id_warehouse'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_consignment')),
    )
    op.create_index(op.f('ix_consignment_warehouse_id'), 'consignment', ['warehouse_id'], unique=False)

    op.create_table(
        'consignment_line',
        sa.Column('consignment_id', sa.Uuid(), nullable=False),
        sa.Column('article_id', sa.Uuid(), nullable=False),
        sa.Column('quantity', sa.Numeric(precision=18, scale=4), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['article_id'], ['article.id'], name=op.f('fk_consignment_line_article_id_article'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['consignment_id'], ['consignment.id'], name=op.f('fk_consignment_line_consignment_id_consignment'), ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_consignment_line')),
    )
    op.create_index(op.f('ix_consignment_line_article_id'), 'consignment_line', ['article_id'], unique=False)
    op.create_index(op.f('ix_consignment_line_consignment_id'), 'consignment_line', ['consignment_id'], unique=False)

    op.create_table(
        'reorder_rule',
        sa.Column('article_id', sa.Uuid(), nullable=False),
        sa.Column('warehouse_id', sa.Uuid(), nullable=False),
        sa.Column('minimum', sa.Numeric(precision=18, scale=4), nullable=False),
        sa.Column('maximum', sa.Numeric(precision=18, scale=4), nullable=False),
        sa.Column('lead_days', sa.Integer(), nullable=True),
        sa.Column('supplier_id', sa.Uuid(), nullable=True),
        sa.Column('active', sa.Boolean(), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['article_id'], ['article.id'], name=op.f('fk_reorder_rule_article_id_article'), ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['supplier_id'], ['supplier.id'], name=op.f('fk_reorder_rule_supplier_id_supplier'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['warehouse_id'], ['warehouse.id'], name=op.f('fk_reorder_rule_warehouse_id_warehouse'), ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_reorder_rule')),
        sa.UniqueConstraint('article_id', 'warehouse_id', name='uq_reorder_rule_article_wh'),
    )
    op.create_index(op.f('ix_reorder_rule_article_id'), 'reorder_rule', ['article_id'], unique=False)
    op.create_index(op.f('ix_reorder_rule_supplier_id'), 'reorder_rule', ['supplier_id'], unique=False)
    op.create_index(op.f('ix_reorder_rule_warehouse_id'), 'reorder_rule', ['warehouse_id'], unique=False)

    op.create_table(
        'purchase_request',
        sa.Column('number', sa.String(length=60), nullable=False),
        sa.Column('requester_id', sa.Uuid(), nullable=False),
        sa.Column('warehouse_id', sa.Uuid(), nullable=True),
        sa.Column('status', sa.String(length=16), nullable=False),
        sa.Column('approved_by', sa.Uuid(), nullable=True),
        sa.Column('reject_reason', sa.Text(), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("status IN ('brouillon', 'soumise', 'approuvee', 'rejetee', 'commandee')", name=op.f('ck_purchase_request_status')),
        sa.ForeignKeyConstraint(['approved_by'], ['app_user.id'], name=op.f('fk_purchase_request_approved_by_app_user'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['requester_id'], ['app_user.id'], name=op.f('fk_purchase_request_requester_id_app_user'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['warehouse_id'], ['warehouse.id'], name=op.f('fk_purchase_request_warehouse_id_warehouse'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_purchase_request')),
        sa.UniqueConstraint('number', name=op.f('uq_purchase_request_number')),
    )
    op.create_index(op.f('ix_purchase_request_requester_id'), 'purchase_request', ['requester_id'], unique=False)
    op.create_index(op.f('ix_purchase_request_warehouse_id'), 'purchase_request', ['warehouse_id'], unique=False)

    op.create_table(
        'purchase_request_line',
        sa.Column('request_id', sa.Uuid(), nullable=False),
        sa.Column('article_id', sa.Uuid(), nullable=False),
        sa.Column('quantity', sa.Numeric(precision=18, scale=4), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['article_id'], ['article.id'], name=op.f('fk_purchase_request_line_article_id_article'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['request_id'], ['purchase_request.id'], name=op.f('fk_purchase_request_line_request_id_purchase_request'), ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_purchase_request_line')),
    )
    op.create_index(op.f('ix_purchase_request_line_article_id'), 'purchase_request_line', ['article_id'], unique=False)
    op.create_index(op.f('ix_purchase_request_line_request_id'), 'purchase_request_line', ['request_id'], unique=False)

    op.create_table(
        'purchase_order',
        sa.Column('number', sa.String(length=60), nullable=False),
        sa.Column('supplier_id', sa.Uuid(), nullable=False),
        sa.Column('request_id', sa.Uuid(), nullable=True),
        sa.Column('warehouse_id', sa.Uuid(), nullable=True),
        sa.Column('status', sa.String(length=16), nullable=False),
        sa.Column('currency', sa.String(length=3), nullable=False),
        sa.Column('total_ht', sa.BigInteger(), nullable=True),
        sa.Column('expected_date', sa.Date(), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("status IN ('brouillon', 'envoye', 'partiel', 'recu', 'clos', 'annule')", name=op.f('ck_purchase_order_status')),
        sa.ForeignKeyConstraint(['request_id'], ['purchase_request.id'], name=op.f('fk_purchase_order_request_id_purchase_request'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['supplier_id'], ['supplier.id'], name=op.f('fk_purchase_order_supplier_id_supplier'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['warehouse_id'], ['warehouse.id'], name=op.f('fk_purchase_order_warehouse_id_warehouse'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_purchase_order')),
        sa.UniqueConstraint('number', name=op.f('uq_purchase_order_number')),
    )
    op.create_index(op.f('ix_purchase_order_request_id'), 'purchase_order', ['request_id'], unique=False)
    op.create_index(op.f('ix_purchase_order_supplier_id'), 'purchase_order', ['supplier_id'], unique=False)
    op.create_index(op.f('ix_purchase_order_warehouse_id'), 'purchase_order', ['warehouse_id'], unique=False)

    op.create_table(
        'purchase_order_line',
        sa.Column('order_id', sa.Uuid(), nullable=False),
        sa.Column('article_id', sa.Uuid(), nullable=False),
        sa.Column('quantity', sa.Numeric(precision=18, scale=4), nullable=False),
        sa.Column('unit_price', sa.BigInteger(), nullable=False),
        sa.Column('qty_received', sa.Numeric(precision=18, scale=4), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['article_id'], ['article.id'], name=op.f('fk_purchase_order_line_article_id_article'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['order_id'], ['purchase_order.id'], name=op.f('fk_purchase_order_line_order_id_purchase_order'), ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_purchase_order_line')),
    )
    op.create_index(op.f('ix_purchase_order_line_article_id'), 'purchase_order_line', ['article_id'], unique=False)
    op.create_index(op.f('ix_purchase_order_line_order_id'), 'purchase_order_line', ['order_id'], unique=False)

    op.create_table(
        'goods_receipt',
        sa.Column('number', sa.String(length=60), nullable=False),
        sa.Column('order_id', sa.Uuid(), nullable=True),
        sa.Column('warehouse_id', sa.Uuid(), nullable=False),
        sa.Column('receiver_id', sa.Uuid(), nullable=False),
        sa.Column('delivery_note', sa.String(length=80), nullable=True),
        sa.Column('status', sa.String(length=16), nullable=False),
        sa.Column('received_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("status IN ('brouillon', 'controle', 'rangee', 'refusee')", name=op.f('ck_goods_receipt_status')),
        sa.ForeignKeyConstraint(['order_id'], ['purchase_order.id'], name=op.f('fk_goods_receipt_order_id_purchase_order'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['receiver_id'], ['app_user.id'], name=op.f('fk_goods_receipt_receiver_id_app_user'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['warehouse_id'], ['warehouse.id'], name=op.f('fk_goods_receipt_warehouse_id_warehouse'), ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_goods_receipt')),
        sa.UniqueConstraint('number', name=op.f('uq_goods_receipt_number')),
    )
    op.create_index(op.f('ix_goods_receipt_order_id'), 'goods_receipt', ['order_id'], unique=False)
    op.create_index(op.f('ix_goods_receipt_receiver_id'), 'goods_receipt', ['receiver_id'], unique=False)
    op.create_index(op.f('ix_goods_receipt_warehouse_id'), 'goods_receipt', ['warehouse_id'], unique=False)

    op.create_table(
        'goods_receipt_line',
        sa.Column('receipt_id', sa.Uuid(), nullable=False),
        sa.Column('order_line_id', sa.Uuid(), nullable=True),
        sa.Column('article_id', sa.Uuid(), nullable=False),
        sa.Column('lot_id', sa.Uuid(), nullable=True),
        sa.Column('quantity', sa.Numeric(precision=18, scale=4), nullable=False),
        sa.Column('qc_decision', sa.String(length=16), nullable=False),
        sa.Column('qc_reason', sa.Text(), nullable=True),
        sa.Column('qc_photo', sa.String(length=300), nullable=True),
        sa.Column('location_id', sa.Uuid(), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("qc_decision IN ('accepte', 'refuse', 'a_controler')", name=op.f('ck_goods_receipt_line_qc_decision')),
        sa.ForeignKeyConstraint(['article_id'], ['article.id'], name=op.f('fk_goods_receipt_line_article_id_article'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['location_id'], ['location.id'], name=op.f('fk_goods_receipt_line_location_id_location'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['lot_id'], ['stock_lot.id'], name=op.f('fk_goods_receipt_line_lot_id_stock_lot'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['order_line_id'], ['purchase_order_line.id'], name=op.f('fk_goods_receipt_line_order_line_id_purchase_order_line'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['receipt_id'], ['goods_receipt.id'], name=op.f('fk_goods_receipt_line_receipt_id_goods_receipt'), ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_goods_receipt_line')),
    )
    op.create_index(op.f('ix_goods_receipt_line_article_id'), 'goods_receipt_line', ['article_id'], unique=False)
    op.create_index(op.f('ix_goods_receipt_line_receipt_id'), 'goods_receipt_line', ['receipt_id'], unique=False)

    op.create_table(
        'valuation_layer',
        sa.Column('article_id', sa.Uuid(), nullable=False),
        sa.Column('lot_id', sa.Uuid(), nullable=True),
        sa.Column('move_id', sa.Uuid(), nullable=False),
        sa.Column('quantity', sa.Numeric(precision=18, scale=4), nullable=False),
        sa.Column('unit_cost', sa.BigInteger(), nullable=False),
        sa.Column('remaining_qty', sa.Numeric(precision=18, scale=4), nullable=True),
        sa.Column('method', sa.String(length=16), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.CheckConstraint("method IN ('cmp', 'fifo', 'standard')", name=op.f('ck_valuation_layer_method')),
        sa.ForeignKeyConstraint(['article_id'], ['article.id'], name=op.f('fk_valuation_layer_article_id_article'), ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['lot_id'], ['stock_lot.id'], name=op.f('fk_valuation_layer_lot_id_stock_lot'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['move_id'], ['stock_move.id'], name=op.f('fk_valuation_layer_move_id_stock_move'), ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_valuation_layer')),
    )
    op.create_index(op.f('ix_valuation_layer_article_id'), 'valuation_layer', ['article_id'], unique=False)
    op.create_index(op.f('ix_valuation_layer_lot_id'), 'valuation_layer', ['lot_id'], unique=False)
    op.create_index(op.f('ix_valuation_layer_move_id'), 'valuation_layer', ['move_id'], unique=False)

    op.create_table(
        'landed_cost',
        sa.Column('receipt_id', sa.Uuid(), nullable=False),
        sa.Column('kind', sa.String(length=16), nullable=False),
        sa.Column('amount', sa.BigInteger(), nullable=False),
        sa.Column('allocation_method', sa.String(length=16), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("allocation_method IN ('valeur', 'quantite', 'poids')", name=op.f('ck_landed_cost_allocation_method')),
        sa.CheckConstraint("kind IN ('transport', 'douane', 'assurance', 'autre')", name=op.f('ck_landed_cost_kind')),
        sa.ForeignKeyConstraint(['receipt_id'], ['goods_receipt.id'], name=op.f('fk_landed_cost_receipt_id_goods_receipt'), ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_landed_cost')),
    )
    op.create_index(op.f('ix_landed_cost_receipt_id'), 'landed_cost', ['receipt_id'], unique=False)

    op.create_table(
        'landed_cost_line',
        sa.Column('landed_cost_id', sa.Uuid(), nullable=False),
        sa.Column('receipt_line_id', sa.Uuid(), nullable=False),
        sa.Column('allocated_amount', sa.BigInteger(), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['landed_cost_id'], ['landed_cost.id'], name=op.f('fk_landed_cost_line_landed_cost_id_landed_cost'), ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['receipt_line_id'], ['goods_receipt_line.id'], name=op.f('fk_landed_cost_line_receipt_line_id_goods_receipt_line'), ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_landed_cost_line')),
    )
    op.create_index(op.f('ix_landed_cost_line_landed_cost_id'), 'landed_cost_line', ['landed_cost_id'], unique=False)
    op.create_index(op.f('ix_landed_cost_line_receipt_line_id'), 'landed_cost_line', ['receipt_line_id'], unique=False)

    # Tables en ajout seul : stock_move et valuation_layer (SQL pays).
    op.execute("""
        CREATE OR REPLACE FUNCTION stock_append_only() RETURNS trigger AS $$
        BEGIN
            RAISE EXCEPTION 'Table % en ajout seul : % interdit.', TG_TABLE_NAME, TG_OP;
        END;
        $$ LANGUAGE plpgsql;
    """)
    for tbl in ("stock_move", "valuation_layer"):
        op.execute(f"CREATE TRIGGER trg_{tbl}_ro BEFORE UPDATE OR DELETE ON {tbl} FOR EACH ROW EXECUTE FUNCTION stock_append_only();")


def downgrade() -> None:
    for tbl in ("valuation_layer", "stock_move"):
        op.execute(f"DROP TRIGGER IF EXISTS trg_{tbl}_ro ON {tbl}")
    op.execute("DROP FUNCTION IF EXISTS stock_append_only()")
    for tbl in (
        'landed_cost_line', 'landed_cost', 'valuation_layer', 'goods_receipt_line', 'goods_receipt',
        'purchase_order_line', 'purchase_order', 'purchase_request_line', 'purchase_request', 'reorder_rule',
        'consignment_line', 'consignment', 'stock_adjustment_line', 'stock_adjustment', 'inventory_line', 'inventory',
        'transfer_line', 'transfer', 'stock_return_line', 'stock_return', 'hand_over_line', 'hand_over',
        'label_print', 'stock_in_hand', 'stock_move', 'stock_quant', 'stock_serial', 'stock_lot',
        'supplier_score', 'supplier', 'location', 'warehouse',
    ):
        op.drop_table(tbl)
