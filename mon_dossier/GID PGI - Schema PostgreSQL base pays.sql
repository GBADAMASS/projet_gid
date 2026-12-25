-- GID PGI · Schéma PostgreSQL · base PAYS (à appliquer à chaque base : togo, niger, mali)
-- Généré à partir de la modélisation v1.0. Montants en plus petite unité (bigint), identifiants UUID.
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE SCHEMA IF NOT EXISTS gid;
SET search_path = gid, public;
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

-- ======== SEC · Utilisateurs, rôles, sécurité et audit ========
CREATE TABLE gid.agency (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  nom text NOT NULL,
  ville text,
  type text NOT NULL DEFAULT 'agence' CHECK (type IN ('agence', 'siege', 'depot')),
  gps geometry(Point,4326),
  actif boolean NOT NULL DEFAULT true,
  company_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.app_user (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  login text NOT NULL UNIQUE,
  nom text NOT NULL,
  prenom text,
  telephone text,
  email text,
  mot_de_passe_hash text NOT NULL,
  agency_id uuid,
  statut text NOT NULL DEFAULT 'actif' CHECK (statut IN ('actif', 'suspendu', 'archive')),
  double_auth boolean NOT NULL DEFAULT false,
  secret_2fa bytea,
  dernier_acces timestamptz,
  employee_id uuid UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.role (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  libelle text NOT NULL,
  sensible boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.permission (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ecran text NOT NULL,
  action text NOT NULL CHECK (action IN ('voir', 'creer', 'modifier', 'valider', 'exporter', 'supprimer')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (ecran,action)
);
CREATE TABLE gid.role_permission (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role_id uuid NOT NULL,
  permission_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (role_id,permission_id)
);
CREATE TABLE gid.user_role (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id,role_id)
);
CREATE TABLE gid.user_scope (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  agency_id uuid,
  zone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id,agency_id)
);
CREATE TABLE gid.device (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  empreinte text NOT NULL UNIQUE,
  modele text,
  statut text NOT NULL DEFAULT 'actif' CHECK (statut IN ('actif', 'verrouille', 'efface')),
  derniere_synchro timestamptz,
  enregistre_le timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.login_attempt (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  login text,
  succes boolean NOT NULL DEFAULT false,
  ip text,
  device_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  horodatage timestamptz NOT NULL DEFAULT now(),
  user_id uuid,
  device_id uuid,
  action text NOT NULL,
  objet_type text NOT NULL,
  objet_id uuid,
  avant jsonb,
  apres jsonb,
  motif text,
  hash_prec text,
  hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.recycle_bin (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  objet_type text NOT NULL,
  objet_id uuid NOT NULL,
  donnees jsonb NOT NULL,
  supprime_par uuid NOT NULL,
  supprime_le timestamptz NOT NULL DEFAULT now(),
  restaure_le timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.backup_run (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  debut timestamptz NOT NULL,
  fin timestamptz,
  taille_octets bigint,
  statut text NOT NULL CHECK (statut IN ('ok', 'echec')),
  test_restauration text NOT NULL DEFAULT 'non_teste' CHECK (test_restauration IN ('non_teste', 'ok', 'echec')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.config_snapshot (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version integer NOT NULL UNIQUE,
  contenu jsonb NOT NULL,
  signature text NOT NULL,
  recu_le timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.idempotency_key (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cle text NOT NULL UNIQUE,
  route text NOT NULL,
  reponse jsonb,
  expire_le timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ======== API · Intégrations, notifications et exploitation ========
CREATE TABLE gid.api_client (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nom text NOT NULL,
  jeton_hash text NOT NULL UNIQUE,
  portee jsonb NOT NULL,
  actif boolean NOT NULL DEFAULT true,
  expire_le timestamptz,
  dernier_usage timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.webhook_subscription (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL,
  evenement text NOT NULL,
  url text NOT NULL,
  secret text NOT NULL,
  actif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.webhook_delivery (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id uuid NOT NULL,
  evenement text NOT NULL,
  payload jsonb NOT NULL,
  tentative integer NOT NULL DEFAULT 1,
  statut text NOT NULL DEFAULT 'en_attente' CHECK (statut IN ('en_attente', 'livre', 'echec')),
  reponse_code integer,
  prochaine_tentative timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.notification_template (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  canal text NOT NULL CHECK (canal IN ('sms', 'whatsapp', 'email', 'app')),
  langue text NOT NULL DEFAULT 'fr',
  corps text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.notification_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  canal text NOT NULL CHECK (canal IN ('sms', 'whatsapp', 'email', 'app')),
  destinataire text NOT NULL,
  template_id uuid,
  variables jsonb,
  statut text NOT NULL DEFAULT 'en_attente' CHECK (statut IN ('en_attente', 'envoye', 'echec')),
  tentative integer NOT NULL DEFAULT 0,
  envoye_le timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.service_health (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service text NOT NULL,
  etat text NOT NULL CHECK (etat IN ('ok', 'degrade', 'panne')),
  latence_ms integer,
  derniere_erreur text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ======== CAT · Catalogue multi-types ========
CREATE TABLE gid.article_family (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  libelle text NOT NULL,
  article_type_code text NOT NULL,
  methode_valo text NOT NULL DEFAULT 'cmp' CHECK (methode_valo IN ('cmp', 'fifo', 'standard')),
  sortie text NOT NULL DEFAULT 'libre' CHECK (sortie IN ('fifo', 'fefo', 'libre')),
  parent_id uuid,
  stock_account_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.uom (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  libelle text NOT NULL,
  categorie text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.article (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  libelle text NOT NULL,
  article_type_code text NOT NULL,
  family_id uuid,
  statut text NOT NULL DEFAULT 'disponible' CHECK (statut IN ('disponible', 'reserve', 'en_cours_paiement', 'solde', 'remis', 'retire')),
  prix_vente bigint NOT NULL,
  devise text NOT NULL DEFAULT 'XOF',
  uom_stock_id uuid,
  uom_achat_id uuid,
  uom_vente_id uuid,
  suivi text NOT NULL DEFAULT 'aucun' CHECK (suivi IN ('aucun', 'lot', 'serie')),
  unique_exemplaire boolean NOT NULL DEFAULT false,
  champs jsonb,
  site_id uuid,
  parcel_id uuid UNIQUE,
  parc_id uuid,
  seuil_min numeric(18,4),
  seuil_max numeric(18,4),
  actif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.uom_conversion (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  de_id uuid NOT NULL,
  vers_id uuid NOT NULL,
  facteur numeric(18,4) NOT NULL,
  article_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (de_id,vers_id,article_id)
);
CREATE TABLE gid.article_variant (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL,
  code text NOT NULL UNIQUE,
  attributs jsonb NOT NULL,
  prix_delta bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.bom (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL,
  version integer NOT NULL DEFAULT 1,
  actif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.bom_line (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bom_id uuid NOT NULL,
  composant_id uuid NOT NULL,
  quantite numeric(18,4) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.site (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  nom text NOT NULL,
  type text NOT NULL DEFAULT 'lotissement' CHECK (type IN ('lotissement', 'zone')),
  ville text,
  polygone geometry(Polygon,4326),
  responsable_id uuid,
  agency_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.parcel (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL,
  numero text NOT NULL,
  surface_m2 numeric(18,4),
  polygone geometry(Polygon,4326),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (site_id,numero)
);
CREATE TABLE gid.parc (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  nom text NOT NULL,
  agency_id uuid NOT NULL,
  responsable_id uuid,
  gps geometry(Point,4326),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.article_document (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL,
  type_piece text NOT NULL,
  fichier text NOT NULL,
  retenue_jusqu_au_solde boolean NOT NULL DEFAULT false,
  hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.price_list (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nom text NOT NULL,
  devise text NOT NULL DEFAULT 'XOF',
  valide_du date NOT NULL,
  valide_au date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.price_list_item (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  price_list_id uuid NOT NULL,
  article_id uuid NOT NULL,
  prix bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (price_list_id,article_id)
);

-- ======== STK · Stock, magasins et stock avancé ========
CREATE TABLE gid.warehouse (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL,
  code text NOT NULL UNIQUE,
  nom text NOT NULL,
  type text NOT NULL DEFAULT 'magasin' CHECK (type IN ('magasin', 'site', 'parc', 'vehicule_commercial')),
  responsable_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.location (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  warehouse_id uuid NOT NULL,
  parent_id uuid,
  code text NOT NULL,
  type text NOT NULL CHECK (type IN ('entrepot', 'zone', 'allee', 'rack', 'niveau', 'case', 'reception', 'quarantaine', 'expedition', 'rebut', 'perte')),
  capacite numeric(18,4),
  code_qr text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (warehouse_id,code)
);
CREATE TABLE gid.stock_lot (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL,
  numero text NOT NULL,
  date_peremption date,
  fournisseur_id uuid,
  recu_le date,
  statut text NOT NULL DEFAULT 'libre' CHECK (statut IN ('libre', 'quarantaine', 'bloque')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (article_id,numero)
);
CREATE TABLE gid.stock_serial (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL,
  lot_id uuid,
  numero text NOT NULL,
  imei text,
  chassis text,
  statut text NOT NULL DEFAULT 'en_stock' CHECK (statut IN ('en_stock', 'reserve', 'vendu', 'en_main', 'rendu', 'perdu')),
  location_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (article_id,numero)
);
CREATE TABLE gid.stock_quant (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL,
  lot_id uuid,
  location_id uuid NOT NULL,
  qte_physique numeric(18,4) NOT NULL DEFAULT 0,
  qte_reservee numeric(18,4) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (qte_physique>=0),
  CHECK (qte_reservee>=0),
  CHECK (qte_reservee<=qte_physique)
);
CREATE TABLE gid.stock_move (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('reception', 'sortie', 'remise_commercial', 'retour_commercial', 'transfert_sortie', 'transfert_entree', 'ajustement', 'rebut', 'perte', 'retour_fournisseur', 'retour_client', 'inventaire', 'consignation')),
  article_id uuid NOT NULL,
  lot_id uuid,
  serial_id uuid,
  de_location_id uuid,
  vers_location_id uuid,
  quantite numeric(18,4) NOT NULL,
  cout_unitaire bigint,
  motif text,
  piece_type text,
  piece_id uuid,
  user_id uuid NOT NULL,
  horodatage timestamptz NOT NULL DEFAULT now(),
  commercial_id uuid,
  client_op_id uuid UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (quantite<>0)
);
CREATE TABLE gid.stock_in_hand (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  commercial_id uuid NOT NULL,
  article_id uuid NOT NULL,
  lot_id uuid,
  serial_id uuid,
  quantite numeric(18,4) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (quantite>=0)
);
CREATE TABLE gid.label_print (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('emplacement', 'lot', 'article')),
  cible_id uuid NOT NULL,
  code text NOT NULL,
  imprime_par uuid,
  imprime_le timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.hand_over (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  commercial_id uuid NOT NULL,
  magasinier_id uuid NOT NULL,
  warehouse_id uuid NOT NULL,
  statut text NOT NULL DEFAULT 'demandee' CHECK (statut IN ('demandee', 'validee', 'confirmee', 'annulee')),
  signature text,
  confirmee_le timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.hand_over_line (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hand_over_id uuid NOT NULL,
  article_id uuid NOT NULL,
  lot_id uuid,
  serial_id uuid,
  quantite numeric(18,4) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (quantite>0)
);
CREATE TABLE gid.stock_return (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('commercial', 'client', 'fournisseur')),
  sale_id uuid,
  supplier_id uuid,
  motif text NOT NULL,
  etat text CHECK (etat IN ('bon', 'endommage', 'perdu')),
  statut text NOT NULL DEFAULT 'brouillon' CHECK (statut IN ('brouillon', 'valide', 'clos')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.stock_return_line (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  return_id uuid NOT NULL,
  article_id uuid NOT NULL,
  lot_id uuid,
  quantite numeric(18,4) NOT NULL,
  destination_location_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.transfer (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero text NOT NULL UNIQUE,
  type text NOT NULL CHECK (type IN ('inter_agence', 'inter_pays')),
  de_warehouse_id uuid NOT NULL,
  vers_warehouse_id uuid,
  vers_pays text,
  vers_agence_code text,
  statut text NOT NULL DEFAULT 'demande' CHECK (statut IN ('demande', 'valide', 'en_transit', 'recu', 'ecart', 'annule')),
  valide_agence_par uuid,
  valide_direction_par uuid,
  expedie_le timestamptz,
  recu_le timestamptz,
  valeur_fcfa bigint,
  taux numeric(18,4),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.transfer_line (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transfer_id uuid NOT NULL,
  article_id uuid NOT NULL,
  lot_id uuid,
  serial_id uuid,
  quantite_envoyee numeric(18,4) NOT NULL,
  quantite_recue numeric(18,4),
  ecart_motif text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  warehouse_id uuid NOT NULL,
  type text NOT NULL CHECK (type IN ('tournant', 'complet')),
  statut text NOT NULL DEFAULT 'ouvert' CHECK (statut IN ('ouvert', 'comptage', 'ecarts', 'valide', 'clos')),
  compteur_id uuid,
  valideur_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.inventory_line (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inventory_id uuid NOT NULL,
  article_id uuid NOT NULL,
  lot_id uuid,
  location_id uuid,
  qte_theorique numeric(18,4),
  qte_comptee numeric(18,4),
  ecart numeric(18,4),
  motif text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.stock_adjustment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero text NOT NULL UNIQUE,
  warehouse_id uuid NOT NULL,
  inventory_id uuid,
  type text NOT NULL CHECK (type IN ('casse', 'perte', 'vol', 'rebut', 'ecart', 'autre')),
  motif text NOT NULL,
  piece text,
  montant bigint,
  seuil_depasse boolean NOT NULL DEFAULT false,
  statut text NOT NULL DEFAULT 'propose' CHECK (statut IN ('propose', 'valide', 'refuse')),
  propose_par uuid NOT NULL,
  valide_par uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.stock_adjustment_line (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  adjustment_id uuid NOT NULL,
  article_id uuid NOT NULL,
  lot_id uuid,
  location_id uuid,
  quantite numeric(18,4) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.consignment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('chez_tiers', 'depot_recu')),
  partenaire text NOT NULL,
  warehouse_id uuid,
  statut text NOT NULL DEFAULT 'ouvert' CHECK (statut IN ('ouvert', 'rapproche', 'clos')),
  dernier_rapprochement date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.consignment_line (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  consignment_id uuid NOT NULL,
  article_id uuid NOT NULL,
  quantite numeric(18,4) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.supplier (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  nom text NOT NULL,
  telephone text,
  email text,
  adresse text,
  delai_moyen_jours integer,
  actif boolean NOT NULL DEFAULT true,
  partner_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.supplier_score (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id uuid NOT NULL,
  periode date NOT NULL,
  delai_respecte_pct numeric(18,4),
  conformite_pct numeric(18,4),
  ecart_prix_pct numeric(18,4),
  note numeric(18,4),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (supplier_id,periode)
);
CREATE TABLE gid.reorder_rule (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL,
  warehouse_id uuid NOT NULL,
  minimum numeric(18,4) NOT NULL,
  maximum numeric(18,4) NOT NULL,
  delai_jours integer,
  fournisseur_id uuid,
  actif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.purchase_request (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero text NOT NULL UNIQUE,
  demandeur_id uuid NOT NULL,
  warehouse_id uuid,
  statut text NOT NULL DEFAULT 'brouillon' CHECK (statut IN ('brouillon', 'soumise', 'approuvee', 'rejetee', 'commandee')),
  approuvee_par uuid,
  motif_rejet text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.purchase_request_line (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL,
  article_id uuid NOT NULL,
  quantite numeric(18,4) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.purchase_order (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero text NOT NULL UNIQUE,
  supplier_id uuid NOT NULL,
  request_id uuid,
  warehouse_id uuid,
  statut text NOT NULL DEFAULT 'brouillon' CHECK (statut IN ('brouillon', 'envoye', 'partiel', 'recu', 'clos', 'annule')),
  devise text NOT NULL DEFAULT 'XOF',
  total_ht bigint,
  date_prevue date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.purchase_order_line (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL,
  article_id uuid NOT NULL,
  quantite numeric(18,4) NOT NULL,
  prix_unitaire bigint NOT NULL,
  quantite_recue numeric(18,4) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.goods_receipt (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero text NOT NULL UNIQUE,
  order_id uuid,
  warehouse_id uuid NOT NULL,
  receptionnaire_id uuid NOT NULL,
  bon_livraison text,
  statut text NOT NULL DEFAULT 'brouillon' CHECK (statut IN ('brouillon', 'controle', 'rangee', 'refusee')),
  recu_le timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.goods_receipt_line (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_id uuid NOT NULL,
  order_line_id uuid,
  article_id uuid NOT NULL,
  lot_id uuid,
  quantite numeric(18,4) NOT NULL,
  qc_decision text NOT NULL DEFAULT 'a_controler' CHECK (qc_decision IN ('accepte', 'refuse', 'a_controler')),
  qc_motif text,
  qc_photo text,
  location_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.valuation_layer (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL,
  lot_id uuid,
  move_id uuid NOT NULL,
  quantite numeric(18,4) NOT NULL,
  cout_unitaire bigint NOT NULL,
  quantite_restante numeric(18,4),
  methode text NOT NULL CHECK (methode IN ('cmp', 'fifo', 'standard')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.landed_cost (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_id uuid NOT NULL,
  type text NOT NULL CHECK (type IN ('transport', 'douane', 'assurance', 'autre')),
  montant bigint NOT NULL,
  repartition text NOT NULL DEFAULT 'valeur' CHECK (repartition IN ('valeur', 'quantite', 'poids')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.landed_cost_line (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  landed_cost_id uuid NOT NULL,
  receipt_line_id uuid NOT NULL,
  montant_alloue bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ======== CLI · Recensement et carnet client ========
CREATE TABLE gid.territory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  nom text NOT NULL,
  parent_id uuid,
  type text CHECK (type IN ('pays', 'region', 'ville', 'quartier', 'zone')),
  agency_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.client (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  nom text NOT NULL,
  prenom text,
  telephone text NOT NULL,
  telephone_norm text NOT NULL,
  piece_type text,
  piece_numero text,
  piece_numero_norm text,
  naissance date,
  adresse text,
  territory_id uuid,
  gps geometry(Point,4326),
  photo text,
  statut text NOT NULL DEFAULT 'local' CHECK (statut IN ('local', 'synchronise', 'a_valider', 'actif', 'rejete', 'doublon', 'archive')),
  commercial_id uuid NOT NULL,
  agency_id uuid NOT NULL,
  doublon_de_id uuid,
  cree_hors_ligne boolean NOT NULL DEFAULT false,
  client_op_id uuid UNIQUE,
  valide_le timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.client_consent (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL,
  type text NOT NULL CHECK (type IN ('biometrie', 'donnees', 'geoloc')),
  texte_version text NOT NULL,
  consenti boolean NOT NULL DEFAULT false,
  consenti_le timestamptz NOT NULL,
  signature text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.client_biometric (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL UNIQUE,
  modele_chiffre bytea NOT NULL,
  algo text,
  version integer NOT NULL DEFAULT 1,
  consent_id uuid NOT NULL,
  cree_le timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.client_card (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL UNIQUE,
  code text NOT NULL UNIQUE,
  qr text NOT NULL UNIQUE,
  emise_le date,
  statut text NOT NULL DEFAULT 'active' CHECK (statut IN ('active', 'suspendue', 'perdue')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.client_need (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL,
  categorie text,
  article_type_code text,
  budget_estime bigint,
  situation text,
  commentaire text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.census_validation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL,
  valideur_id uuid NOT NULL,
  decision text NOT NULL CHECK (decision IN ('valide', 'rejete')),
  motif text,
  decide_le timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.census_target (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  commercial_id uuid NOT NULL,
  jour date NOT NULL,
  objectif integer NOT NULL,
  realise integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (commercial_id,jour)
);
CREATE TABLE gid.counter_visit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL,
  superviseur_id uuid NOT NULL,
  tire_le timestamptz NOT NULL DEFAULT now(),
  conforme boolean NOT NULL DEFAULT false,
  ecarts jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.duplicate_alert (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL,
  client_existant_id uuid NOT NULL,
  critere text NOT NULL CHECK (critere IN ('telephone', 'piece', 'empreinte', 'gps')),
  score numeric(18,4),
  statut text NOT NULL DEFAULT 'ouverte' CHECK (statut IN ('ouverte', 'confirmee', 'ecartee')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.regularity_score (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL UNIQUE,
  couleur text NOT NULL CHECK (couleur IN ('vert', 'bleu', 'rouge')),
  retards_30j integer NOT NULL DEFAULT 0,
  calcule_le timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.client_import_batch (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fichier text NOT NULL,
  lignes integer,
  erreurs jsonb,
  statut text NOT NULL DEFAULT 'en_cours' CHECK (statut IN ('en_cours', 'termine', 'echec')),
  importe_par uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.client_ledger_entry (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL,
  sale_id uuid,
  installment_id uuid,
  payment_id uuid,
  type text NOT NULL CHECK (type IN ('vente', 'echeance', 'versement', 'penalite', 'remise', 'correction')),
  montant bigint NOT NULL,
  solde_produit_apres bigint,
  date timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ======== VTE · Vente et échelonnement ========
CREATE TABLE gid.sale (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero text NOT NULL UNIQUE,
  client_id uuid NOT NULL,
  commercial_id uuid NOT NULL,
  agency_id uuid NOT NULL,
  statut text NOT NULL DEFAULT 'brouillon' CHECK (statut IN ('brouillon', 'reserve', 'contrat_signe', 'apport_valide', 'en_cours', 'solde', 'remis', 'resilie', 'annule')),
  prix_total bigint NOT NULL,
  remise bigint NOT NULL DEFAULT 0,
  total_net bigint NOT NULL,
  apport bigint,
  devise text NOT NULL DEFAULT 'XOF',
  client_op_id uuid UNIQUE,
  vendue_le timestamptz,
  solde_le timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.sale_line (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id uuid NOT NULL,
  article_id uuid NOT NULL,
  lot_id uuid,
  serial_id uuid,
  quantite numeric(18,4) NOT NULL DEFAULT 1,
  prix_unitaire bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.installment_plan_applied (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id uuid NOT NULL UNIQUE,
  plan_central_id uuid,
  nom text NOT NULL,
  apport_min_pct numeric(18,4),
  duree_mois integer NOT NULL,
  frequence text NOT NULL,
  frais_pct numeric(18,4),
  penalite_pct numeric(18,4),
  copie jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.installment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id uuid NOT NULL,
  rang integer NOT NULL,
  date_echeance date NOT NULL,
  montant bigint NOT NULL,
  paye bigint NOT NULL DEFAULT 0,
  statut text NOT NULL DEFAULT 'a_venir' CHECK (statut IN ('a_venir', 'due', 'partiel', 'solde', 'en_retard', 'annule')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (sale_id,rang),
  CHECK (paye>=0)
);
CREATE TABLE gid.reservation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL,
  sale_id uuid,
  commercial_id uuid NOT NULL,
  acompte bigint,
  date_limite timestamptz NOT NULL,
  statut text NOT NULL DEFAULT 'actif' CHECK (statut IN ('actif', 'converti', 'expire', 'annule')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.contract (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id uuid NOT NULL,
  version integer NOT NULL DEFAULT 1,
  document text NOT NULL,
  hash text NOT NULL,
  signature_type text NOT NULL CHECK (signature_type IN ('signature', 'empreinte')),
  signature_data text,
  signe_le timestamptz NOT NULL,
  ancrage_id uuid,
  statut text NOT NULL DEFAULT 'actif' CHECK (statut IN ('actif', 'remplace', 'resilie')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (sale_id,version)
);
CREATE TABLE gid.discount_approval (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id uuid NOT NULL,
  demandeur_id uuid NOT NULL,
  montant_remise bigint NOT NULL,
  valideur_id uuid,
  decision text NOT NULL DEFAULT 'en_attente' CHECK (decision IN ('en_attente', 'accepte', 'refuse')),
  motif text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.reschedule (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id uuid NOT NULL,
  contract_id uuid,
  motif text NOT NULL,
  propose_par uuid NOT NULL,
  valide_par uuid,
  statut text NOT NULL DEFAULT 'propose' CHECK (statut IN ('propose', 'valide', 'refuse')),
  nouveau_plan jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.handover (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id uuid NOT NULL UNIQUE,
  magasinier_id uuid NOT NULL,
  commercial_id uuid,
  pv_document text,
  signe_client boolean NOT NULL DEFAULT false,
  signe_commercial boolean NOT NULL DEFAULT false,
  remis_le timestamptz,
  pieces_remises jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.termination (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id uuid NOT NULL UNIQUE,
  motif text NOT NULL,
  regle jsonb,
  montant_retenu bigint,
  montant_rembourse bigint,
  decide_par uuid NOT NULL,
  decide_le timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ======== ENC · Encaissement et preuve de paiement ========
CREATE TABLE gid.payment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero text NOT NULL UNIQUE,
  client_id uuid NOT NULL,
  sale_id uuid NOT NULL,
  commercial_id uuid,
  mode text NOT NULL CHECK (mode IN ('especes', 'mobile_money', 'qr', 'virement')),
  montant bigint NOT NULL,
  devise text NOT NULL DEFAULT 'XOF',
  statut text NOT NULL DEFAULT 'declare' CHECK (statut IN ('declare', 'valide', 'rejete')),
  motif_rejet text,
  recu_numero text,
  horodatage_appareil timestamptz NOT NULL,
  horodatage_serveur timestamptz NOT NULL DEFAULT now(),
  gps geometry(Point,4326),
  device_id uuid,
  client_op_id uuid UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (montant>0)
);
CREATE TABLE gid.payment_allocation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL,
  installment_id uuid NOT NULL,
  montant bigint NOT NULL,
  type text NOT NULL DEFAULT 'principal' CHECK (type IN ('principal', 'penalite')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.payment_proof (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL UNIQUE,
  type text NOT NULL CHECK (type IN ('empreinte', 'signature')),
  donnees bytea NOT NULL,
  hash text NOT NULL,
  capture_le timestamptz NOT NULL DEFAULT now(),
  appareil text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.receipt (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL,
  type text NOT NULL CHECK (type IN ('physique', 'electronique')),
  numero text NOT NULL,
  book_id uuid,
  qr text,
  canal_envoi text,
  envoye_le timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.commercial_qr (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  commercial_id uuid NOT NULL UNIQUE,
  code text NOT NULL UNIQUE,
  actif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.mobile_money_txn (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid,
  operateur text NOT NULL,
  reference text NOT NULL,
  montant bigint,
  statut text NOT NULL DEFAULT 'initie' CHECK (statut IN ('initie', 'en_attente', 'reussi', 'echec', 'non_rapproche')),
  payload jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (operateur,reference)
);
CREATE TABLE gid.reconciliation_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  txn_id uuid NOT NULL,
  payment_id uuid,
  methode text NOT NULL CHECK (methode IN ('auto', 'manuelle')),
  par uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ======== REG · Régie, versements et clôture de caisse ========
CREATE TABLE gid.receipt_book (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero text NOT NULL UNIQUE,
  plage_debut integer NOT NULL,
  plage_fin integer NOT NULL,
  qr text NOT NULL UNIQUE,
  commercial_id uuid,
  statut text NOT NULL DEFAULT 'en_stock' CHECK (statut IN ('en_stock', 'remis', 'utilise', 'rendu', 'perdu')),
  remis_par uuid,
  remis_le timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (plage_debut<=plage_fin)
);
CREATE TABLE gid.receipt_book_event (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id uuid NOT NULL,
  type text NOT NULL,
  user_id uuid,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.commercial_wallet (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  commercial_id uuid NOT NULL UNIQUE,
  argent_detenu bigint NOT NULL DEFAULT 0,
  devise text NOT NULL DEFAULT 'XOF',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.wallet_entry (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_id uuid NOT NULL,
  type text NOT NULL CHECK (type IN ('encaissement', 'versement', 'ecart', 'correction')),
  payment_id uuid,
  montant bigint NOT NULL,
  solde_apres bigint,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.cash_declaration (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero text NOT NULL UNIQUE,
  commercial_id uuid NOT NULL,
  jour date NOT NULL,
  montant_declare bigint NOT NULL,
  statut text NOT NULL DEFAULT 'declaree' CHECK (statut IN ('declaree', 'verifiee', 'recue', 'validee', 'rejetee')),
  motif_rejet text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.cash_declaration_line (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  declaration_id uuid NOT NULL,
  payment_id uuid NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.cash_step (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  declaration_id uuid NOT NULL,
  etape text NOT NULL CHECK (etape IN ('verification', 'reception', 'validation')),
  user_id uuid NOT NULL,
  decision text NOT NULL CHECK (decision IN ('ok', 'rejet')),
  montant_constate bigint,
  note text,
  date timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (declaration_id,etape)
);
CREATE TABLE gid.cash_reconciliation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL,
  jour date NOT NULL,
  declare bigint NOT NULL,
  remis bigint NOT NULL,
  valide bigint NOT NULL,
  ecart bigint NOT NULL,
  statut text NOT NULL DEFAULT 'ouvert' CHECK (statut IN ('ouvert', 'clos')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (agency_id,jour)
);
CREATE TABLE gid.daily_cash_close (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL,
  jour date NOT NULL,
  superviseur_id uuid NOT NULL,
  signature text,
  ecart bigint,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (agency_id,jour)
);

-- ======== SUP · Supervision, géosuivi et pilotage ========
CREATE TABLE gid.work_day (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  commercial_id uuid NOT NULL,
  jour date NOT NULL,
  debut timestamptz,
  fin timestamptz,
  gps_debut geometry(Point,4326),
  gps_fin geometry(Point,4326),
  statut text NOT NULL DEFAULT 'ouverte' CHECK (statut IN ('ouverte', 'cloturee')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (commercial_id,jour)
);
CREATE TABLE gid.location_ping (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  work_day_id uuid NOT NULL,
  point geometry(Point,4326) NOT NULL,
  precision_m numeric(18,4),
  horodatage timestamptz NOT NULL,
  batterie integer,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.visit_plan (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  commercial_id uuid NOT NULL,
  jour date NOT NULL,
  client_id uuid NOT NULL,
  ordre integer,
  motif_planifie text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.visit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid,
  client_id uuid NOT NULL,
  work_day_id uuid,
  arrivee timestamptz,
  depart timestamptz,
  realisee boolean NOT NULL DEFAULT false,
  motif_non_realise text,
  gps geometry(Point,4326),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.geo_charter_signature (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  commercial_id uuid NOT NULL,
  version text NOT NULL,
  signe_le timestamptz NOT NULL,
  signature text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.day_close (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  work_day_id uuid NOT NULL UNIQUE,
  commercial_id uuid NOT NULL,
  argent_declare bigint,
  argent_remis bigint,
  stock_en_main jsonb,
  ecarts jsonb,
  statut text NOT NULL DEFAULT 'en_cours' CHECK (statut IN ('en_cours', 'cloturee', 'constat')),
  superviseur_id uuid,
  signe_commercial text,
  signe_superviseur text,
  cloturee_le timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.alert (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('inactivite', 'hors_zone', 'ecart_caisse', 'synchro_attente', 'autre')),
  commercial_id uuid,
  severite text NOT NULL DEFAULT 'moyenne' CHECK (severite IN ('info', 'moyenne', 'haute')),
  statut text NOT NULL DEFAULT 'ouverte' CHECK (statut IN ('ouverte', 'vue', 'traitee')),
  details jsonb,
  traite_par uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.objective (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  commercial_id uuid NOT NULL,
  periode_debut date NOT NULL,
  periode_fin date NOT NULL,
  indicateur text NOT NULL,
  cible numeric(18,4) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.ranking_snapshot (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  periode date NOT NULL,
  commercial_id uuid NOT NULL,
  indicateur text NOT NULL,
  valeur numeric(18,4) NOT NULL,
  rang integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.kpi_snapshot (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jour date NOT NULL,
  agency_id uuid,
  indicateur text NOT NULL,
  valeur numeric(18,4) NOT NULL,
  pousse_au_centre boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ======== ESP · Espace client ========
CREATE TABLE gid.client_account (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL UNIQUE,
  telephone text NOT NULL,
  mot_de_passe_hash text,
  statut text NOT NULL DEFAULT 'en_attente' CHECK (statut IN ('en_attente', 'actif', 'bloque')),
  verifie_le timestamptz,
  dernier_acces timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.otp_challenge (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  telephone text NOT NULL,
  code_hash text NOT NULL,
  expire_le timestamptz NOT NULL,
  tentatives integer NOT NULL DEFAULT 0,
  utilise boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.notification_preference (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL UNIQUE,
  canal_prefere text,
  sms boolean NOT NULL DEFAULT true,
  whatsapp boolean NOT NULL DEFAULT true,
  email boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.interest (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL,
  article_id uuid NOT NULL,
  message text,
  statut text NOT NULL DEFAULT 'nouveau' CHECK (statut IN ('nouveau', 'traite')),
  commercial_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.monthly_statement (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL,
  mois date NOT NULL,
  fichier text NOT NULL,
  genere_le timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_id,mois)
);

-- ======== REC · Relances et recouvrement ========
CREATE TABLE gid.reminder_rule (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nom text NOT NULL,
  decalage_jours integer NOT NULL,
  canal text NOT NULL CHECK (canal IN ('sms', 'whatsapp', 'email')),
  template_id uuid,
  actif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.reminder_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  installment_id uuid NOT NULL,
  rule_id uuid NOT NULL,
  envoye_le timestamptz NOT NULL DEFAULT now(),
  canal text,
  statut text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (installment_id,rule_id)
);
CREATE TABLE gid.overdue_case (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  installment_id uuid NOT NULL UNIQUE,
  sale_id uuid NOT NULL,
  client_id uuid NOT NULL,
  jours_retard integer NOT NULL,
  statut text NOT NULL DEFAULT 'ouvert' CHECK (statut IN ('ouvert', 'promesse', 'reechelonne', 'solde', 'contentieux')),
  agent_id uuid,
  ouvert_le timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.payment_promise (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL,
  date_promise date NOT NULL,
  montant bigint,
  statut text NOT NULL DEFAULT 'en_attente' CHECK (statut IN ('en_attente', 'tenue', 'non_tenue')),
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.penalty (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  installment_id uuid NOT NULL,
  periode date NOT NULL,
  regle jsonb,
  montant bigint NOT NULL,
  appliquee_le date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (installment_id,periode)
);
CREATE TABLE gid.claim (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL,
  sale_id uuid,
  objet text NOT NULL,
  statut text NOT NULL DEFAULT 'ouverte' CHECK (statut IN ('ouverte', 'en_cours', 'repondue', 'close')),
  canal text,
  ouverte_le timestamptz NOT NULL DEFAULT now(),
  delai_reponse date,
  responsable_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.claim_event (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_id uuid NOT NULL,
  auteur_id uuid,
  type text NOT NULL,
  texte text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ======== PAR · Parrainage ========
CREATE TABLE gid.referral_code (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  parrain_type text NOT NULL CHECK (parrain_type IN ('client', 'employe', 'commercial')),
  client_id uuid,
  employee_id uuid,
  statut text NOT NULL DEFAULT 'actif' CHECK (statut IN ('actif', 'suspendu', 'revoque', 'expire')),
  expire_le date,
  utilisations_max integer,
  nb_utilisations integer NOT NULL DEFAULT 0,
  motif_statut text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(client_id,employee_id)=1)
);
CREATE TABLE gid.referral (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code_id uuid NOT NULL,
  filleul_id uuid NOT NULL UNIQUE,
  statut text NOT NULL DEFAULT 'declare' CHECK (statut IN ('declare', 'en_verification', 'valide', 'rejete', 'annule', 'recompense')),
  rule_central_id uuid,
  rule_snapshot jsonb NOT NULL,
  declare_par_id uuid,
  declare_le timestamptz NOT NULL DEFAULT now(),
  valide_par_id uuid,
  valide_le timestamptz,
  motif_rejet text,
  suspect boolean NOT NULL DEFAULT false,
  motif_suspect text,
  sale_id uuid,
  client_op_id uuid UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.referral_reward (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_id uuid NOT NULL,
  beneficiaire_type text NOT NULL CHECK (beneficiaire_type IN ('client', 'employe', 'commercial')),
  client_id uuid,
  employee_id uuid,
  nature text NOT NULL CHECK (nature IN ('remise_solde', 'remise_prix', 'avoir', 'commission', 'prime_paie')),
  montant bigint NOT NULL,
  statut text NOT NULL DEFAULT 'calculee' CHECK (statut IN ('calculee', 'validee', 'appliquee', 'annulee', 'expiree')),
  sale_id uuid,
  commission_entry_id uuid,
  payslip_line_id uuid,
  move_id uuid,
  seconde_validation_id uuid,
  valide_par_id uuid,
  applique_le timestamptz,
  expire_le date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (montant>0)
);
CREATE TABLE gid.referral_reward_application (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reward_id uuid NOT NULL,
  installment_id uuid NOT NULL,
  ledger_entry_id uuid,
  montant bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (montant>0)
);
CREATE TABLE gid.referral_event (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_id uuid NOT NULL,
  type text NOT NULL CHECK (type IN ('declare', 'verifie', 'suspect', 'valide', 'rejete', 'declenche', 'recompense', 'applique', 'annule', 'code_suspendu', 'code_revoque')),
  acteur_id uuid,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ======== CPT · Comptabilité complète ========
CREATE TABLE gid.account (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  libelle text NOT NULL,
  type text NOT NULL CHECK (type IN ('actif', 'passif', 'charge', 'produit', 'capitaux', 'tiers', 'stock', 'banque', 'caisse')),
  parent_id uuid,
  lettrable boolean NOT NULL DEFAULT false,
  devise text,
  actif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.journal (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  nom text NOT NULL,
  type text NOT NULL CHECK (type IN ('vente', 'achat', 'caisse', 'banque', 'paie', 'stock', 'divers', 'od')),
  compte_defaut_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.tax (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  nom text NOT NULL,
  taux numeric(18,4) NOT NULL,
  type text NOT NULL CHECK (type IN ('tva', 'retenue', 'autre')),
  compte_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.fiscal_year (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  debut date NOT NULL,
  fin date NOT NULL,
  statut text NOT NULL DEFAULT 'ouvert' CHECK (statut IN ('ouvert', 'clos')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.period (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fiscal_year_id uuid NOT NULL,
  debut date NOT NULL,
  fin date NOT NULL,
  statut text NOT NULL DEFAULT 'ouverte' CHECK (statut IN ('ouverte', 'verrouillee')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.partner (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  nom text NOT NULL,
  type text NOT NULL CHECK (type IN ('client', 'fournisseur', 'salarie', 'autre')),
  client_id uuid,
  compte_client_id uuid,
  compte_fournisseur_id uuid,
  nif text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.move (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero text NOT NULL UNIQUE,
  journal_id uuid NOT NULL,
  period_id uuid NOT NULL,
  date date NOT NULL,
  libelle text,
  etat text NOT NULL DEFAULT 'brouillon' CHECK (etat IN ('brouillon', 'valide', 'extourne')),
  source_type text,
  evenement text,
  source_id uuid,
  extourne_de_id uuid,
  devise text NOT NULL DEFAULT 'XOF',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source_type,source_id,evenement)
);
CREATE TABLE gid.move_line (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  move_id uuid NOT NULL,
  account_id uuid NOT NULL,
  partner_id uuid,
  debit bigint NOT NULL DEFAULT 0,
  credit bigint NOT NULL DEFAULT 0,
  devise text,
  montant_devise bigint,
  taux numeric(18,4),
  analytic_id uuid,
  tax_id uuid,
  echeance date,
  lettrage_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (debit>=0),
  CHECK (credit>=0)
);
CREATE TABLE gid.posting_rule (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  evenement text NOT NULL,
  journal_id uuid NOT NULL,
  compte_debit_id uuid NOT NULL,
  compte_credit_id uuid NOT NULL,
  family_id uuid,
  actif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (evenement,family_id)
);
CREATE TABLE gid.invoice (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero text NOT NULL UNIQUE,
  type text NOT NULL CHECK (type IN ('client', 'fournisseur', 'avoir_client', 'avoir_fournisseur')),
  partner_id uuid NOT NULL,
  sale_id uuid,
  purchase_order_id uuid,
  goods_receipt_id uuid,
  date date NOT NULL,
  echeance date,
  statut text NOT NULL DEFAULT 'brouillon' CHECK (statut IN ('brouillon', 'valide', 'paye', 'annule')),
  total_ht bigint,
  total_taxe bigint,
  total_ttc bigint,
  move_id uuid,
  origine_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.invoice_line (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL,
  article_id uuid,
  libelle text,
  quantite numeric(18,4) NOT NULL,
  prix_unitaire bigint NOT NULL,
  tax_id uuid,
  total bigint,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.payment_batch (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero text NOT NULL UNIQUE,
  journal_id uuid,
  type text NOT NULL CHECK (type IN ('clients', 'fournisseurs', 'salaires')),
  date date NOT NULL,
  statut text NOT NULL DEFAULT 'brouillon' CHECK (statut IN ('brouillon', 'valide', 'paye')),
  total bigint,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.payment_batch_line (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL,
  partner_id uuid,
  invoice_id uuid,
  payslip_id uuid,
  montant bigint NOT NULL,
  arrondi bigint NOT NULL DEFAULT 0,
  mode text,
  reference text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.reconciliation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  partner_id uuid,
  account_id uuid,
  date date NOT NULL,
  type text NOT NULL CHECK (type IN ('lettrage', 'rapprochement')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.bank_account (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nom text NOT NULL,
  iban text,
  journal_id uuid NOT NULL,
  devise text NOT NULL DEFAULT 'XOF',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.bank_statement (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bank_account_id uuid NOT NULL,
  debut date NOT NULL,
  fin date NOT NULL,
  solde_debut bigint,
  solde_fin bigint,
  fichier text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.bank_line (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  statement_id uuid NOT NULL,
  date date NOT NULL,
  libelle text,
  montant bigint NOT NULL,
  reference text,
  move_line_id uuid,
  statut text NOT NULL DEFAULT 'a_rapprocher' CHECK (statut IN ('a_rapprocher', 'rapprochee')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.asset (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  libelle text NOT NULL,
  compte_immo_id uuid NOT NULL,
  compte_amort_id uuid NOT NULL,
  date_acquisition date NOT NULL,
  valeur bigint NOT NULL,
  duree_mois integer NOT NULL,
  methode text NOT NULL DEFAULT 'lineaire' CHECK (methode IN ('lineaire', 'degressif')),
  statut text NOT NULL DEFAULT 'en_service' CHECK (statut IN ('en_service', 'cede', 'amorti')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.depreciation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid NOT NULL,
  periode date NOT NULL,
  montant bigint NOT NULL,
  move_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (asset_id,periode)
);
CREATE TABLE gid.analytic_account (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  nom text NOT NULL,
  parent_id uuid,
  agency_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.budget (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nom text NOT NULL,
  fiscal_year_id uuid NOT NULL,
  statut text NOT NULL DEFAULT 'brouillon' CHECK (statut IN ('brouillon', 'valide')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.budget_line (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  budget_id uuid NOT NULL,
  account_id uuid NOT NULL,
  analytic_id uuid,
  periode date NOT NULL,
  montant bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.exchange_rate (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  devise text NOT NULL,
  date date NOT NULL,
  taux numeric(18,4) NOT NULL,
  source text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (devise,date)
);
CREATE TABLE gid.ocr_document (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fichier text NOT NULL,
  type text NOT NULL CHECK (type IN ('facture', 'releve')),
  statut text NOT NULL DEFAULT 'envoye' CHECK (statut IN ('envoye', 'lu', 'echec', 'valide')),
  texte text,
  resultat jsonb,
  invoice_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ======== RH · Ressources humaines et paie ========
CREATE TABLE gid.org_unit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  nom text NOT NULL,
  parent_id uuid,
  responsable_id uuid,
  agency_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.position (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  intitule text NOT NULL,
  org_unit_id uuid,
  grade text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.employee (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  matricule text NOT NULL UNIQUE,
  nom text NOT NULL,
  prenom text NOT NULL,
  naissance date,
  telephone text,
  email text,
  adresse text,
  date_embauche date,
  statut text NOT NULL DEFAULT 'actif' CHECK (statut IN ('actif', 'conge', 'suspendu', 'sorti')),
  org_unit_id uuid,
  position_id uuid,
  agency_id uuid,
  manager_id uuid,
  moyen_paiement jsonb,
  numero_cotisation bytea,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.employment_contract (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL,
  type text NOT NULL CHECK (type IN ('cdi', 'cdd', 'stage', 'prestation')),
  debut date NOT NULL,
  fin date,
  salaire_base bigint NOT NULL,
  devise text NOT NULL DEFAULT 'XOF',
  pay_structure_id uuid,
  statut text NOT NULL DEFAULT 'actif' CHECK (statut IN ('actif', 'termine')),
  document text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.career_event (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL,
  type text NOT NULL CHECK (type IN ('embauche', 'promotion', 'mutation', 'augmentation', 'sortie')),
  date date NOT NULL,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL,
  jour date NOT NULL,
  source text NOT NULL CHECK (source IN ('pointage', 'manuel')),
  work_day_id uuid,
  heures numeric(18,4),
  statut text NOT NULL CHECK (statut IN ('present', 'absent', 'retard', 'conge')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (employee_id,jour)
);
CREATE TABLE gid.leave_type (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  libelle text NOT NULL,
  payee boolean NOT NULL DEFAULT true,
  jours_par_an numeric(18,4),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.leave_balance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL,
  leave_type_id uuid NOT NULL,
  annee integer NOT NULL,
  acquis numeric(18,4) NOT NULL DEFAULT 0,
  pris numeric(18,4) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (employee_id,leave_type_id,annee)
);
CREATE TABLE gid.leave_request (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL,
  leave_type_id uuid NOT NULL,
  debut date NOT NULL,
  fin date NOT NULL,
  jours numeric(18,4) NOT NULL,
  statut text NOT NULL DEFAULT 'demande' CHECK (statut IN ('demande', 'approuve', 'refuse', 'annule')),
  approuve_par uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.expense_claim (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL,
  date date NOT NULL,
  total bigint,
  statut text NOT NULL DEFAULT 'brouillon' CHECK (statut IN ('brouillon', 'soumise', 'approuvee', 'payee', 'refusee')),
  payslip_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.expense_line (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_id uuid NOT NULL,
  nature text NOT NULL,
  montant bigint NOT NULL,
  justificatif text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.recruitment_candidate (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nom text NOT NULL,
  email text,
  telephone text,
  position_id uuid,
  statut text NOT NULL DEFAULT 'recu' CHECK (statut IN ('recu', 'entretien', 'offre', 'embauche', 'refuse')),
  cv text,
  employee_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.recruitment_stage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid NOT NULL,
  etape text NOT NULL,
  date date,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.appraisal (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL,
  periode text NOT NULL,
  note numeric(18,4),
  commentaire text,
  evaluateur_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.training (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  intitule text NOT NULL,
  debut date,
  fin date,
  cout bigint,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.training_participant (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  training_id uuid NOT NULL,
  employee_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (training_id,employee_id)
);
CREATE TABLE gid.pay_structure (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  nom text NOT NULL,
  pays_code text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.pay_structure_line (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  structure_id uuid NOT NULL,
  code text NOT NULL,
  libelle text NOT NULL,
  type text NOT NULL CHECK (type IN ('gain', 'retenue', 'cotisation_salariale', 'cotisation_patronale', 'impot')),
  formule text,
  ordre integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (structure_id,code)
);
CREATE TABLE gid.commission_rule (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  nom text NOT NULL,
  base text NOT NULL CHECK (base IN ('vente_soldee', 'encaissement', 'recensement')),
  taux_pct numeric(18,4) NOT NULL,
  plafond bigint,
  valide_du date NOT NULL,
  valide_au date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.commission_entry (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL,
  sale_id uuid,
  rule_id uuid NOT NULL,
  base_montant bigint,
  montant bigint NOT NULL,
  statut text NOT NULL DEFAULT 'calculee' CHECK (statut IN ('calculee', 'validee', 'payee', 'annulee')),
  payslip_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.payroll_rule_set (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pays_code text NOT NULL,
  version integer NOT NULL,
  valide_du date NOT NULL,
  valide_au date,
  source text,
  statut text NOT NULL DEFAULT 'brouillon' CHECK (statut IN ('brouillon', 'actif', 'archive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (pays_code,version)
);
CREATE TABLE gid.payroll_rule (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_set_id uuid NOT NULL,
  code text NOT NULL,
  libelle text,
  type text NOT NULL CHECK (type IN ('taux', 'bareme', 'plafond', 'forfait')),
  parametres jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (rule_set_id,code)
);
CREATE TABLE gid.payroll_run (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  periode date NOT NULL UNIQUE,
  rule_set_id uuid NOT NULL,
  statut text NOT NULL DEFAULT 'calcul' CHECK (statut IN ('calcul', 'controle', 'valide', 'paye')),
  valide_par uuid,
  valide_le timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.payslip (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL,
  employee_id uuid NOT NULL,
  brut bigint,
  net bigint,
  cotisations_salariales bigint,
  cotisations_patronales bigint,
  impot bigint,
  statut text NOT NULL DEFAULT 'brouillon' CHECK (statut IN ('brouillon', 'valide', 'rectifie')),
  rectifie_de_id uuid,
  fichier_pdf text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.payslip_line (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payslip_id uuid NOT NULL,
  code text NOT NULL,
  libelle text,
  type text,
  base bigint,
  taux numeric(18,4),
  montant bigint NOT NULL,
  ordre integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.salary_payment_batch (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL,
  batch_id uuid,
  statut text NOT NULL DEFAULT 'prepare' CHECK (statut IN ('prepare', 'paye')),
  total bigint,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.contribution_statement (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL,
  organisme text NOT NULL,
  periode date NOT NULL,
  total bigint,
  fichier text,
  statut text NOT NULL DEFAULT 'genere' CHECK (statut IN ('genere', 'transmis')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ======== BLK · Contrats intelligents et blockchain ========
CREATE TABLE gid.anchor (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  objet_type text NOT NULL CHECK (objet_type IN ('contrat', 'versement', 'document')),
  objet_id uuid NOT NULL,
  hash text NOT NULL,
  tx_id text,
  bloc integer,
  ancre_le timestamptz,
  statut text NOT NULL DEFAULT 'en_file' CHECK (statut IN ('en_file', 'ancre', 'echec')),
  tentatives integer NOT NULL DEFAULT 0,
  canal_reseau text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (objet_type,objet_id,hash)
);
CREATE TABLE gid.smart_contract_instance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('echelonnement', 'reservation', 'reserve_propriete', 'transfert', 'commission', 'sequestre')),
  sale_id uuid,
  adresse text,
  etat text,
  parametres jsonb,
  anchor_id uuid,
  deploye_le timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.contract_event (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  instance_id uuid NOT NULL,
  evenement text NOT NULL,
  tx_id text,
  donnees jsonb,
  date timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gid.verification_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  objet_type text NOT NULL,
  objet_id uuid NOT NULL,
  hash_calcule text NOT NULL,
  hash_ancre text,
  conforme boolean NOT NULL DEFAULT false,
  verifie_par uuid,
  verifie_le timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ======== Clés étrangères ========
ALTER TABLE gid.app_user ADD CONSTRAINT fk_app_user_agency_id FOREIGN KEY (agency_id) REFERENCES gid.agency(id);
ALTER TABLE gid.app_user ADD CONSTRAINT fk_app_user_employee_id FOREIGN KEY (employee_id) REFERENCES gid.employee(id);
ALTER TABLE gid.role_permission ADD CONSTRAINT fk_role_permission_role_id FOREIGN KEY (role_id) REFERENCES gid.role(id);
ALTER TABLE gid.role_permission ADD CONSTRAINT fk_role_permission_permission_id FOREIGN KEY (permission_id) REFERENCES gid.permission(id);
ALTER TABLE gid.user_role ADD CONSTRAINT fk_user_role_user_id FOREIGN KEY (user_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.user_role ADD CONSTRAINT fk_user_role_role_id FOREIGN KEY (role_id) REFERENCES gid.role(id);
ALTER TABLE gid.user_scope ADD CONSTRAINT fk_user_scope_user_id FOREIGN KEY (user_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.user_scope ADD CONSTRAINT fk_user_scope_agency_id FOREIGN KEY (agency_id) REFERENCES gid.agency(id);
ALTER TABLE gid.device ADD CONSTRAINT fk_device_user_id FOREIGN KEY (user_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.login_attempt ADD CONSTRAINT fk_login_attempt_device_id FOREIGN KEY (device_id) REFERENCES gid.device(id);
ALTER TABLE gid.audit_log ADD CONSTRAINT fk_audit_log_user_id FOREIGN KEY (user_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.audit_log ADD CONSTRAINT fk_audit_log_device_id FOREIGN KEY (device_id) REFERENCES gid.device(id);
ALTER TABLE gid.recycle_bin ADD CONSTRAINT fk_recycle_bin_supprime_par FOREIGN KEY (supprime_par) REFERENCES gid.app_user(id);
ALTER TABLE gid.webhook_subscription ADD CONSTRAINT fk_webhook_subscription_client_id FOREIGN KEY (client_id) REFERENCES gid.api_client(id);
ALTER TABLE gid.webhook_delivery ADD CONSTRAINT fk_webhook_delivery_subscription_id FOREIGN KEY (subscription_id) REFERENCES gid.webhook_subscription(id);
ALTER TABLE gid.notification_outbox ADD CONSTRAINT fk_notification_outbox_template_id FOREIGN KEY (template_id) REFERENCES gid.notification_template(id);
ALTER TABLE gid.article_family ADD CONSTRAINT fk_article_family_parent_id FOREIGN KEY (parent_id) REFERENCES gid.article_family(id);
ALTER TABLE gid.article_family ADD CONSTRAINT fk_article_family_stock_account_id FOREIGN KEY (stock_account_id) REFERENCES gid.account(id);
ALTER TABLE gid.article ADD CONSTRAINT fk_article_family_id FOREIGN KEY (family_id) REFERENCES gid.article_family(id);
ALTER TABLE gid.article ADD CONSTRAINT fk_article_uom_stock_id FOREIGN KEY (uom_stock_id) REFERENCES gid.uom(id);
ALTER TABLE gid.article ADD CONSTRAINT fk_article_uom_achat_id FOREIGN KEY (uom_achat_id) REFERENCES gid.uom(id);
ALTER TABLE gid.article ADD CONSTRAINT fk_article_uom_vente_id FOREIGN KEY (uom_vente_id) REFERENCES gid.uom(id);
ALTER TABLE gid.article ADD CONSTRAINT fk_article_site_id FOREIGN KEY (site_id) REFERENCES gid.site(id);
ALTER TABLE gid.article ADD CONSTRAINT fk_article_parcel_id FOREIGN KEY (parcel_id) REFERENCES gid.parcel(id);
ALTER TABLE gid.article ADD CONSTRAINT fk_article_parc_id FOREIGN KEY (parc_id) REFERENCES gid.parc(id);
ALTER TABLE gid.uom_conversion ADD CONSTRAINT fk_uom_conversion_de_id FOREIGN KEY (de_id) REFERENCES gid.uom(id);
ALTER TABLE gid.uom_conversion ADD CONSTRAINT fk_uom_conversion_vers_id FOREIGN KEY (vers_id) REFERENCES gid.uom(id);
ALTER TABLE gid.uom_conversion ADD CONSTRAINT fk_uom_conversion_article_id FOREIGN KEY (article_id) REFERENCES gid.article(id);
ALTER TABLE gid.article_variant ADD CONSTRAINT fk_article_variant_article_id FOREIGN KEY (article_id) REFERENCES gid.article(id);
ALTER TABLE gid.bom ADD CONSTRAINT fk_bom_article_id FOREIGN KEY (article_id) REFERENCES gid.article(id);
ALTER TABLE gid.bom_line ADD CONSTRAINT fk_bom_line_bom_id FOREIGN KEY (bom_id) REFERENCES gid.bom(id);
ALTER TABLE gid.bom_line ADD CONSTRAINT fk_bom_line_composant_id FOREIGN KEY (composant_id) REFERENCES gid.article(id);
ALTER TABLE gid.site ADD CONSTRAINT fk_site_responsable_id FOREIGN KEY (responsable_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.site ADD CONSTRAINT fk_site_agency_id FOREIGN KEY (agency_id) REFERENCES gid.agency(id);
ALTER TABLE gid.parcel ADD CONSTRAINT fk_parcel_site_id FOREIGN KEY (site_id) REFERENCES gid.site(id);
ALTER TABLE gid.parc ADD CONSTRAINT fk_parc_agency_id FOREIGN KEY (agency_id) REFERENCES gid.agency(id);
ALTER TABLE gid.parc ADD CONSTRAINT fk_parc_responsable_id FOREIGN KEY (responsable_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.article_document ADD CONSTRAINT fk_article_document_article_id FOREIGN KEY (article_id) REFERENCES gid.article(id);
ALTER TABLE gid.price_list_item ADD CONSTRAINT fk_price_list_item_price_list_id FOREIGN KEY (price_list_id) REFERENCES gid.price_list(id);
ALTER TABLE gid.price_list_item ADD CONSTRAINT fk_price_list_item_article_id FOREIGN KEY (article_id) REFERENCES gid.article(id);
ALTER TABLE gid.warehouse ADD CONSTRAINT fk_warehouse_agency_id FOREIGN KEY (agency_id) REFERENCES gid.agency(id);
ALTER TABLE gid.warehouse ADD CONSTRAINT fk_warehouse_responsable_id FOREIGN KEY (responsable_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.location ADD CONSTRAINT fk_location_warehouse_id FOREIGN KEY (warehouse_id) REFERENCES gid.warehouse(id);
ALTER TABLE gid.location ADD CONSTRAINT fk_location_parent_id FOREIGN KEY (parent_id) REFERENCES gid.location(id);
ALTER TABLE gid.stock_lot ADD CONSTRAINT fk_stock_lot_article_id FOREIGN KEY (article_id) REFERENCES gid.article(id);
ALTER TABLE gid.stock_lot ADD CONSTRAINT fk_stock_lot_fournisseur_id FOREIGN KEY (fournisseur_id) REFERENCES gid.supplier(id);
ALTER TABLE gid.stock_serial ADD CONSTRAINT fk_stock_serial_article_id FOREIGN KEY (article_id) REFERENCES gid.article(id);
ALTER TABLE gid.stock_serial ADD CONSTRAINT fk_stock_serial_lot_id FOREIGN KEY (lot_id) REFERENCES gid.stock_lot(id);
ALTER TABLE gid.stock_serial ADD CONSTRAINT fk_stock_serial_location_id FOREIGN KEY (location_id) REFERENCES gid.location(id);
ALTER TABLE gid.stock_quant ADD CONSTRAINT fk_stock_quant_article_id FOREIGN KEY (article_id) REFERENCES gid.article(id);
ALTER TABLE gid.stock_quant ADD CONSTRAINT fk_stock_quant_lot_id FOREIGN KEY (lot_id) REFERENCES gid.stock_lot(id);
ALTER TABLE gid.stock_quant ADD CONSTRAINT fk_stock_quant_location_id FOREIGN KEY (location_id) REFERENCES gid.location(id);
ALTER TABLE gid.stock_move ADD CONSTRAINT fk_stock_move_article_id FOREIGN KEY (article_id) REFERENCES gid.article(id);
ALTER TABLE gid.stock_move ADD CONSTRAINT fk_stock_move_lot_id FOREIGN KEY (lot_id) REFERENCES gid.stock_lot(id);
ALTER TABLE gid.stock_move ADD CONSTRAINT fk_stock_move_serial_id FOREIGN KEY (serial_id) REFERENCES gid.stock_serial(id);
ALTER TABLE gid.stock_move ADD CONSTRAINT fk_stock_move_de_location_id FOREIGN KEY (de_location_id) REFERENCES gid.location(id);
ALTER TABLE gid.stock_move ADD CONSTRAINT fk_stock_move_vers_location_id FOREIGN KEY (vers_location_id) REFERENCES gid.location(id);
ALTER TABLE gid.stock_move ADD CONSTRAINT fk_stock_move_user_id FOREIGN KEY (user_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.stock_move ADD CONSTRAINT fk_stock_move_commercial_id FOREIGN KEY (commercial_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.stock_in_hand ADD CONSTRAINT fk_stock_in_hand_commercial_id FOREIGN KEY (commercial_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.stock_in_hand ADD CONSTRAINT fk_stock_in_hand_article_id FOREIGN KEY (article_id) REFERENCES gid.article(id);
ALTER TABLE gid.stock_in_hand ADD CONSTRAINT fk_stock_in_hand_lot_id FOREIGN KEY (lot_id) REFERENCES gid.stock_lot(id);
ALTER TABLE gid.stock_in_hand ADD CONSTRAINT fk_stock_in_hand_serial_id FOREIGN KEY (serial_id) REFERENCES gid.stock_serial(id);
ALTER TABLE gid.label_print ADD CONSTRAINT fk_label_print_imprime_par FOREIGN KEY (imprime_par) REFERENCES gid.app_user(id);
ALTER TABLE gid.hand_over ADD CONSTRAINT fk_hand_over_commercial_id FOREIGN KEY (commercial_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.hand_over ADD CONSTRAINT fk_hand_over_magasinier_id FOREIGN KEY (magasinier_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.hand_over ADD CONSTRAINT fk_hand_over_warehouse_id FOREIGN KEY (warehouse_id) REFERENCES gid.warehouse(id);
ALTER TABLE gid.hand_over_line ADD CONSTRAINT fk_hand_over_line_hand_over_id FOREIGN KEY (hand_over_id) REFERENCES gid.hand_over(id);
ALTER TABLE gid.hand_over_line ADD CONSTRAINT fk_hand_over_line_article_id FOREIGN KEY (article_id) REFERENCES gid.article(id);
ALTER TABLE gid.hand_over_line ADD CONSTRAINT fk_hand_over_line_lot_id FOREIGN KEY (lot_id) REFERENCES gid.stock_lot(id);
ALTER TABLE gid.hand_over_line ADD CONSTRAINT fk_hand_over_line_serial_id FOREIGN KEY (serial_id) REFERENCES gid.stock_serial(id);
ALTER TABLE gid.stock_return ADD CONSTRAINT fk_stock_return_sale_id FOREIGN KEY (sale_id) REFERENCES gid.sale(id);
ALTER TABLE gid.stock_return ADD CONSTRAINT fk_stock_return_supplier_id FOREIGN KEY (supplier_id) REFERENCES gid.supplier(id);
ALTER TABLE gid.stock_return_line ADD CONSTRAINT fk_stock_return_line_return_id FOREIGN KEY (return_id) REFERENCES gid.stock_return(id);
ALTER TABLE gid.stock_return_line ADD CONSTRAINT fk_stock_return_line_article_id FOREIGN KEY (article_id) REFERENCES gid.article(id);
ALTER TABLE gid.stock_return_line ADD CONSTRAINT fk_stock_return_line_lot_id FOREIGN KEY (lot_id) REFERENCES gid.stock_lot(id);
ALTER TABLE gid.stock_return_line ADD CONSTRAINT fk_stock_return_line_destination_location_id FOREIGN KEY (destination_location_id) REFERENCES gid.location(id);
ALTER TABLE gid.transfer ADD CONSTRAINT fk_transfer_de_warehouse_id FOREIGN KEY (de_warehouse_id) REFERENCES gid.warehouse(id);
ALTER TABLE gid.transfer ADD CONSTRAINT fk_transfer_vers_warehouse_id FOREIGN KEY (vers_warehouse_id) REFERENCES gid.warehouse(id);
ALTER TABLE gid.transfer ADD CONSTRAINT fk_transfer_valide_agence_par FOREIGN KEY (valide_agence_par) REFERENCES gid.app_user(id);
ALTER TABLE gid.transfer ADD CONSTRAINT fk_transfer_valide_direction_par FOREIGN KEY (valide_direction_par) REFERENCES gid.app_user(id);
ALTER TABLE gid.transfer_line ADD CONSTRAINT fk_transfer_line_transfer_id FOREIGN KEY (transfer_id) REFERENCES gid.transfer(id);
ALTER TABLE gid.transfer_line ADD CONSTRAINT fk_transfer_line_article_id FOREIGN KEY (article_id) REFERENCES gid.article(id);
ALTER TABLE gid.transfer_line ADD CONSTRAINT fk_transfer_line_lot_id FOREIGN KEY (lot_id) REFERENCES gid.stock_lot(id);
ALTER TABLE gid.transfer_line ADD CONSTRAINT fk_transfer_line_serial_id FOREIGN KEY (serial_id) REFERENCES gid.stock_serial(id);
ALTER TABLE gid.inventory ADD CONSTRAINT fk_inventory_warehouse_id FOREIGN KEY (warehouse_id) REFERENCES gid.warehouse(id);
ALTER TABLE gid.inventory ADD CONSTRAINT fk_inventory_compteur_id FOREIGN KEY (compteur_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.inventory ADD CONSTRAINT fk_inventory_valideur_id FOREIGN KEY (valideur_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.inventory_line ADD CONSTRAINT fk_inventory_line_inventory_id FOREIGN KEY (inventory_id) REFERENCES gid.inventory(id);
ALTER TABLE gid.inventory_line ADD CONSTRAINT fk_inventory_line_article_id FOREIGN KEY (article_id) REFERENCES gid.article(id);
ALTER TABLE gid.inventory_line ADD CONSTRAINT fk_inventory_line_lot_id FOREIGN KEY (lot_id) REFERENCES gid.stock_lot(id);
ALTER TABLE gid.inventory_line ADD CONSTRAINT fk_inventory_line_location_id FOREIGN KEY (location_id) REFERENCES gid.location(id);
ALTER TABLE gid.stock_adjustment ADD CONSTRAINT fk_stock_adjustment_warehouse_id FOREIGN KEY (warehouse_id) REFERENCES gid.warehouse(id);
ALTER TABLE gid.stock_adjustment ADD CONSTRAINT fk_stock_adjustment_inventory_id FOREIGN KEY (inventory_id) REFERENCES gid.inventory(id);
ALTER TABLE gid.stock_adjustment ADD CONSTRAINT fk_stock_adjustment_propose_par FOREIGN KEY (propose_par) REFERENCES gid.app_user(id);
ALTER TABLE gid.stock_adjustment ADD CONSTRAINT fk_stock_adjustment_valide_par FOREIGN KEY (valide_par) REFERENCES gid.app_user(id);
ALTER TABLE gid.stock_adjustment_line ADD CONSTRAINT fk_stock_adjustment_line_adjustment_id FOREIGN KEY (adjustment_id) REFERENCES gid.stock_adjustment(id);
ALTER TABLE gid.stock_adjustment_line ADD CONSTRAINT fk_stock_adjustment_line_article_id FOREIGN KEY (article_id) REFERENCES gid.article(id);
ALTER TABLE gid.stock_adjustment_line ADD CONSTRAINT fk_stock_adjustment_line_lot_id FOREIGN KEY (lot_id) REFERENCES gid.stock_lot(id);
ALTER TABLE gid.stock_adjustment_line ADD CONSTRAINT fk_stock_adjustment_line_location_id FOREIGN KEY (location_id) REFERENCES gid.location(id);
ALTER TABLE gid.consignment ADD CONSTRAINT fk_consignment_warehouse_id FOREIGN KEY (warehouse_id) REFERENCES gid.warehouse(id);
ALTER TABLE gid.consignment_line ADD CONSTRAINT fk_consignment_line_consignment_id FOREIGN KEY (consignment_id) REFERENCES gid.consignment(id);
ALTER TABLE gid.consignment_line ADD CONSTRAINT fk_consignment_line_article_id FOREIGN KEY (article_id) REFERENCES gid.article(id);
ALTER TABLE gid.supplier ADD CONSTRAINT fk_supplier_partner_id FOREIGN KEY (partner_id) REFERENCES gid.partner(id);
ALTER TABLE gid.supplier_score ADD CONSTRAINT fk_supplier_score_supplier_id FOREIGN KEY (supplier_id) REFERENCES gid.supplier(id);
ALTER TABLE gid.reorder_rule ADD CONSTRAINT fk_reorder_rule_article_id FOREIGN KEY (article_id) REFERENCES gid.article(id);
ALTER TABLE gid.reorder_rule ADD CONSTRAINT fk_reorder_rule_warehouse_id FOREIGN KEY (warehouse_id) REFERENCES gid.warehouse(id);
ALTER TABLE gid.reorder_rule ADD CONSTRAINT fk_reorder_rule_fournisseur_id FOREIGN KEY (fournisseur_id) REFERENCES gid.supplier(id);
ALTER TABLE gid.purchase_request ADD CONSTRAINT fk_purchase_request_demandeur_id FOREIGN KEY (demandeur_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.purchase_request ADD CONSTRAINT fk_purchase_request_warehouse_id FOREIGN KEY (warehouse_id) REFERENCES gid.warehouse(id);
ALTER TABLE gid.purchase_request ADD CONSTRAINT fk_purchase_request_approuvee_par FOREIGN KEY (approuvee_par) REFERENCES gid.app_user(id);
ALTER TABLE gid.purchase_request_line ADD CONSTRAINT fk_purchase_request_line_request_id FOREIGN KEY (request_id) REFERENCES gid.purchase_request(id);
ALTER TABLE gid.purchase_request_line ADD CONSTRAINT fk_purchase_request_line_article_id FOREIGN KEY (article_id) REFERENCES gid.article(id);
ALTER TABLE gid.purchase_order ADD CONSTRAINT fk_purchase_order_supplier_id FOREIGN KEY (supplier_id) REFERENCES gid.supplier(id);
ALTER TABLE gid.purchase_order ADD CONSTRAINT fk_purchase_order_request_id FOREIGN KEY (request_id) REFERENCES gid.purchase_request(id);
ALTER TABLE gid.purchase_order ADD CONSTRAINT fk_purchase_order_warehouse_id FOREIGN KEY (warehouse_id) REFERENCES gid.warehouse(id);
ALTER TABLE gid.purchase_order_line ADD CONSTRAINT fk_purchase_order_line_order_id FOREIGN KEY (order_id) REFERENCES gid.purchase_order(id);
ALTER TABLE gid.purchase_order_line ADD CONSTRAINT fk_purchase_order_line_article_id FOREIGN KEY (article_id) REFERENCES gid.article(id);
ALTER TABLE gid.goods_receipt ADD CONSTRAINT fk_goods_receipt_order_id FOREIGN KEY (order_id) REFERENCES gid.purchase_order(id);
ALTER TABLE gid.goods_receipt ADD CONSTRAINT fk_goods_receipt_warehouse_id FOREIGN KEY (warehouse_id) REFERENCES gid.warehouse(id);
ALTER TABLE gid.goods_receipt ADD CONSTRAINT fk_goods_receipt_receptionnaire_id FOREIGN KEY (receptionnaire_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.goods_receipt_line ADD CONSTRAINT fk_goods_receipt_line_receipt_id FOREIGN KEY (receipt_id) REFERENCES gid.goods_receipt(id);
ALTER TABLE gid.goods_receipt_line ADD CONSTRAINT fk_goods_receipt_line_order_line_id FOREIGN KEY (order_line_id) REFERENCES gid.purchase_order_line(id);
ALTER TABLE gid.goods_receipt_line ADD CONSTRAINT fk_goods_receipt_line_article_id FOREIGN KEY (article_id) REFERENCES gid.article(id);
ALTER TABLE gid.goods_receipt_line ADD CONSTRAINT fk_goods_receipt_line_lot_id FOREIGN KEY (lot_id) REFERENCES gid.stock_lot(id);
ALTER TABLE gid.goods_receipt_line ADD CONSTRAINT fk_goods_receipt_line_location_id FOREIGN KEY (location_id) REFERENCES gid.location(id);
ALTER TABLE gid.valuation_layer ADD CONSTRAINT fk_valuation_layer_article_id FOREIGN KEY (article_id) REFERENCES gid.article(id);
ALTER TABLE gid.valuation_layer ADD CONSTRAINT fk_valuation_layer_lot_id FOREIGN KEY (lot_id) REFERENCES gid.stock_lot(id);
ALTER TABLE gid.valuation_layer ADD CONSTRAINT fk_valuation_layer_move_id FOREIGN KEY (move_id) REFERENCES gid.stock_move(id);
ALTER TABLE gid.landed_cost ADD CONSTRAINT fk_landed_cost_receipt_id FOREIGN KEY (receipt_id) REFERENCES gid.goods_receipt(id);
ALTER TABLE gid.landed_cost_line ADD CONSTRAINT fk_landed_cost_line_landed_cost_id FOREIGN KEY (landed_cost_id) REFERENCES gid.landed_cost(id);
ALTER TABLE gid.landed_cost_line ADD CONSTRAINT fk_landed_cost_line_receipt_line_id FOREIGN KEY (receipt_line_id) REFERENCES gid.goods_receipt_line(id);
ALTER TABLE gid.territory ADD CONSTRAINT fk_territory_parent_id FOREIGN KEY (parent_id) REFERENCES gid.territory(id);
ALTER TABLE gid.territory ADD CONSTRAINT fk_territory_agency_id FOREIGN KEY (agency_id) REFERENCES gid.agency(id);
ALTER TABLE gid.client ADD CONSTRAINT fk_client_territory_id FOREIGN KEY (territory_id) REFERENCES gid.territory(id);
ALTER TABLE gid.client ADD CONSTRAINT fk_client_commercial_id FOREIGN KEY (commercial_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.client ADD CONSTRAINT fk_client_agency_id FOREIGN KEY (agency_id) REFERENCES gid.agency(id);
ALTER TABLE gid.client ADD CONSTRAINT fk_client_doublon_de_id FOREIGN KEY (doublon_de_id) REFERENCES gid.client(id);
ALTER TABLE gid.client_consent ADD CONSTRAINT fk_client_consent_client_id FOREIGN KEY (client_id) REFERENCES gid.client(id);
ALTER TABLE gid.client_biometric ADD CONSTRAINT fk_client_biometric_client_id FOREIGN KEY (client_id) REFERENCES gid.client(id);
ALTER TABLE gid.client_biometric ADD CONSTRAINT fk_client_biometric_consent_id FOREIGN KEY (consent_id) REFERENCES gid.client_consent(id);
ALTER TABLE gid.client_card ADD CONSTRAINT fk_client_card_client_id FOREIGN KEY (client_id) REFERENCES gid.client(id);
ALTER TABLE gid.client_need ADD CONSTRAINT fk_client_need_client_id FOREIGN KEY (client_id) REFERENCES gid.client(id);
ALTER TABLE gid.census_validation ADD CONSTRAINT fk_census_validation_client_id FOREIGN KEY (client_id) REFERENCES gid.client(id);
ALTER TABLE gid.census_validation ADD CONSTRAINT fk_census_validation_valideur_id FOREIGN KEY (valideur_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.census_target ADD CONSTRAINT fk_census_target_commercial_id FOREIGN KEY (commercial_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.counter_visit ADD CONSTRAINT fk_counter_visit_client_id FOREIGN KEY (client_id) REFERENCES gid.client(id);
ALTER TABLE gid.counter_visit ADD CONSTRAINT fk_counter_visit_superviseur_id FOREIGN KEY (superviseur_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.duplicate_alert ADD CONSTRAINT fk_duplicate_alert_client_id FOREIGN KEY (client_id) REFERENCES gid.client(id);
ALTER TABLE gid.duplicate_alert ADD CONSTRAINT fk_duplicate_alert_client_existant_id FOREIGN KEY (client_existant_id) REFERENCES gid.client(id);
ALTER TABLE gid.regularity_score ADD CONSTRAINT fk_regularity_score_client_id FOREIGN KEY (client_id) REFERENCES gid.client(id);
ALTER TABLE gid.client_import_batch ADD CONSTRAINT fk_client_import_batch_importe_par FOREIGN KEY (importe_par) REFERENCES gid.app_user(id);
ALTER TABLE gid.client_ledger_entry ADD CONSTRAINT fk_client_ledger_entry_client_id FOREIGN KEY (client_id) REFERENCES gid.client(id);
ALTER TABLE gid.client_ledger_entry ADD CONSTRAINT fk_client_ledger_entry_sale_id FOREIGN KEY (sale_id) REFERENCES gid.sale(id);
ALTER TABLE gid.client_ledger_entry ADD CONSTRAINT fk_client_ledger_entry_installment_id FOREIGN KEY (installment_id) REFERENCES gid.installment(id);
ALTER TABLE gid.client_ledger_entry ADD CONSTRAINT fk_client_ledger_entry_payment_id FOREIGN KEY (payment_id) REFERENCES gid.payment(id);
ALTER TABLE gid.sale ADD CONSTRAINT fk_sale_client_id FOREIGN KEY (client_id) REFERENCES gid.client(id);
ALTER TABLE gid.sale ADD CONSTRAINT fk_sale_commercial_id FOREIGN KEY (commercial_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.sale ADD CONSTRAINT fk_sale_agency_id FOREIGN KEY (agency_id) REFERENCES gid.agency(id);
ALTER TABLE gid.sale_line ADD CONSTRAINT fk_sale_line_sale_id FOREIGN KEY (sale_id) REFERENCES gid.sale(id);
ALTER TABLE gid.sale_line ADD CONSTRAINT fk_sale_line_article_id FOREIGN KEY (article_id) REFERENCES gid.article(id);
ALTER TABLE gid.sale_line ADD CONSTRAINT fk_sale_line_lot_id FOREIGN KEY (lot_id) REFERENCES gid.stock_lot(id);
ALTER TABLE gid.sale_line ADD CONSTRAINT fk_sale_line_serial_id FOREIGN KEY (serial_id) REFERENCES gid.stock_serial(id);
ALTER TABLE gid.installment_plan_applied ADD CONSTRAINT fk_installment_plan_applied_sale_id FOREIGN KEY (sale_id) REFERENCES gid.sale(id);
ALTER TABLE gid.installment ADD CONSTRAINT fk_installment_sale_id FOREIGN KEY (sale_id) REFERENCES gid.sale(id);
ALTER TABLE gid.reservation ADD CONSTRAINT fk_reservation_article_id FOREIGN KEY (article_id) REFERENCES gid.article(id);
ALTER TABLE gid.reservation ADD CONSTRAINT fk_reservation_sale_id FOREIGN KEY (sale_id) REFERENCES gid.sale(id);
ALTER TABLE gid.reservation ADD CONSTRAINT fk_reservation_commercial_id FOREIGN KEY (commercial_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.contract ADD CONSTRAINT fk_contract_sale_id FOREIGN KEY (sale_id) REFERENCES gid.sale(id);
ALTER TABLE gid.contract ADD CONSTRAINT fk_contract_ancrage_id FOREIGN KEY (ancrage_id) REFERENCES gid.anchor(id);
ALTER TABLE gid.discount_approval ADD CONSTRAINT fk_discount_approval_sale_id FOREIGN KEY (sale_id) REFERENCES gid.sale(id);
ALTER TABLE gid.discount_approval ADD CONSTRAINT fk_discount_approval_demandeur_id FOREIGN KEY (demandeur_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.discount_approval ADD CONSTRAINT fk_discount_approval_valideur_id FOREIGN KEY (valideur_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.reschedule ADD CONSTRAINT fk_reschedule_sale_id FOREIGN KEY (sale_id) REFERENCES gid.sale(id);
ALTER TABLE gid.reschedule ADD CONSTRAINT fk_reschedule_contract_id FOREIGN KEY (contract_id) REFERENCES gid.contract(id);
ALTER TABLE gid.reschedule ADD CONSTRAINT fk_reschedule_propose_par FOREIGN KEY (propose_par) REFERENCES gid.app_user(id);
ALTER TABLE gid.reschedule ADD CONSTRAINT fk_reschedule_valide_par FOREIGN KEY (valide_par) REFERENCES gid.app_user(id);
ALTER TABLE gid.handover ADD CONSTRAINT fk_handover_sale_id FOREIGN KEY (sale_id) REFERENCES gid.sale(id);
ALTER TABLE gid.handover ADD CONSTRAINT fk_handover_magasinier_id FOREIGN KEY (magasinier_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.handover ADD CONSTRAINT fk_handover_commercial_id FOREIGN KEY (commercial_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.termination ADD CONSTRAINT fk_termination_sale_id FOREIGN KEY (sale_id) REFERENCES gid.sale(id);
ALTER TABLE gid.termination ADD CONSTRAINT fk_termination_decide_par FOREIGN KEY (decide_par) REFERENCES gid.app_user(id);
ALTER TABLE gid.payment ADD CONSTRAINT fk_payment_client_id FOREIGN KEY (client_id) REFERENCES gid.client(id);
ALTER TABLE gid.payment ADD CONSTRAINT fk_payment_sale_id FOREIGN KEY (sale_id) REFERENCES gid.sale(id);
ALTER TABLE gid.payment ADD CONSTRAINT fk_payment_commercial_id FOREIGN KEY (commercial_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.payment ADD CONSTRAINT fk_payment_device_id FOREIGN KEY (device_id) REFERENCES gid.device(id);
ALTER TABLE gid.payment_allocation ADD CONSTRAINT fk_payment_allocation_payment_id FOREIGN KEY (payment_id) REFERENCES gid.payment(id);
ALTER TABLE gid.payment_allocation ADD CONSTRAINT fk_payment_allocation_installment_id FOREIGN KEY (installment_id) REFERENCES gid.installment(id);
ALTER TABLE gid.payment_proof ADD CONSTRAINT fk_payment_proof_payment_id FOREIGN KEY (payment_id) REFERENCES gid.payment(id);
ALTER TABLE gid.receipt ADD CONSTRAINT fk_receipt_payment_id FOREIGN KEY (payment_id) REFERENCES gid.payment(id);
ALTER TABLE gid.receipt ADD CONSTRAINT fk_receipt_book_id FOREIGN KEY (book_id) REFERENCES gid.receipt_book(id);
ALTER TABLE gid.commercial_qr ADD CONSTRAINT fk_commercial_qr_commercial_id FOREIGN KEY (commercial_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.mobile_money_txn ADD CONSTRAINT fk_mobile_money_txn_payment_id FOREIGN KEY (payment_id) REFERENCES gid.payment(id);
ALTER TABLE gid.reconciliation_log ADD CONSTRAINT fk_reconciliation_log_txn_id FOREIGN KEY (txn_id) REFERENCES gid.mobile_money_txn(id);
ALTER TABLE gid.reconciliation_log ADD CONSTRAINT fk_reconciliation_log_payment_id FOREIGN KEY (payment_id) REFERENCES gid.payment(id);
ALTER TABLE gid.reconciliation_log ADD CONSTRAINT fk_reconciliation_log_par FOREIGN KEY (par) REFERENCES gid.app_user(id);
ALTER TABLE gid.receipt_book ADD CONSTRAINT fk_receipt_book_commercial_id FOREIGN KEY (commercial_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.receipt_book ADD CONSTRAINT fk_receipt_book_remis_par FOREIGN KEY (remis_par) REFERENCES gid.app_user(id);
ALTER TABLE gid.receipt_book_event ADD CONSTRAINT fk_receipt_book_event_book_id FOREIGN KEY (book_id) REFERENCES gid.receipt_book(id);
ALTER TABLE gid.receipt_book_event ADD CONSTRAINT fk_receipt_book_event_user_id FOREIGN KEY (user_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.commercial_wallet ADD CONSTRAINT fk_commercial_wallet_commercial_id FOREIGN KEY (commercial_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.wallet_entry ADD CONSTRAINT fk_wallet_entry_wallet_id FOREIGN KEY (wallet_id) REFERENCES gid.commercial_wallet(id);
ALTER TABLE gid.wallet_entry ADD CONSTRAINT fk_wallet_entry_payment_id FOREIGN KEY (payment_id) REFERENCES gid.payment(id);
ALTER TABLE gid.cash_declaration ADD CONSTRAINT fk_cash_declaration_commercial_id FOREIGN KEY (commercial_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.cash_declaration_line ADD CONSTRAINT fk_cash_declaration_line_declaration_id FOREIGN KEY (declaration_id) REFERENCES gid.cash_declaration(id);
ALTER TABLE gid.cash_declaration_line ADD CONSTRAINT fk_cash_declaration_line_payment_id FOREIGN KEY (payment_id) REFERENCES gid.payment(id);
ALTER TABLE gid.cash_step ADD CONSTRAINT fk_cash_step_declaration_id FOREIGN KEY (declaration_id) REFERENCES gid.cash_declaration(id);
ALTER TABLE gid.cash_step ADD CONSTRAINT fk_cash_step_user_id FOREIGN KEY (user_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.cash_reconciliation ADD CONSTRAINT fk_cash_reconciliation_agency_id FOREIGN KEY (agency_id) REFERENCES gid.agency(id);
ALTER TABLE gid.daily_cash_close ADD CONSTRAINT fk_daily_cash_close_agency_id FOREIGN KEY (agency_id) REFERENCES gid.agency(id);
ALTER TABLE gid.daily_cash_close ADD CONSTRAINT fk_daily_cash_close_superviseur_id FOREIGN KEY (superviseur_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.work_day ADD CONSTRAINT fk_work_day_commercial_id FOREIGN KEY (commercial_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.location_ping ADD CONSTRAINT fk_location_ping_work_day_id FOREIGN KEY (work_day_id) REFERENCES gid.work_day(id);
ALTER TABLE gid.visit_plan ADD CONSTRAINT fk_visit_plan_commercial_id FOREIGN KEY (commercial_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.visit_plan ADD CONSTRAINT fk_visit_plan_client_id FOREIGN KEY (client_id) REFERENCES gid.client(id);
ALTER TABLE gid.visit ADD CONSTRAINT fk_visit_plan_id FOREIGN KEY (plan_id) REFERENCES gid.visit_plan(id);
ALTER TABLE gid.visit ADD CONSTRAINT fk_visit_client_id FOREIGN KEY (client_id) REFERENCES gid.client(id);
ALTER TABLE gid.visit ADD CONSTRAINT fk_visit_work_day_id FOREIGN KEY (work_day_id) REFERENCES gid.work_day(id);
ALTER TABLE gid.geo_charter_signature ADD CONSTRAINT fk_geo_charter_signature_commercial_id FOREIGN KEY (commercial_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.day_close ADD CONSTRAINT fk_day_close_work_day_id FOREIGN KEY (work_day_id) REFERENCES gid.work_day(id);
ALTER TABLE gid.day_close ADD CONSTRAINT fk_day_close_commercial_id FOREIGN KEY (commercial_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.day_close ADD CONSTRAINT fk_day_close_superviseur_id FOREIGN KEY (superviseur_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.alert ADD CONSTRAINT fk_alert_commercial_id FOREIGN KEY (commercial_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.alert ADD CONSTRAINT fk_alert_traite_par FOREIGN KEY (traite_par) REFERENCES gid.app_user(id);
ALTER TABLE gid.objective ADD CONSTRAINT fk_objective_commercial_id FOREIGN KEY (commercial_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.ranking_snapshot ADD CONSTRAINT fk_ranking_snapshot_commercial_id FOREIGN KEY (commercial_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.kpi_snapshot ADD CONSTRAINT fk_kpi_snapshot_agency_id FOREIGN KEY (agency_id) REFERENCES gid.agency(id);
ALTER TABLE gid.client_account ADD CONSTRAINT fk_client_account_client_id FOREIGN KEY (client_id) REFERENCES gid.client(id);
ALTER TABLE gid.notification_preference ADD CONSTRAINT fk_notification_preference_client_id FOREIGN KEY (client_id) REFERENCES gid.client(id);
ALTER TABLE gid.interest ADD CONSTRAINT fk_interest_client_id FOREIGN KEY (client_id) REFERENCES gid.client(id);
ALTER TABLE gid.interest ADD CONSTRAINT fk_interest_article_id FOREIGN KEY (article_id) REFERENCES gid.article(id);
ALTER TABLE gid.interest ADD CONSTRAINT fk_interest_commercial_id FOREIGN KEY (commercial_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.monthly_statement ADD CONSTRAINT fk_monthly_statement_client_id FOREIGN KEY (client_id) REFERENCES gid.client(id);
ALTER TABLE gid.reminder_rule ADD CONSTRAINT fk_reminder_rule_template_id FOREIGN KEY (template_id) REFERENCES gid.notification_template(id);
ALTER TABLE gid.reminder_log ADD CONSTRAINT fk_reminder_log_installment_id FOREIGN KEY (installment_id) REFERENCES gid.installment(id);
ALTER TABLE gid.reminder_log ADD CONSTRAINT fk_reminder_log_rule_id FOREIGN KEY (rule_id) REFERENCES gid.reminder_rule(id);
ALTER TABLE gid.overdue_case ADD CONSTRAINT fk_overdue_case_installment_id FOREIGN KEY (installment_id) REFERENCES gid.installment(id);
ALTER TABLE gid.overdue_case ADD CONSTRAINT fk_overdue_case_sale_id FOREIGN KEY (sale_id) REFERENCES gid.sale(id);
ALTER TABLE gid.overdue_case ADD CONSTRAINT fk_overdue_case_client_id FOREIGN KEY (client_id) REFERENCES gid.client(id);
ALTER TABLE gid.overdue_case ADD CONSTRAINT fk_overdue_case_agent_id FOREIGN KEY (agent_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.payment_promise ADD CONSTRAINT fk_payment_promise_case_id FOREIGN KEY (case_id) REFERENCES gid.overdue_case(id);
ALTER TABLE gid.penalty ADD CONSTRAINT fk_penalty_installment_id FOREIGN KEY (installment_id) REFERENCES gid.installment(id);
ALTER TABLE gid.claim ADD CONSTRAINT fk_claim_client_id FOREIGN KEY (client_id) REFERENCES gid.client(id);
ALTER TABLE gid.claim ADD CONSTRAINT fk_claim_sale_id FOREIGN KEY (sale_id) REFERENCES gid.sale(id);
ALTER TABLE gid.claim ADD CONSTRAINT fk_claim_responsable_id FOREIGN KEY (responsable_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.claim_event ADD CONSTRAINT fk_claim_event_claim_id FOREIGN KEY (claim_id) REFERENCES gid.claim(id);
ALTER TABLE gid.claim_event ADD CONSTRAINT fk_claim_event_auteur_id FOREIGN KEY (auteur_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.referral_code ADD CONSTRAINT fk_referral_code_client_id FOREIGN KEY (client_id) REFERENCES gid.client(id);
ALTER TABLE gid.referral_code ADD CONSTRAINT fk_referral_code_employee_id FOREIGN KEY (employee_id) REFERENCES gid.employee(id);
ALTER TABLE gid.referral ADD CONSTRAINT fk_referral_code_id FOREIGN KEY (code_id) REFERENCES gid.referral_code(id);
ALTER TABLE gid.referral ADD CONSTRAINT fk_referral_filleul_id FOREIGN KEY (filleul_id) REFERENCES gid.client(id);
ALTER TABLE gid.referral ADD CONSTRAINT fk_referral_declare_par_id FOREIGN KEY (declare_par_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.referral ADD CONSTRAINT fk_referral_valide_par_id FOREIGN KEY (valide_par_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.referral ADD CONSTRAINT fk_referral_sale_id FOREIGN KEY (sale_id) REFERENCES gid.sale(id);
ALTER TABLE gid.referral_reward ADD CONSTRAINT fk_referral_reward_referral_id FOREIGN KEY (referral_id) REFERENCES gid.referral(id);
ALTER TABLE gid.referral_reward ADD CONSTRAINT fk_referral_reward_client_id FOREIGN KEY (client_id) REFERENCES gid.client(id);
ALTER TABLE gid.referral_reward ADD CONSTRAINT fk_referral_reward_employee_id FOREIGN KEY (employee_id) REFERENCES gid.employee(id);
ALTER TABLE gid.referral_reward ADD CONSTRAINT fk_referral_reward_sale_id FOREIGN KEY (sale_id) REFERENCES gid.sale(id);
ALTER TABLE gid.referral_reward ADD CONSTRAINT fk_referral_reward_commission_entry_id FOREIGN KEY (commission_entry_id) REFERENCES gid.commission_entry(id);
ALTER TABLE gid.referral_reward ADD CONSTRAINT fk_referral_reward_payslip_line_id FOREIGN KEY (payslip_line_id) REFERENCES gid.payslip_line(id);
ALTER TABLE gid.referral_reward ADD CONSTRAINT fk_referral_reward_move_id FOREIGN KEY (move_id) REFERENCES gid.move(id);
ALTER TABLE gid.referral_reward ADD CONSTRAINT fk_referral_reward_seconde_validation_id FOREIGN KEY (seconde_validation_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.referral_reward ADD CONSTRAINT fk_referral_reward_valide_par_id FOREIGN KEY (valide_par_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.referral_reward_application ADD CONSTRAINT fk_referral_reward_application_reward_id FOREIGN KEY (reward_id) REFERENCES gid.referral_reward(id);
ALTER TABLE gid.referral_reward_application ADD CONSTRAINT fk_referral_reward_application_installment_id FOREIGN KEY (installment_id) REFERENCES gid.installment(id);
ALTER TABLE gid.referral_reward_application ADD CONSTRAINT fk_referral_reward_application_ledger_entry_id FOREIGN KEY (ledger_entry_id) REFERENCES gid.client_ledger_entry(id);
ALTER TABLE gid.referral_event ADD CONSTRAINT fk_referral_event_referral_id FOREIGN KEY (referral_id) REFERENCES gid.referral(id);
ALTER TABLE gid.referral_event ADD CONSTRAINT fk_referral_event_acteur_id FOREIGN KEY (acteur_id) REFERENCES gid.app_user(id);
ALTER TABLE gid.account ADD CONSTRAINT fk_account_parent_id FOREIGN KEY (parent_id) REFERENCES gid.account(id);
ALTER TABLE gid.journal ADD CONSTRAINT fk_journal_compte_defaut_id FOREIGN KEY (compte_defaut_id) REFERENCES gid.account(id);
ALTER TABLE gid.tax ADD CONSTRAINT fk_tax_compte_id FOREIGN KEY (compte_id) REFERENCES gid.account(id);
ALTER TABLE gid.period ADD CONSTRAINT fk_period_fiscal_year_id FOREIGN KEY (fiscal_year_id) REFERENCES gid.fiscal_year(id);
ALTER TABLE gid.partner ADD CONSTRAINT fk_partner_client_id FOREIGN KEY (client_id) REFERENCES gid.client(id);
ALTER TABLE gid.partner ADD CONSTRAINT fk_partner_compte_client_id FOREIGN KEY (compte_client_id) REFERENCES gid.account(id);
ALTER TABLE gid.partner ADD CONSTRAINT fk_partner_compte_fournisseur_id FOREIGN KEY (compte_fournisseur_id) REFERENCES gid.account(id);
ALTER TABLE gid.move ADD CONSTRAINT fk_move_journal_id FOREIGN KEY (journal_id) REFERENCES gid.journal(id);
ALTER TABLE gid.move ADD CONSTRAINT fk_move_period_id FOREIGN KEY (period_id) REFERENCES gid.period(id);
ALTER TABLE gid.move ADD CONSTRAINT fk_move_extourne_de_id FOREIGN KEY (extourne_de_id) REFERENCES gid.move(id);
ALTER TABLE gid.move_line ADD CONSTRAINT fk_move_line_move_id FOREIGN KEY (move_id) REFERENCES gid.move(id);
ALTER TABLE gid.move_line ADD CONSTRAINT fk_move_line_account_id FOREIGN KEY (account_id) REFERENCES gid.account(id);
ALTER TABLE gid.move_line ADD CONSTRAINT fk_move_line_partner_id FOREIGN KEY (partner_id) REFERENCES gid.partner(id);
ALTER TABLE gid.move_line ADD CONSTRAINT fk_move_line_analytic_id FOREIGN KEY (analytic_id) REFERENCES gid.analytic_account(id);
ALTER TABLE gid.move_line ADD CONSTRAINT fk_move_line_tax_id FOREIGN KEY (tax_id) REFERENCES gid.tax(id);
ALTER TABLE gid.move_line ADD CONSTRAINT fk_move_line_lettrage_id FOREIGN KEY (lettrage_id) REFERENCES gid.reconciliation(id);
ALTER TABLE gid.posting_rule ADD CONSTRAINT fk_posting_rule_journal_id FOREIGN KEY (journal_id) REFERENCES gid.journal(id);
ALTER TABLE gid.posting_rule ADD CONSTRAINT fk_posting_rule_compte_debit_id FOREIGN KEY (compte_debit_id) REFERENCES gid.account(id);
ALTER TABLE gid.posting_rule ADD CONSTRAINT fk_posting_rule_compte_credit_id FOREIGN KEY (compte_credit_id) REFERENCES gid.account(id);
ALTER TABLE gid.posting_rule ADD CONSTRAINT fk_posting_rule_family_id FOREIGN KEY (family_id) REFERENCES gid.article_family(id);
ALTER TABLE gid.invoice ADD CONSTRAINT fk_invoice_partner_id FOREIGN KEY (partner_id) REFERENCES gid.partner(id);
ALTER TABLE gid.invoice ADD CONSTRAINT fk_invoice_sale_id FOREIGN KEY (sale_id) REFERENCES gid.sale(id);
ALTER TABLE gid.invoice ADD CONSTRAINT fk_invoice_purchase_order_id FOREIGN KEY (purchase_order_id) REFERENCES gid.purchase_order(id);
ALTER TABLE gid.invoice ADD CONSTRAINT fk_invoice_goods_receipt_id FOREIGN KEY (goods_receipt_id) REFERENCES gid.goods_receipt(id);
ALTER TABLE gid.invoice ADD CONSTRAINT fk_invoice_move_id FOREIGN KEY (move_id) REFERENCES gid.move(id);
ALTER TABLE gid.invoice ADD CONSTRAINT fk_invoice_origine_id FOREIGN KEY (origine_id) REFERENCES gid.invoice(id);
ALTER TABLE gid.invoice_line ADD CONSTRAINT fk_invoice_line_invoice_id FOREIGN KEY (invoice_id) REFERENCES gid.invoice(id);
ALTER TABLE gid.invoice_line ADD CONSTRAINT fk_invoice_line_article_id FOREIGN KEY (article_id) REFERENCES gid.article(id);
ALTER TABLE gid.invoice_line ADD CONSTRAINT fk_invoice_line_tax_id FOREIGN KEY (tax_id) REFERENCES gid.tax(id);
ALTER TABLE gid.payment_batch ADD CONSTRAINT fk_payment_batch_journal_id FOREIGN KEY (journal_id) REFERENCES gid.journal(id);
ALTER TABLE gid.payment_batch_line ADD CONSTRAINT fk_payment_batch_line_batch_id FOREIGN KEY (batch_id) REFERENCES gid.payment_batch(id);
ALTER TABLE gid.payment_batch_line ADD CONSTRAINT fk_payment_batch_line_partner_id FOREIGN KEY (partner_id) REFERENCES gid.partner(id);
ALTER TABLE gid.payment_batch_line ADD CONSTRAINT fk_payment_batch_line_invoice_id FOREIGN KEY (invoice_id) REFERENCES gid.invoice(id);
ALTER TABLE gid.payment_batch_line ADD CONSTRAINT fk_payment_batch_line_payslip_id FOREIGN KEY (payslip_id) REFERENCES gid.payslip(id);
ALTER TABLE gid.reconciliation ADD CONSTRAINT fk_reconciliation_partner_id FOREIGN KEY (partner_id) REFERENCES gid.partner(id);
ALTER TABLE gid.reconciliation ADD CONSTRAINT fk_reconciliation_account_id FOREIGN KEY (account_id) REFERENCES gid.account(id);
ALTER TABLE gid.bank_account ADD CONSTRAINT fk_bank_account_journal_id FOREIGN KEY (journal_id) REFERENCES gid.journal(id);
ALTER TABLE gid.bank_statement ADD CONSTRAINT fk_bank_statement_bank_account_id FOREIGN KEY (bank_account_id) REFERENCES gid.bank_account(id);
ALTER TABLE gid.bank_line ADD CONSTRAINT fk_bank_line_statement_id FOREIGN KEY (statement_id) REFERENCES gid.bank_statement(id);
ALTER TABLE gid.bank_line ADD CONSTRAINT fk_bank_line_move_line_id FOREIGN KEY (move_line_id) REFERENCES gid.move_line(id);
ALTER TABLE gid.asset ADD CONSTRAINT fk_asset_compte_immo_id FOREIGN KEY (compte_immo_id) REFERENCES gid.account(id);
ALTER TABLE gid.asset ADD CONSTRAINT fk_asset_compte_amort_id FOREIGN KEY (compte_amort_id) REFERENCES gid.account(id);
ALTER TABLE gid.depreciation ADD CONSTRAINT fk_depreciation_asset_id FOREIGN KEY (asset_id) REFERENCES gid.asset(id);
ALTER TABLE gid.depreciation ADD CONSTRAINT fk_depreciation_move_id FOREIGN KEY (move_id) REFERENCES gid.move(id);
ALTER TABLE gid.analytic_account ADD CONSTRAINT fk_analytic_account_parent_id FOREIGN KEY (parent_id) REFERENCES gid.analytic_account(id);
ALTER TABLE gid.analytic_account ADD CONSTRAINT fk_analytic_account_agency_id FOREIGN KEY (agency_id) REFERENCES gid.agency(id);
ALTER TABLE gid.budget ADD CONSTRAINT fk_budget_fiscal_year_id FOREIGN KEY (fiscal_year_id) REFERENCES gid.fiscal_year(id);
ALTER TABLE gid.budget_line ADD CONSTRAINT fk_budget_line_budget_id FOREIGN KEY (budget_id) REFERENCES gid.budget(id);
ALTER TABLE gid.budget_line ADD CONSTRAINT fk_budget_line_account_id FOREIGN KEY (account_id) REFERENCES gid.account(id);
ALTER TABLE gid.budget_line ADD CONSTRAINT fk_budget_line_analytic_id FOREIGN KEY (analytic_id) REFERENCES gid.analytic_account(id);
ALTER TABLE gid.ocr_document ADD CONSTRAINT fk_ocr_document_invoice_id FOREIGN KEY (invoice_id) REFERENCES gid.invoice(id);
ALTER TABLE gid.org_unit ADD CONSTRAINT fk_org_unit_parent_id FOREIGN KEY (parent_id) REFERENCES gid.org_unit(id);
ALTER TABLE gid.org_unit ADD CONSTRAINT fk_org_unit_responsable_id FOREIGN KEY (responsable_id) REFERENCES gid.employee(id);
ALTER TABLE gid.org_unit ADD CONSTRAINT fk_org_unit_agency_id FOREIGN KEY (agency_id) REFERENCES gid.agency(id);
ALTER TABLE gid.position ADD CONSTRAINT fk_position_org_unit_id FOREIGN KEY (org_unit_id) REFERENCES gid.org_unit(id);
ALTER TABLE gid.employee ADD CONSTRAINT fk_employee_org_unit_id FOREIGN KEY (org_unit_id) REFERENCES gid.org_unit(id);
ALTER TABLE gid.employee ADD CONSTRAINT fk_employee_position_id FOREIGN KEY (position_id) REFERENCES gid.position(id);
ALTER TABLE gid.employee ADD CONSTRAINT fk_employee_agency_id FOREIGN KEY (agency_id) REFERENCES gid.agency(id);
ALTER TABLE gid.employee ADD CONSTRAINT fk_employee_manager_id FOREIGN KEY (manager_id) REFERENCES gid.employee(id);
ALTER TABLE gid.employment_contract ADD CONSTRAINT fk_employment_contract_employee_id FOREIGN KEY (employee_id) REFERENCES gid.employee(id);
ALTER TABLE gid.employment_contract ADD CONSTRAINT fk_employment_contract_pay_structure_id FOREIGN KEY (pay_structure_id) REFERENCES gid.pay_structure(id);
ALTER TABLE gid.career_event ADD CONSTRAINT fk_career_event_employee_id FOREIGN KEY (employee_id) REFERENCES gid.employee(id);
ALTER TABLE gid.attendance ADD CONSTRAINT fk_attendance_employee_id FOREIGN KEY (employee_id) REFERENCES gid.employee(id);
ALTER TABLE gid.attendance ADD CONSTRAINT fk_attendance_work_day_id FOREIGN KEY (work_day_id) REFERENCES gid.work_day(id);
ALTER TABLE gid.leave_balance ADD CONSTRAINT fk_leave_balance_employee_id FOREIGN KEY (employee_id) REFERENCES gid.employee(id);
ALTER TABLE gid.leave_balance ADD CONSTRAINT fk_leave_balance_leave_type_id FOREIGN KEY (leave_type_id) REFERENCES gid.leave_type(id);
ALTER TABLE gid.leave_request ADD CONSTRAINT fk_leave_request_employee_id FOREIGN KEY (employee_id) REFERENCES gid.employee(id);
ALTER TABLE gid.leave_request ADD CONSTRAINT fk_leave_request_leave_type_id FOREIGN KEY (leave_type_id) REFERENCES gid.leave_type(id);
ALTER TABLE gid.leave_request ADD CONSTRAINT fk_leave_request_approuve_par FOREIGN KEY (approuve_par) REFERENCES gid.app_user(id);
ALTER TABLE gid.expense_claim ADD CONSTRAINT fk_expense_claim_employee_id FOREIGN KEY (employee_id) REFERENCES gid.employee(id);
ALTER TABLE gid.expense_claim ADD CONSTRAINT fk_expense_claim_payslip_id FOREIGN KEY (payslip_id) REFERENCES gid.payslip(id);
ALTER TABLE gid.expense_line ADD CONSTRAINT fk_expense_line_claim_id FOREIGN KEY (claim_id) REFERENCES gid.expense_claim(id);
ALTER TABLE gid.recruitment_candidate ADD CONSTRAINT fk_recruitment_candidate_position_id FOREIGN KEY (position_id) REFERENCES gid.position(id);
ALTER TABLE gid.recruitment_candidate ADD CONSTRAINT fk_recruitment_candidate_employee_id FOREIGN KEY (employee_id) REFERENCES gid.employee(id);
ALTER TABLE gid.recruitment_stage ADD CONSTRAINT fk_recruitment_stage_candidate_id FOREIGN KEY (candidate_id) REFERENCES gid.recruitment_candidate(id);
ALTER TABLE gid.appraisal ADD CONSTRAINT fk_appraisal_employee_id FOREIGN KEY (employee_id) REFERENCES gid.employee(id);
ALTER TABLE gid.appraisal ADD CONSTRAINT fk_appraisal_evaluateur_id FOREIGN KEY (evaluateur_id) REFERENCES gid.employee(id);
ALTER TABLE gid.training_participant ADD CONSTRAINT fk_training_participant_training_id FOREIGN KEY (training_id) REFERENCES gid.training(id);
ALTER TABLE gid.training_participant ADD CONSTRAINT fk_training_participant_employee_id FOREIGN KEY (employee_id) REFERENCES gid.employee(id);
ALTER TABLE gid.pay_structure_line ADD CONSTRAINT fk_pay_structure_line_structure_id FOREIGN KEY (structure_id) REFERENCES gid.pay_structure(id);
ALTER TABLE gid.commission_entry ADD CONSTRAINT fk_commission_entry_employee_id FOREIGN KEY (employee_id) REFERENCES gid.employee(id);
ALTER TABLE gid.commission_entry ADD CONSTRAINT fk_commission_entry_sale_id FOREIGN KEY (sale_id) REFERENCES gid.sale(id);
ALTER TABLE gid.commission_entry ADD CONSTRAINT fk_commission_entry_rule_id FOREIGN KEY (rule_id) REFERENCES gid.commission_rule(id);
ALTER TABLE gid.commission_entry ADD CONSTRAINT fk_commission_entry_payslip_id FOREIGN KEY (payslip_id) REFERENCES gid.payslip(id);
ALTER TABLE gid.payroll_rule ADD CONSTRAINT fk_payroll_rule_rule_set_id FOREIGN KEY (rule_set_id) REFERENCES gid.payroll_rule_set(id);
ALTER TABLE gid.payroll_run ADD CONSTRAINT fk_payroll_run_rule_set_id FOREIGN KEY (rule_set_id) REFERENCES gid.payroll_rule_set(id);
ALTER TABLE gid.payroll_run ADD CONSTRAINT fk_payroll_run_valide_par FOREIGN KEY (valide_par) REFERENCES gid.app_user(id);
ALTER TABLE gid.payslip ADD CONSTRAINT fk_payslip_run_id FOREIGN KEY (run_id) REFERENCES gid.payroll_run(id);
ALTER TABLE gid.payslip ADD CONSTRAINT fk_payslip_employee_id FOREIGN KEY (employee_id) REFERENCES gid.employee(id);
ALTER TABLE gid.payslip ADD CONSTRAINT fk_payslip_rectifie_de_id FOREIGN KEY (rectifie_de_id) REFERENCES gid.payslip(id);
ALTER TABLE gid.payslip_line ADD CONSTRAINT fk_payslip_line_payslip_id FOREIGN KEY (payslip_id) REFERENCES gid.payslip(id);
ALTER TABLE gid.salary_payment_batch ADD CONSTRAINT fk_salary_payment_batch_run_id FOREIGN KEY (run_id) REFERENCES gid.payroll_run(id);
ALTER TABLE gid.salary_payment_batch ADD CONSTRAINT fk_salary_payment_batch_batch_id FOREIGN KEY (batch_id) REFERENCES gid.payment_batch(id);
ALTER TABLE gid.contribution_statement ADD CONSTRAINT fk_contribution_statement_run_id FOREIGN KEY (run_id) REFERENCES gid.payroll_run(id);
ALTER TABLE gid.smart_contract_instance ADD CONSTRAINT fk_smart_contract_instance_sale_id FOREIGN KEY (sale_id) REFERENCES gid.sale(id);
ALTER TABLE gid.smart_contract_instance ADD CONSTRAINT fk_smart_contract_instance_anchor_id FOREIGN KEY (anchor_id) REFERENCES gid.anchor(id);
ALTER TABLE gid.contract_event ADD CONSTRAINT fk_contract_event_instance_id FOREIGN KEY (instance_id) REFERENCES gid.smart_contract_instance(id);
ALTER TABLE gid.verification_log ADD CONSTRAINT fk_verification_log_verifie_par FOREIGN KEY (verifie_par) REFERENCES gid.app_user(id);

-- ======== Index ========
CREATE INDEX gx_agency_gps ON gid.agency USING gist (gps);
CREATE INDEX ix_app_user_agency_id ON gid.app_user (agency_id);
CREATE INDEX ix_role_permission_role_id ON gid.role_permission (role_id);
CREATE INDEX ix_role_permission_permission_id ON gid.role_permission (permission_id);
CREATE INDEX ix_user_role_user_id ON gid.user_role (user_id);
CREATE INDEX ix_user_role_role_id ON gid.user_role (role_id);
CREATE INDEX ix_user_scope_user_id ON gid.user_scope (user_id);
CREATE INDEX ix_user_scope_agency_id ON gid.user_scope (agency_id);
CREATE INDEX ix_device_user_id ON gid.device (user_id);
CREATE INDEX ix_login_attempt_device_id ON gid.login_attempt (device_id);
CREATE INDEX ix_audit_log_user_id ON gid.audit_log (user_id);
CREATE INDEX ix_audit_log_device_id ON gid.audit_log (device_id);
CREATE INDEX ix_audit_log_objet_type_objet_id ON gid.audit_log (objet_type,objet_id);
CREATE INDEX ix_recycle_bin_supprime_par ON gid.recycle_bin (supprime_par);
CREATE INDEX ix_webhook_subscription_client_id ON gid.webhook_subscription (client_id);
CREATE INDEX ix_webhook_delivery_subscription_id ON gid.webhook_delivery (subscription_id);
CREATE INDEX ix_notification_outbox_template_id ON gid.notification_outbox (template_id);
CREATE INDEX ix_article_family_parent_id ON gid.article_family (parent_id);
CREATE INDEX ix_article_family_stock_account_id ON gid.article_family (stock_account_id);
CREATE INDEX ix_article_family_id ON gid.article (family_id);
CREATE INDEX ix_article_uom_stock_id ON gid.article (uom_stock_id);
CREATE INDEX ix_article_uom_achat_id ON gid.article (uom_achat_id);
CREATE INDEX ix_article_uom_vente_id ON gid.article (uom_vente_id);
CREATE INDEX ix_article_site_id ON gid.article (site_id);
CREATE INDEX ix_article_parc_id ON gid.article (parc_id);
CREATE INDEX ix_uom_conversion_de_id ON gid.uom_conversion (de_id);
CREATE INDEX ix_uom_conversion_vers_id ON gid.uom_conversion (vers_id);
CREATE INDEX ix_uom_conversion_article_id ON gid.uom_conversion (article_id);
CREATE INDEX ix_article_variant_article_id ON gid.article_variant (article_id);
CREATE INDEX ix_bom_article_id ON gid.bom (article_id);
CREATE INDEX ix_bom_line_bom_id ON gid.bom_line (bom_id);
CREATE INDEX ix_bom_line_composant_id ON gid.bom_line (composant_id);
CREATE INDEX gx_site_polygone ON gid.site USING gist (polygone);
CREATE INDEX ix_site_responsable_id ON gid.site (responsable_id);
CREATE INDEX ix_site_agency_id ON gid.site (agency_id);
CREATE INDEX ix_parcel_site_id ON gid.parcel (site_id);
CREATE INDEX gx_parcel_polygone ON gid.parcel USING gist (polygone);
CREATE INDEX ix_parc_agency_id ON gid.parc (agency_id);
CREATE INDEX ix_parc_responsable_id ON gid.parc (responsable_id);
CREATE INDEX gx_parc_gps ON gid.parc USING gist (gps);
CREATE INDEX ix_article_document_article_id ON gid.article_document (article_id);
CREATE INDEX ix_price_list_item_price_list_id ON gid.price_list_item (price_list_id);
CREATE INDEX ix_price_list_item_article_id ON gid.price_list_item (article_id);
CREATE INDEX ix_warehouse_agency_id ON gid.warehouse (agency_id);
CREATE INDEX ix_warehouse_responsable_id ON gid.warehouse (responsable_id);
CREATE INDEX ix_location_warehouse_id ON gid.location (warehouse_id);
CREATE INDEX ix_location_parent_id ON gid.location (parent_id);
CREATE INDEX ix_stock_lot_article_id ON gid.stock_lot (article_id);
CREATE INDEX ix_stock_lot_fournisseur_id ON gid.stock_lot (fournisseur_id);
CREATE INDEX ix_stock_serial_article_id ON gid.stock_serial (article_id);
CREATE INDEX ix_stock_serial_lot_id ON gid.stock_serial (lot_id);
CREATE INDEX ix_stock_serial_location_id ON gid.stock_serial (location_id);
CREATE INDEX ix_stock_quant_article_id ON gid.stock_quant (article_id);
CREATE INDEX ix_stock_quant_lot_id ON gid.stock_quant (lot_id);
CREATE INDEX ix_stock_quant_location_id ON gid.stock_quant (location_id);
CREATE INDEX ix_stock_move_article_id ON gid.stock_move (article_id);
CREATE INDEX ix_stock_move_lot_id ON gid.stock_move (lot_id);
CREATE INDEX ix_stock_move_serial_id ON gid.stock_move (serial_id);
CREATE INDEX ix_stock_move_de_location_id ON gid.stock_move (de_location_id);
CREATE INDEX ix_stock_move_vers_location_id ON gid.stock_move (vers_location_id);
CREATE INDEX ix_stock_move_user_id ON gid.stock_move (user_id);
CREATE INDEX ix_stock_move_commercial_id ON gid.stock_move (commercial_id);
CREATE INDEX ix_stock_move_piece_type_piece_id ON gid.stock_move (piece_type,piece_id);
CREATE INDEX ix_stock_in_hand_commercial_id ON gid.stock_in_hand (commercial_id);
CREATE INDEX ix_stock_in_hand_article_id ON gid.stock_in_hand (article_id);
CREATE INDEX ix_stock_in_hand_lot_id ON gid.stock_in_hand (lot_id);
CREATE INDEX ix_stock_in_hand_serial_id ON gid.stock_in_hand (serial_id);
CREATE INDEX ix_label_print_imprime_par ON gid.label_print (imprime_par);
CREATE INDEX ix_hand_over_commercial_id ON gid.hand_over (commercial_id);
CREATE INDEX ix_hand_over_magasinier_id ON gid.hand_over (magasinier_id);
CREATE INDEX ix_hand_over_warehouse_id ON gid.hand_over (warehouse_id);
CREATE INDEX ix_hand_over_line_hand_over_id ON gid.hand_over_line (hand_over_id);
CREATE INDEX ix_hand_over_line_article_id ON gid.hand_over_line (article_id);
CREATE INDEX ix_hand_over_line_lot_id ON gid.hand_over_line (lot_id);
CREATE INDEX ix_hand_over_line_serial_id ON gid.hand_over_line (serial_id);
CREATE INDEX ix_stock_return_sale_id ON gid.stock_return (sale_id);
CREATE INDEX ix_stock_return_supplier_id ON gid.stock_return (supplier_id);
CREATE INDEX ix_stock_return_line_return_id ON gid.stock_return_line (return_id);
CREATE INDEX ix_stock_return_line_article_id ON gid.stock_return_line (article_id);
CREATE INDEX ix_stock_return_line_lot_id ON gid.stock_return_line (lot_id);
CREATE INDEX ix_stock_return_line_destination_location_id ON gid.stock_return_line (destination_location_id);
CREATE INDEX ix_transfer_de_warehouse_id ON gid.transfer (de_warehouse_id);
CREATE INDEX ix_transfer_vers_warehouse_id ON gid.transfer (vers_warehouse_id);
CREATE INDEX ix_transfer_valide_agence_par ON gid.transfer (valide_agence_par);
CREATE INDEX ix_transfer_valide_direction_par ON gid.transfer (valide_direction_par);
CREATE INDEX ix_transfer_line_transfer_id ON gid.transfer_line (transfer_id);
CREATE INDEX ix_transfer_line_article_id ON gid.transfer_line (article_id);
CREATE INDEX ix_transfer_line_lot_id ON gid.transfer_line (lot_id);
CREATE INDEX ix_transfer_line_serial_id ON gid.transfer_line (serial_id);
CREATE INDEX ix_inventory_warehouse_id ON gid.inventory (warehouse_id);
CREATE INDEX ix_inventory_compteur_id ON gid.inventory (compteur_id);
CREATE INDEX ix_inventory_valideur_id ON gid.inventory (valideur_id);
CREATE INDEX ix_inventory_line_inventory_id ON gid.inventory_line (inventory_id);
CREATE INDEX ix_inventory_line_article_id ON gid.inventory_line (article_id);
CREATE INDEX ix_inventory_line_lot_id ON gid.inventory_line (lot_id);
CREATE INDEX ix_inventory_line_location_id ON gid.inventory_line (location_id);
CREATE INDEX ix_stock_adjustment_warehouse_id ON gid.stock_adjustment (warehouse_id);
CREATE INDEX ix_stock_adjustment_inventory_id ON gid.stock_adjustment (inventory_id);
CREATE INDEX ix_stock_adjustment_propose_par ON gid.stock_adjustment (propose_par);
CREATE INDEX ix_stock_adjustment_valide_par ON gid.stock_adjustment (valide_par);
CREATE INDEX ix_stock_adjustment_line_adjustment_id ON gid.stock_adjustment_line (adjustment_id);
CREATE INDEX ix_stock_adjustment_line_article_id ON gid.stock_adjustment_line (article_id);
CREATE INDEX ix_stock_adjustment_line_lot_id ON gid.stock_adjustment_line (lot_id);
CREATE INDEX ix_stock_adjustment_line_location_id ON gid.stock_adjustment_line (location_id);
CREATE INDEX ix_consignment_warehouse_id ON gid.consignment (warehouse_id);
CREATE INDEX ix_consignment_line_consignment_id ON gid.consignment_line (consignment_id);
CREATE INDEX ix_consignment_line_article_id ON gid.consignment_line (article_id);
CREATE INDEX ix_supplier_partner_id ON gid.supplier (partner_id);
CREATE INDEX ix_supplier_score_supplier_id ON gid.supplier_score (supplier_id);
CREATE INDEX ix_reorder_rule_article_id ON gid.reorder_rule (article_id);
CREATE INDEX ix_reorder_rule_warehouse_id ON gid.reorder_rule (warehouse_id);
CREATE INDEX ix_reorder_rule_fournisseur_id ON gid.reorder_rule (fournisseur_id);
CREATE INDEX ix_purchase_request_demandeur_id ON gid.purchase_request (demandeur_id);
CREATE INDEX ix_purchase_request_warehouse_id ON gid.purchase_request (warehouse_id);
CREATE INDEX ix_purchase_request_approuvee_par ON gid.purchase_request (approuvee_par);
CREATE INDEX ix_purchase_request_line_request_id ON gid.purchase_request_line (request_id);
CREATE INDEX ix_purchase_request_line_article_id ON gid.purchase_request_line (article_id);
CREATE INDEX ix_purchase_order_supplier_id ON gid.purchase_order (supplier_id);
CREATE INDEX ix_purchase_order_request_id ON gid.purchase_order (request_id);
CREATE INDEX ix_purchase_order_warehouse_id ON gid.purchase_order (warehouse_id);
CREATE INDEX ix_purchase_order_line_order_id ON gid.purchase_order_line (order_id);
CREATE INDEX ix_purchase_order_line_article_id ON gid.purchase_order_line (article_id);
CREATE INDEX ix_goods_receipt_order_id ON gid.goods_receipt (order_id);
CREATE INDEX ix_goods_receipt_warehouse_id ON gid.goods_receipt (warehouse_id);
CREATE INDEX ix_goods_receipt_receptionnaire_id ON gid.goods_receipt (receptionnaire_id);
CREATE INDEX ix_goods_receipt_line_receipt_id ON gid.goods_receipt_line (receipt_id);
CREATE INDEX ix_goods_receipt_line_order_line_id ON gid.goods_receipt_line (order_line_id);
CREATE INDEX ix_goods_receipt_line_article_id ON gid.goods_receipt_line (article_id);
CREATE INDEX ix_goods_receipt_line_lot_id ON gid.goods_receipt_line (lot_id);
CREATE INDEX ix_goods_receipt_line_location_id ON gid.goods_receipt_line (location_id);
CREATE INDEX ix_valuation_layer_article_id ON gid.valuation_layer (article_id);
CREATE INDEX ix_valuation_layer_lot_id ON gid.valuation_layer (lot_id);
CREATE INDEX ix_valuation_layer_move_id ON gid.valuation_layer (move_id);
CREATE INDEX ix_landed_cost_receipt_id ON gid.landed_cost (receipt_id);
CREATE INDEX ix_landed_cost_line_landed_cost_id ON gid.landed_cost_line (landed_cost_id);
CREATE INDEX ix_landed_cost_line_receipt_line_id ON gid.landed_cost_line (receipt_line_id);
CREATE INDEX ix_territory_parent_id ON gid.territory (parent_id);
CREATE INDEX ix_territory_agency_id ON gid.territory (agency_id);
CREATE INDEX ix_client_telephone_norm ON gid.client (telephone_norm);
CREATE INDEX ix_client_piece_numero_norm ON gid.client (piece_numero_norm);
CREATE INDEX ix_client_territory_id ON gid.client (territory_id);
CREATE INDEX gx_client_gps ON gid.client USING gist (gps);
CREATE INDEX ix_client_commercial_id ON gid.client (commercial_id);
CREATE INDEX ix_client_agency_id ON gid.client (agency_id);
CREATE INDEX ix_client_doublon_de_id ON gid.client (doublon_de_id);
CREATE INDEX ix_client_consent_client_id ON gid.client_consent (client_id);
CREATE INDEX ix_client_biometric_consent_id ON gid.client_biometric (consent_id);
CREATE INDEX ix_client_need_client_id ON gid.client_need (client_id);
CREATE INDEX ix_census_validation_client_id ON gid.census_validation (client_id);
CREATE INDEX ix_census_validation_valideur_id ON gid.census_validation (valideur_id);
CREATE INDEX ix_census_target_commercial_id ON gid.census_target (commercial_id);
CREATE INDEX ix_counter_visit_client_id ON gid.counter_visit (client_id);
CREATE INDEX ix_counter_visit_superviseur_id ON gid.counter_visit (superviseur_id);
CREATE INDEX ix_duplicate_alert_client_id ON gid.duplicate_alert (client_id);
CREATE INDEX ix_duplicate_alert_client_existant_id ON gid.duplicate_alert (client_existant_id);
CREATE INDEX ix_client_import_batch_importe_par ON gid.client_import_batch (importe_par);
CREATE INDEX ix_client_ledger_entry_client_id ON gid.client_ledger_entry (client_id);
CREATE INDEX ix_client_ledger_entry_sale_id ON gid.client_ledger_entry (sale_id);
CREATE INDEX ix_client_ledger_entry_installment_id ON gid.client_ledger_entry (installment_id);
CREATE INDEX ix_client_ledger_entry_payment_id ON gid.client_ledger_entry (payment_id);
CREATE INDEX ix_sale_client_id ON gid.sale (client_id);
CREATE INDEX ix_sale_commercial_id ON gid.sale (commercial_id);
CREATE INDEX ix_sale_agency_id ON gid.sale (agency_id);
CREATE INDEX ix_sale_line_sale_id ON gid.sale_line (sale_id);
CREATE INDEX ix_sale_line_article_id ON gid.sale_line (article_id);
CREATE INDEX ix_sale_line_lot_id ON gid.sale_line (lot_id);
CREATE INDEX ix_sale_line_serial_id ON gid.sale_line (serial_id);
CREATE INDEX ix_installment_sale_id ON gid.installment (sale_id);
CREATE INDEX ix_reservation_article_id ON gid.reservation (article_id);
CREATE INDEX ix_reservation_sale_id ON gid.reservation (sale_id);
CREATE INDEX ix_reservation_commercial_id ON gid.reservation (commercial_id);
CREATE INDEX ix_contract_sale_id ON gid.contract (sale_id);
CREATE INDEX ix_contract_ancrage_id ON gid.contract (ancrage_id);
CREATE INDEX ix_discount_approval_sale_id ON gid.discount_approval (sale_id);
CREATE INDEX ix_discount_approval_demandeur_id ON gid.discount_approval (demandeur_id);
CREATE INDEX ix_discount_approval_valideur_id ON gid.discount_approval (valideur_id);
CREATE INDEX ix_reschedule_sale_id ON gid.reschedule (sale_id);
CREATE INDEX ix_reschedule_contract_id ON gid.reschedule (contract_id);
CREATE INDEX ix_reschedule_propose_par ON gid.reschedule (propose_par);
CREATE INDEX ix_reschedule_valide_par ON gid.reschedule (valide_par);
CREATE INDEX ix_handover_magasinier_id ON gid.handover (magasinier_id);
CREATE INDEX ix_handover_commercial_id ON gid.handover (commercial_id);
CREATE INDEX ix_termination_decide_par ON gid.termination (decide_par);
CREATE INDEX ix_payment_client_id ON gid.payment (client_id);
CREATE INDEX ix_payment_sale_id ON gid.payment (sale_id);
CREATE INDEX ix_payment_commercial_id ON gid.payment (commercial_id);
CREATE INDEX gx_payment_gps ON gid.payment USING gist (gps);
CREATE INDEX ix_payment_device_id ON gid.payment (device_id);
CREATE INDEX ix_payment_allocation_payment_id ON gid.payment_allocation (payment_id);
CREATE INDEX ix_payment_allocation_installment_id ON gid.payment_allocation (installment_id);
CREATE INDEX ix_receipt_payment_id ON gid.receipt (payment_id);
CREATE INDEX ix_receipt_book_id ON gid.receipt (book_id);
CREATE INDEX ix_mobile_money_txn_payment_id ON gid.mobile_money_txn (payment_id);
CREATE INDEX ix_reconciliation_log_txn_id ON gid.reconciliation_log (txn_id);
CREATE INDEX ix_reconciliation_log_payment_id ON gid.reconciliation_log (payment_id);
CREATE INDEX ix_reconciliation_log_par ON gid.reconciliation_log (par);
CREATE INDEX ix_receipt_book_commercial_id ON gid.receipt_book (commercial_id);
CREATE INDEX ix_receipt_book_remis_par ON gid.receipt_book (remis_par);
CREATE INDEX ix_receipt_book_event_book_id ON gid.receipt_book_event (book_id);
CREATE INDEX ix_receipt_book_event_user_id ON gid.receipt_book_event (user_id);
CREATE INDEX ix_wallet_entry_wallet_id ON gid.wallet_entry (wallet_id);
CREATE INDEX ix_wallet_entry_payment_id ON gid.wallet_entry (payment_id);
CREATE INDEX ix_cash_declaration_commercial_id ON gid.cash_declaration (commercial_id);
CREATE INDEX ix_cash_declaration_line_declaration_id ON gid.cash_declaration_line (declaration_id);
CREATE INDEX ix_cash_step_declaration_id ON gid.cash_step (declaration_id);
CREATE INDEX ix_cash_step_user_id ON gid.cash_step (user_id);
CREATE INDEX ix_cash_reconciliation_agency_id ON gid.cash_reconciliation (agency_id);
CREATE INDEX ix_daily_cash_close_agency_id ON gid.daily_cash_close (agency_id);
CREATE INDEX ix_daily_cash_close_superviseur_id ON gid.daily_cash_close (superviseur_id);
CREATE INDEX ix_work_day_commercial_id ON gid.work_day (commercial_id);
CREATE INDEX gx_work_day_gps_debut ON gid.work_day USING gist (gps_debut);
CREATE INDEX gx_work_day_gps_fin ON gid.work_day USING gist (gps_fin);
CREATE INDEX ix_location_ping_work_day_id ON gid.location_ping (work_day_id);
CREATE INDEX gx_location_ping_point ON gid.location_ping USING gist (point);
CREATE INDEX ix_visit_plan_commercial_id ON gid.visit_plan (commercial_id);
CREATE INDEX ix_visit_plan_client_id ON gid.visit_plan (client_id);
CREATE INDEX ix_visit_plan_id ON gid.visit (plan_id);
CREATE INDEX ix_visit_client_id ON gid.visit (client_id);
CREATE INDEX ix_visit_work_day_id ON gid.visit (work_day_id);
CREATE INDEX gx_visit_gps ON gid.visit USING gist (gps);
CREATE INDEX ix_geo_charter_signature_commercial_id ON gid.geo_charter_signature (commercial_id);
CREATE INDEX ix_day_close_commercial_id ON gid.day_close (commercial_id);
CREATE INDEX ix_day_close_superviseur_id ON gid.day_close (superviseur_id);
CREATE INDEX ix_alert_commercial_id ON gid.alert (commercial_id);
CREATE INDEX ix_alert_traite_par ON gid.alert (traite_par);
CREATE INDEX ix_objective_commercial_id ON gid.objective (commercial_id);
CREATE INDEX ix_ranking_snapshot_commercial_id ON gid.ranking_snapshot (commercial_id);
CREATE INDEX ix_kpi_snapshot_agency_id ON gid.kpi_snapshot (agency_id);
CREATE INDEX ix_interest_client_id ON gid.interest (client_id);
CREATE INDEX ix_interest_article_id ON gid.interest (article_id);
CREATE INDEX ix_interest_commercial_id ON gid.interest (commercial_id);
CREATE INDEX ix_monthly_statement_client_id ON gid.monthly_statement (client_id);
CREATE INDEX ix_reminder_rule_template_id ON gid.reminder_rule (template_id);
CREATE INDEX ix_reminder_log_installment_id ON gid.reminder_log (installment_id);
CREATE INDEX ix_reminder_log_rule_id ON gid.reminder_log (rule_id);
CREATE INDEX ix_overdue_case_sale_id ON gid.overdue_case (sale_id);
CREATE INDEX ix_overdue_case_client_id ON gid.overdue_case (client_id);
CREATE INDEX ix_overdue_case_agent_id ON gid.overdue_case (agent_id);
CREATE INDEX ix_payment_promise_case_id ON gid.payment_promise (case_id);
CREATE INDEX ix_penalty_installment_id ON gid.penalty (installment_id);
CREATE INDEX ix_claim_client_id ON gid.claim (client_id);
CREATE INDEX ix_claim_sale_id ON gid.claim (sale_id);
CREATE INDEX ix_claim_responsable_id ON gid.claim (responsable_id);
CREATE INDEX ix_claim_event_claim_id ON gid.claim_event (claim_id);
CREATE INDEX ix_claim_event_auteur_id ON gid.claim_event (auteur_id);
CREATE INDEX ix_referral_code_client_id ON gid.referral_code (client_id);
CREATE INDEX ix_referral_code_employee_id ON gid.referral_code (employee_id);
CREATE INDEX ix_referral_code_id ON gid.referral (code_id);
CREATE INDEX ix_referral_declare_par_id ON gid.referral (declare_par_id);
CREATE INDEX ix_referral_valide_par_id ON gid.referral (valide_par_id);
CREATE INDEX ix_referral_sale_id ON gid.referral (sale_id);
CREATE INDEX ix_referral_reward_referral_id ON gid.referral_reward (referral_id);
CREATE INDEX ix_referral_reward_client_id ON gid.referral_reward (client_id);
CREATE INDEX ix_referral_reward_employee_id ON gid.referral_reward (employee_id);
CREATE INDEX ix_referral_reward_sale_id ON gid.referral_reward (sale_id);
CREATE INDEX ix_referral_reward_commission_entry_id ON gid.referral_reward (commission_entry_id);
CREATE INDEX ix_referral_reward_payslip_line_id ON gid.referral_reward (payslip_line_id);
CREATE INDEX ix_referral_reward_move_id ON gid.referral_reward (move_id);
CREATE INDEX ix_referral_reward_seconde_validation_id ON gid.referral_reward (seconde_validation_id);
CREATE INDEX ix_referral_reward_valide_par_id ON gid.referral_reward (valide_par_id);
CREATE INDEX ix_referral_reward_application_reward_id ON gid.referral_reward_application (reward_id);
CREATE INDEX ix_referral_reward_application_installment_id ON gid.referral_reward_application (installment_id);
CREATE INDEX ix_referral_reward_application_ledger_entry_id ON gid.referral_reward_application (ledger_entry_id);
CREATE INDEX ix_referral_event_referral_id ON gid.referral_event (referral_id);
CREATE INDEX ix_referral_event_acteur_id ON gid.referral_event (acteur_id);
CREATE INDEX ix_account_parent_id ON gid.account (parent_id);
CREATE INDEX ix_journal_compte_defaut_id ON gid.journal (compte_defaut_id);
CREATE INDEX ix_tax_compte_id ON gid.tax (compte_id);
CREATE INDEX ix_period_fiscal_year_id ON gid.period (fiscal_year_id);
CREATE INDEX ix_partner_client_id ON gid.partner (client_id);
CREATE INDEX ix_partner_compte_client_id ON gid.partner (compte_client_id);
CREATE INDEX ix_partner_compte_fournisseur_id ON gid.partner (compte_fournisseur_id);
CREATE INDEX ix_move_journal_id ON gid.move (journal_id);
CREATE INDEX ix_move_period_id ON gid.move (period_id);
CREATE INDEX ix_move_extourne_de_id ON gid.move (extourne_de_id);
CREATE INDEX ix_move_line_move_id ON gid.move_line (move_id);
CREATE INDEX ix_move_line_account_id ON gid.move_line (account_id);
CREATE INDEX ix_move_line_partner_id ON gid.move_line (partner_id);
CREATE INDEX ix_move_line_analytic_id ON gid.move_line (analytic_id);
CREATE INDEX ix_move_line_tax_id ON gid.move_line (tax_id);
CREATE INDEX ix_move_line_lettrage_id ON gid.move_line (lettrage_id);
CREATE INDEX ix_posting_rule_journal_id ON gid.posting_rule (journal_id);
CREATE INDEX ix_posting_rule_compte_debit_id ON gid.posting_rule (compte_debit_id);
CREATE INDEX ix_posting_rule_compte_credit_id ON gid.posting_rule (compte_credit_id);
CREATE INDEX ix_posting_rule_family_id ON gid.posting_rule (family_id);
CREATE INDEX ix_invoice_partner_id ON gid.invoice (partner_id);
CREATE INDEX ix_invoice_sale_id ON gid.invoice (sale_id);
CREATE INDEX ix_invoice_purchase_order_id ON gid.invoice (purchase_order_id);
CREATE INDEX ix_invoice_goods_receipt_id ON gid.invoice (goods_receipt_id);
CREATE INDEX ix_invoice_move_id ON gid.invoice (move_id);
CREATE INDEX ix_invoice_origine_id ON gid.invoice (origine_id);
CREATE INDEX ix_invoice_line_invoice_id ON gid.invoice_line (invoice_id);
CREATE INDEX ix_invoice_line_article_id ON gid.invoice_line (article_id);
CREATE INDEX ix_invoice_line_tax_id ON gid.invoice_line (tax_id);
CREATE INDEX ix_payment_batch_journal_id ON gid.payment_batch (journal_id);
CREATE INDEX ix_payment_batch_line_batch_id ON gid.payment_batch_line (batch_id);
CREATE INDEX ix_payment_batch_line_partner_id ON gid.payment_batch_line (partner_id);
CREATE INDEX ix_payment_batch_line_invoice_id ON gid.payment_batch_line (invoice_id);
CREATE INDEX ix_payment_batch_line_payslip_id ON gid.payment_batch_line (payslip_id);
CREATE INDEX ix_reconciliation_partner_id ON gid.reconciliation (partner_id);
CREATE INDEX ix_reconciliation_account_id ON gid.reconciliation (account_id);
CREATE INDEX ix_bank_account_journal_id ON gid.bank_account (journal_id);
CREATE INDEX ix_bank_statement_bank_account_id ON gid.bank_statement (bank_account_id);
CREATE INDEX ix_bank_line_statement_id ON gid.bank_line (statement_id);
CREATE INDEX ix_bank_line_move_line_id ON gid.bank_line (move_line_id);
CREATE INDEX ix_asset_compte_immo_id ON gid.asset (compte_immo_id);
CREATE INDEX ix_asset_compte_amort_id ON gid.asset (compte_amort_id);
CREATE INDEX ix_depreciation_asset_id ON gid.depreciation (asset_id);
CREATE INDEX ix_depreciation_move_id ON gid.depreciation (move_id);
CREATE INDEX ix_analytic_account_parent_id ON gid.analytic_account (parent_id);
CREATE INDEX ix_analytic_account_agency_id ON gid.analytic_account (agency_id);
CREATE INDEX ix_budget_fiscal_year_id ON gid.budget (fiscal_year_id);
CREATE INDEX ix_budget_line_budget_id ON gid.budget_line (budget_id);
CREATE INDEX ix_budget_line_account_id ON gid.budget_line (account_id);
CREATE INDEX ix_budget_line_analytic_id ON gid.budget_line (analytic_id);
CREATE INDEX ix_ocr_document_invoice_id ON gid.ocr_document (invoice_id);
CREATE INDEX ix_org_unit_parent_id ON gid.org_unit (parent_id);
CREATE INDEX ix_org_unit_responsable_id ON gid.org_unit (responsable_id);
CREATE INDEX ix_org_unit_agency_id ON gid.org_unit (agency_id);
CREATE INDEX ix_position_org_unit_id ON gid.position (org_unit_id);
CREATE INDEX ix_employee_org_unit_id ON gid.employee (org_unit_id);
CREATE INDEX ix_employee_position_id ON gid.employee (position_id);
CREATE INDEX ix_employee_agency_id ON gid.employee (agency_id);
CREATE INDEX ix_employee_manager_id ON gid.employee (manager_id);
CREATE INDEX ix_employment_contract_employee_id ON gid.employment_contract (employee_id);
CREATE INDEX ix_employment_contract_pay_structure_id ON gid.employment_contract (pay_structure_id);
CREATE INDEX ix_career_event_employee_id ON gid.career_event (employee_id);
CREATE INDEX ix_attendance_employee_id ON gid.attendance (employee_id);
CREATE INDEX ix_attendance_work_day_id ON gid.attendance (work_day_id);
CREATE INDEX ix_leave_balance_employee_id ON gid.leave_balance (employee_id);
CREATE INDEX ix_leave_balance_leave_type_id ON gid.leave_balance (leave_type_id);
CREATE INDEX ix_leave_request_employee_id ON gid.leave_request (employee_id);
CREATE INDEX ix_leave_request_leave_type_id ON gid.leave_request (leave_type_id);
CREATE INDEX ix_leave_request_approuve_par ON gid.leave_request (approuve_par);
CREATE INDEX ix_expense_claim_employee_id ON gid.expense_claim (employee_id);
CREATE INDEX ix_expense_claim_payslip_id ON gid.expense_claim (payslip_id);
CREATE INDEX ix_expense_line_claim_id ON gid.expense_line (claim_id);
CREATE INDEX ix_recruitment_candidate_position_id ON gid.recruitment_candidate (position_id);
CREATE INDEX ix_recruitment_candidate_employee_id ON gid.recruitment_candidate (employee_id);
CREATE INDEX ix_recruitment_stage_candidate_id ON gid.recruitment_stage (candidate_id);
CREATE INDEX ix_appraisal_employee_id ON gid.appraisal (employee_id);
CREATE INDEX ix_appraisal_evaluateur_id ON gid.appraisal (evaluateur_id);
CREATE INDEX ix_training_participant_training_id ON gid.training_participant (training_id);
CREATE INDEX ix_training_participant_employee_id ON gid.training_participant (employee_id);
CREATE INDEX ix_pay_structure_line_structure_id ON gid.pay_structure_line (structure_id);
CREATE INDEX ix_commission_entry_employee_id ON gid.commission_entry (employee_id);
CREATE INDEX ix_commission_entry_sale_id ON gid.commission_entry (sale_id);
CREATE INDEX ix_commission_entry_rule_id ON gid.commission_entry (rule_id);
CREATE INDEX ix_commission_entry_payslip_id ON gid.commission_entry (payslip_id);
CREATE INDEX ix_payroll_rule_rule_set_id ON gid.payroll_rule (rule_set_id);
CREATE INDEX ix_payroll_run_rule_set_id ON gid.payroll_run (rule_set_id);
CREATE INDEX ix_payroll_run_valide_par ON gid.payroll_run (valide_par);
CREATE INDEX ix_payslip_run_id ON gid.payslip (run_id);
CREATE INDEX ix_payslip_employee_id ON gid.payslip (employee_id);
CREATE INDEX ix_payslip_rectifie_de_id ON gid.payslip (rectifie_de_id);
CREATE INDEX ix_payslip_line_payslip_id ON gid.payslip_line (payslip_id);
CREATE INDEX ix_salary_payment_batch_run_id ON gid.salary_payment_batch (run_id);
CREATE INDEX ix_salary_payment_batch_batch_id ON gid.salary_payment_batch (batch_id);
CREATE INDEX ix_contribution_statement_run_id ON gid.contribution_statement (run_id);
CREATE INDEX ix_smart_contract_instance_sale_id ON gid.smart_contract_instance (sale_id);
CREATE INDEX ix_smart_contract_instance_anchor_id ON gid.smart_contract_instance (anchor_id);
CREATE INDEX ix_contract_event_instance_id ON gid.contract_event (instance_id);
CREATE INDEX ix_verification_log_verifie_par ON gid.verification_log (verifie_par);

-- ======== Déclencheur de mise à jour ========
CREATE TRIGGER trg_agency_upd BEFORE UPDATE ON gid.agency FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_app_user_upd BEFORE UPDATE ON gid.app_user FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_role_upd BEFORE UPDATE ON gid.role FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_permission_upd BEFORE UPDATE ON gid.permission FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_role_permission_upd BEFORE UPDATE ON gid.role_permission FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_user_role_upd BEFORE UPDATE ON gid.user_role FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_user_scope_upd BEFORE UPDATE ON gid.user_scope FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_device_upd BEFORE UPDATE ON gid.device FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_recycle_bin_upd BEFORE UPDATE ON gid.recycle_bin FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_backup_run_upd BEFORE UPDATE ON gid.backup_run FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_idempotency_key_upd BEFORE UPDATE ON gid.idempotency_key FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_api_client_upd BEFORE UPDATE ON gid.api_client FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_webhook_subscription_upd BEFORE UPDATE ON gid.webhook_subscription FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_webhook_delivery_upd BEFORE UPDATE ON gid.webhook_delivery FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_notification_template_upd BEFORE UPDATE ON gid.notification_template FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_notification_outbox_upd BEFORE UPDATE ON gid.notification_outbox FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_article_family_upd BEFORE UPDATE ON gid.article_family FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_uom_upd BEFORE UPDATE ON gid.uom FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_article_upd BEFORE UPDATE ON gid.article FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_uom_conversion_upd BEFORE UPDATE ON gid.uom_conversion FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_article_variant_upd BEFORE UPDATE ON gid.article_variant FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_bom_upd BEFORE UPDATE ON gid.bom FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_bom_line_upd BEFORE UPDATE ON gid.bom_line FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_site_upd BEFORE UPDATE ON gid.site FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_parcel_upd BEFORE UPDATE ON gid.parcel FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_parc_upd BEFORE UPDATE ON gid.parc FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_article_document_upd BEFORE UPDATE ON gid.article_document FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_price_list_upd BEFORE UPDATE ON gid.price_list FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_price_list_item_upd BEFORE UPDATE ON gid.price_list_item FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_warehouse_upd BEFORE UPDATE ON gid.warehouse FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_location_upd BEFORE UPDATE ON gid.location FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_stock_lot_upd BEFORE UPDATE ON gid.stock_lot FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_stock_serial_upd BEFORE UPDATE ON gid.stock_serial FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_stock_quant_upd BEFORE UPDATE ON gid.stock_quant FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_stock_in_hand_upd BEFORE UPDATE ON gid.stock_in_hand FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_hand_over_upd BEFORE UPDATE ON gid.hand_over FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_hand_over_line_upd BEFORE UPDATE ON gid.hand_over_line FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_stock_return_upd BEFORE UPDATE ON gid.stock_return FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_stock_return_line_upd BEFORE UPDATE ON gid.stock_return_line FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_transfer_upd BEFORE UPDATE ON gid.transfer FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_transfer_line_upd BEFORE UPDATE ON gid.transfer_line FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_inventory_upd BEFORE UPDATE ON gid.inventory FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_inventory_line_upd BEFORE UPDATE ON gid.inventory_line FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_stock_adjustment_upd BEFORE UPDATE ON gid.stock_adjustment FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_stock_adjustment_line_upd BEFORE UPDATE ON gid.stock_adjustment_line FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_consignment_upd BEFORE UPDATE ON gid.consignment FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_consignment_line_upd BEFORE UPDATE ON gid.consignment_line FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_supplier_upd BEFORE UPDATE ON gid.supplier FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_supplier_score_upd BEFORE UPDATE ON gid.supplier_score FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_reorder_rule_upd BEFORE UPDATE ON gid.reorder_rule FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_purchase_request_upd BEFORE UPDATE ON gid.purchase_request FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_purchase_request_line_upd BEFORE UPDATE ON gid.purchase_request_line FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_purchase_order_upd BEFORE UPDATE ON gid.purchase_order FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_purchase_order_line_upd BEFORE UPDATE ON gid.purchase_order_line FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_goods_receipt_upd BEFORE UPDATE ON gid.goods_receipt FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_goods_receipt_line_upd BEFORE UPDATE ON gid.goods_receipt_line FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_landed_cost_upd BEFORE UPDATE ON gid.landed_cost FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_landed_cost_line_upd BEFORE UPDATE ON gid.landed_cost_line FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_territory_upd BEFORE UPDATE ON gid.territory FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_client_upd BEFORE UPDATE ON gid.client FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_client_consent_upd BEFORE UPDATE ON gid.client_consent FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_client_biometric_upd BEFORE UPDATE ON gid.client_biometric FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_client_card_upd BEFORE UPDATE ON gid.client_card FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_client_need_upd BEFORE UPDATE ON gid.client_need FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_census_target_upd BEFORE UPDATE ON gid.census_target FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_counter_visit_upd BEFORE UPDATE ON gid.counter_visit FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_duplicate_alert_upd BEFORE UPDATE ON gid.duplicate_alert FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_regularity_score_upd BEFORE UPDATE ON gid.regularity_score FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_client_import_batch_upd BEFORE UPDATE ON gid.client_import_batch FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_sale_upd BEFORE UPDATE ON gid.sale FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_sale_line_upd BEFORE UPDATE ON gid.sale_line FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_installment_plan_applied_upd BEFORE UPDATE ON gid.installment_plan_applied FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_installment_upd BEFORE UPDATE ON gid.installment FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_reservation_upd BEFORE UPDATE ON gid.reservation FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_contract_upd BEFORE UPDATE ON gid.contract FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_discount_approval_upd BEFORE UPDATE ON gid.discount_approval FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_reschedule_upd BEFORE UPDATE ON gid.reschedule FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_handover_upd BEFORE UPDATE ON gid.handover FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_termination_upd BEFORE UPDATE ON gid.termination FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_payment_upd BEFORE UPDATE ON gid.payment FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_payment_proof_upd BEFORE UPDATE ON gid.payment_proof FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_receipt_upd BEFORE UPDATE ON gid.receipt FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_commercial_qr_upd BEFORE UPDATE ON gid.commercial_qr FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_mobile_money_txn_upd BEFORE UPDATE ON gid.mobile_money_txn FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_receipt_book_upd BEFORE UPDATE ON gid.receipt_book FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_commercial_wallet_upd BEFORE UPDATE ON gid.commercial_wallet FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_cash_declaration_upd BEFORE UPDATE ON gid.cash_declaration FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_cash_declaration_line_upd BEFORE UPDATE ON gid.cash_declaration_line FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_cash_step_upd BEFORE UPDATE ON gid.cash_step FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_cash_reconciliation_upd BEFORE UPDATE ON gid.cash_reconciliation FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_daily_cash_close_upd BEFORE UPDATE ON gid.daily_cash_close FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_work_day_upd BEFORE UPDATE ON gid.work_day FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_visit_plan_upd BEFORE UPDATE ON gid.visit_plan FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_visit_upd BEFORE UPDATE ON gid.visit FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_geo_charter_signature_upd BEFORE UPDATE ON gid.geo_charter_signature FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_day_close_upd BEFORE UPDATE ON gid.day_close FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_alert_upd BEFORE UPDATE ON gid.alert FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_objective_upd BEFORE UPDATE ON gid.objective FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_client_account_upd BEFORE UPDATE ON gid.client_account FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_otp_challenge_upd BEFORE UPDATE ON gid.otp_challenge FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_notification_preference_upd BEFORE UPDATE ON gid.notification_preference FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_interest_upd BEFORE UPDATE ON gid.interest FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_monthly_statement_upd BEFORE UPDATE ON gid.monthly_statement FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_reminder_rule_upd BEFORE UPDATE ON gid.reminder_rule FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_overdue_case_upd BEFORE UPDATE ON gid.overdue_case FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_payment_promise_upd BEFORE UPDATE ON gid.payment_promise FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_penalty_upd BEFORE UPDATE ON gid.penalty FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_claim_upd BEFORE UPDATE ON gid.claim FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_referral_code_upd BEFORE UPDATE ON gid.referral_code FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_referral_upd BEFORE UPDATE ON gid.referral FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_referral_reward_upd BEFORE UPDATE ON gid.referral_reward FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_account_upd BEFORE UPDATE ON gid.account FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_journal_upd BEFORE UPDATE ON gid.journal FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_tax_upd BEFORE UPDATE ON gid.tax FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_fiscal_year_upd BEFORE UPDATE ON gid.fiscal_year FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_period_upd BEFORE UPDATE ON gid.period FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_partner_upd BEFORE UPDATE ON gid.partner FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_move_upd BEFORE UPDATE ON gid.move FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_move_line_upd BEFORE UPDATE ON gid.move_line FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_posting_rule_upd BEFORE UPDATE ON gid.posting_rule FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_invoice_upd BEFORE UPDATE ON gid.invoice FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_invoice_line_upd BEFORE UPDATE ON gid.invoice_line FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_payment_batch_upd BEFORE UPDATE ON gid.payment_batch FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_payment_batch_line_upd BEFORE UPDATE ON gid.payment_batch_line FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_reconciliation_upd BEFORE UPDATE ON gid.reconciliation FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_bank_account_upd BEFORE UPDATE ON gid.bank_account FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_bank_statement_upd BEFORE UPDATE ON gid.bank_statement FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_bank_line_upd BEFORE UPDATE ON gid.bank_line FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_asset_upd BEFORE UPDATE ON gid.asset FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_depreciation_upd BEFORE UPDATE ON gid.depreciation FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_analytic_account_upd BEFORE UPDATE ON gid.analytic_account FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_budget_upd BEFORE UPDATE ON gid.budget FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_budget_line_upd BEFORE UPDATE ON gid.budget_line FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_exchange_rate_upd BEFORE UPDATE ON gid.exchange_rate FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_ocr_document_upd BEFORE UPDATE ON gid.ocr_document FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_org_unit_upd BEFORE UPDATE ON gid.org_unit FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_position_upd BEFORE UPDATE ON gid.position FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_employee_upd BEFORE UPDATE ON gid.employee FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_employment_contract_upd BEFORE UPDATE ON gid.employment_contract FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_attendance_upd BEFORE UPDATE ON gid.attendance FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_leave_type_upd BEFORE UPDATE ON gid.leave_type FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_leave_balance_upd BEFORE UPDATE ON gid.leave_balance FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_leave_request_upd BEFORE UPDATE ON gid.leave_request FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_expense_claim_upd BEFORE UPDATE ON gid.expense_claim FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_expense_line_upd BEFORE UPDATE ON gid.expense_line FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_recruitment_candidate_upd BEFORE UPDATE ON gid.recruitment_candidate FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_appraisal_upd BEFORE UPDATE ON gid.appraisal FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_training_upd BEFORE UPDATE ON gid.training FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_training_participant_upd BEFORE UPDATE ON gid.training_participant FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_pay_structure_upd BEFORE UPDATE ON gid.pay_structure FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_pay_structure_line_upd BEFORE UPDATE ON gid.pay_structure_line FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_commission_rule_upd BEFORE UPDATE ON gid.commission_rule FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_commission_entry_upd BEFORE UPDATE ON gid.commission_entry FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_payroll_rule_set_upd BEFORE UPDATE ON gid.payroll_rule_set FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_payroll_rule_upd BEFORE UPDATE ON gid.payroll_rule FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_payroll_run_upd BEFORE UPDATE ON gid.payroll_run FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_payslip_upd BEFORE UPDATE ON gid.payslip FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_payslip_line_upd BEFORE UPDATE ON gid.payslip_line FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_salary_payment_batch_upd BEFORE UPDATE ON gid.salary_payment_batch FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_contribution_statement_upd BEFORE UPDATE ON gid.contribution_statement FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_anchor_upd BEFORE UPDATE ON gid.anchor FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_smart_contract_instance_upd BEFORE UPDATE ON gid.smart_contract_instance FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ======== Règles d'intégrité de la base pays ========
-- Journaux en ajout seul
CREATE OR REPLACE FUNCTION gid.forbid_update_delete() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Table % en ajout seul : % interdit', TG_TABLE_NAME, TG_OP; END $$;
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['audit_log','stock_move','payment_allocation','valuation_layer','client_ledger_entry','census_validation',
    'receipt_book_event','wallet_entry','reconciliation_log','contract_event','verification_log','referral_event','referral_reward_application']
  LOOP
    EXECUTE format('CREATE TRIGGER trg_%s_ro BEFORE UPDATE OR DELETE ON gid.%I FOR EACH ROW EXECUTE FUNCTION gid.forbid_update_delete()', t, t);
  END LOOP;
END $$;

-- Journal d'audit en chaîne de hash : chaque ligne contient le hash de la précédente
CREATE OR REPLACE FUNCTION gid.audit_chain() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE prev text;
BEGIN
  PERFORM pg_advisory_xact_lock(7001);
  SELECT hash INTO prev FROM gid.audit_log ORDER BY horodatage DESC, created_at DESC LIMIT 1;
  NEW.hash_prec := prev;
  NEW.hash := encode(digest(coalesce(prev,'') || NEW.horodatage::text || coalesce(NEW.user_id::text,'') || NEW.action || NEW.objet_type
              || coalesce(NEW.objet_id::text,'') || coalesce(NEW.avant::text,'') || coalesce(NEW.apres::text,'') || coalesce(NEW.motif,''), 'sha256'), 'hex');
  RETURN NEW;
END $$;
CREATE TRIGGER trg_audit_chain BEFORE INSERT ON gid.audit_log FOR EACH ROW EXECUTE FUNCTION gid.audit_chain();

-- Un article unique n'a qu'une réservation active
CREATE UNIQUE INDEX ux_reservation_active ON gid.reservation (article_id) WHERE statut = 'actif';
-- Un numéro de reçu physique n'est utilisé qu'une fois dans le pays
CREATE UNIQUE INDEX ux_receipt_physique ON gid.receipt (numero) WHERE type = 'physique';
CREATE UNIQUE INDEX ux_payment_recu ON gid.payment (recu_numero) WHERE recu_numero IS NOT NULL;
-- Une seule quantité par article, lot et emplacement (lot absent compris)
CREATE UNIQUE INDEX ux_stock_quant ON gid.stock_quant (article_id, coalesce(lot_id, '00000000-0000-0000-0000-000000000000'::uuid), location_id);
-- Un bulletin d'origine par salarié et par campagne ; les rectificatifs sont à part
CREATE UNIQUE INDEX ux_payslip_origine ON gid.payslip (run_id, employee_id) WHERE rectifie_de_id IS NULL;
-- Un seul contrat de travail actif par salarié
CREATE UNIQUE INDEX ux_contract_actif ON gid.employment_contract (employee_id) WHERE statut = 'actif';
-- Une seule version de contrat de vente active
CREATE UNIQUE INDEX ux_contract_vente_actif ON gid.contract (sale_id) WHERE statut = 'actif';
-- Recherche approchée des doublons de clients
CREATE INDEX tx_client_nom ON gid.client USING gin (nom gin_trgm_ops);
CREATE INDEX tx_client_tel ON gid.client USING gin (telephone_norm gin_trgm_ops);

-- Circuit à trois personnes : une même personne n'occupe pas deux étapes d'une même déclaration
CREATE OR REPLACE FUNCTION gid.cash_step_distinct() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM gid.cash_step s WHERE s.declaration_id = NEW.declaration_id AND s.user_id = NEW.user_id)
     OR EXISTS (SELECT 1 FROM gid.cash_declaration d WHERE d.id = NEW.declaration_id AND d.commercial_id = NEW.user_id) THEN
    RAISE EXCEPTION 'Séparation des tâches : cet utilisateur a déjà une étape ou est le commercial déclarant';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_cash_step_distinct BEFORE INSERT ON gid.cash_step FOR EACH ROW EXECUTE FUNCTION gid.cash_step_distinct();

-- Un versement en espèces exige une preuve (empreinte ou signature) avant la validation
CREATE OR REPLACE FUNCTION gid.payment_requires_proof() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.mode = 'especes' AND NEW.statut = 'valide'
     AND NOT EXISTS (SELECT 1 FROM gid.payment_proof p WHERE p.payment_id = NEW.id) THEN
    RAISE EXCEPTION 'Versement en espèces sans preuve du client : validation refusée';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_payment_proof BEFORE UPDATE OF statut ON gid.payment FOR EACH ROW EXECUTE FUNCTION gid.payment_requires_proof();

-- Une écriture comptable validée est équilibrée
CREATE OR REPLACE FUNCTION gid.move_balanced() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE d bigint; c bigint;
BEGIN
  IF NEW.etat = 'valide' THEN
    SELECT coalesce(sum(debit),0), coalesce(sum(credit),0) INTO d, c FROM gid.move_line WHERE move_id = NEW.id;
    IF d <> c OR d = 0 THEN RAISE EXCEPTION 'Écriture % déséquilibrée ou vide (débit %, crédit %)', NEW.numero, d, c; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_move_balanced BEFORE UPDATE OF etat ON gid.move FOR EACH ROW EXECUTE FUNCTION gid.move_balanced();
-- Une écriture validée n'est plus modifiable : correction par extourne
CREATE OR REPLACE FUNCTION gid.move_line_locked() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM gid.move m WHERE m.id = coalesce(NEW.move_id, OLD.move_id) AND m.etat <> 'brouillon') THEN
    RAISE EXCEPTION 'Écriture validée : modification interdite, passer une extourne';
  END IF;
  RETURN coalesce(NEW, OLD);
END $$;
CREATE TRIGGER trg_move_line_locked BEFORE INSERT OR UPDATE OR DELETE ON gid.move_line FOR EACH ROW EXECUTE FUNCTION gid.move_line_locked();

-- Un article ne peut être vendu ou remis que si son statut le permet (garde minimale)
CREATE OR REPLACE FUNCTION gid.article_status_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.statut = 'remis' AND NEW.statut <> 'remis' THEN RAISE EXCEPTION 'Un article remis ne change plus de statut'; END IF;
  IF OLD.statut = 'solde' AND NEW.statut NOT IN ('solde','remis') THEN RAISE EXCEPTION 'Un article soldé ne peut que passer à remis'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_article_status BEFORE UPDATE OF statut ON gid.article FOR EACH ROW EXECUTE FUNCTION gid.article_status_guard();


-- ======== Parrainage ========
-- Pas d'auto-parrainage, pas de boucle, un filleul n'a qu'un parrain (unicité de filleul_id)
CREATE OR REPLACE FUNCTION gid.referral_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE c gid.referral_code%ROWTYPE; a gid.client%ROWTYPE; b gid.client%ROWTYPE;
BEGIN
  SELECT * INTO c FROM gid.referral_code WHERE id = NEW.code_id;
  IF c.statut <> 'actif' THEN RAISE EXCEPTION 'Code de parrainage non actif'; END IF;
  IF c.expire_le IS NOT NULL AND c.expire_le < current_date THEN RAISE EXCEPTION 'Code de parrainage expiré'; END IF;
  IF c.utilisations_max IS NOT NULL AND c.nb_utilisations >= c.utilisations_max THEN RAISE EXCEPTION 'Code de parrainage épuisé'; END IF;
  IF c.client_id = NEW.filleul_id THEN RAISE EXCEPTION 'Auto-parrainage refusé'; END IF;
  SELECT * INTO b FROM gid.client WHERE id = NEW.filleul_id;
  IF c.client_id IS NOT NULL THEN
    SELECT * INTO a FROM gid.client WHERE id = c.client_id;
    IF a.telephone_norm = b.telephone_norm OR (a.piece_numero_norm IS NOT NULL AND a.piece_numero_norm = b.piece_numero_norm)
      THEN RAISE EXCEPTION 'Parrain et filleul semblent être la même personne'; END IF;
    IF EXISTS (SELECT 1 FROM gid.referral r JOIN gid.referral_code rc ON rc.id = r.code_id
               WHERE r.filleul_id = c.client_id AND rc.client_id = NEW.filleul_id AND r.statut NOT IN ('rejete','annule'))
      THEN RAISE EXCEPTION 'Boucle de parrainage refusée'; END IF;
  END IF;
  UPDATE gid.referral_code SET nb_utilisations = nb_utilisations + 1 WHERE id = c.id;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_referral_guard BEFORE INSERT ON gid.referral FOR EACH ROW EXECUTE FUNCTION gid.referral_guard();

-- Personne ne valide un parrainage dont il est le parrain
CREATE OR REPLACE FUNCTION gid.referral_validator() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE emp uuid;
BEGIN
  IF NEW.statut = 'valide' AND NEW.valide_par_id IS NULL THEN RAISE EXCEPTION 'Validation sans validateur'; END IF;
  IF NEW.valide_par_id IS NOT NULL THEN
    SELECT employee_id INTO emp FROM gid.app_user WHERE id = NEW.valide_par_id;
    IF EXISTS (SELECT 1 FROM gid.referral_code rc WHERE rc.id = NEW.code_id AND rc.employee_id IS NOT NULL AND rc.employee_id = emp)
      THEN RAISE EXCEPTION 'Un parrain ne valide pas son propre parrainage'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_referral_validator BEFORE UPDATE OF statut ON gid.referral FOR EACH ROW EXECUTE FUNCTION gid.referral_validator();

-- Une seule récompense par nature et par parrainage ; une commission ou prime n'est versée qu'une fois
CREATE UNIQUE INDEX ux_reward_unique ON gid.referral_reward (referral_id, nature, beneficiaire_type) WHERE statut <> 'annulee';

-- Une récompense ne s'applique que si elle est validée ; imputation limitée au montant de la récompense
CREATE OR REPLACE FUNCTION gid.reward_application_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE r gid.referral_reward%ROWTYPE; deja bigint;
BEGIN
  SELECT * INTO r FROM gid.referral_reward WHERE id = NEW.reward_id FOR UPDATE;
  IF r.statut NOT IN ('validee','appliquee') THEN RAISE EXCEPTION 'Récompense non validée'; END IF;
  SELECT coalesce(sum(montant),0) INTO deja FROM gid.referral_reward_application WHERE reward_id = NEW.reward_id;
  IF deja + NEW.montant > r.montant THEN RAISE EXCEPTION 'Imputation supérieure à la récompense'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_reward_application BEFORE INSERT ON gid.referral_reward_application FOR EACH ROW EXECUTE FUNCTION gid.reward_application_guard();
