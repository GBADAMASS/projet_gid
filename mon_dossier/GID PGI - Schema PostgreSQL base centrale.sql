-- GID PGI · Schéma PostgreSQL · base CENTRALE
-- Généré à partir de la modélisation v1.0. Montants en plus petite unité (bigint), identifiants UUID.
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE SCHEMA IF NOT EXISTS central;
SET search_path = central, public;
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

-- ======== CFG · Centre de configuration (base centrale) ========
CREATE TABLE central.country (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  nom text NOT NULL,
  currency_id uuid NOT NULL,
  fuseau text NOT NULL,
  hebergement text,
  actif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE central.currency (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  nom text NOT NULL,
  decimales integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE central.company (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id uuid NOT NULL,
  nom text NOT NULL,
  forme_juridique text,
  rccm text,
  nif text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE central.central_user (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  nom text NOT NULL,
  role text NOT NULL CHECK (role IN ('admin_central', 'direction', 'auditeur')),
  mot_de_passe_hash text NOT NULL,
  double_auth boolean NOT NULL DEFAULT true,
  actif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE central.module_activation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id uuid NOT NULL,
  module text NOT NULL,
  actif boolean NOT NULL DEFAULT false,
  depuis date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (country_id,module)
);
CREATE TABLE central.article_type (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  libelle text NOT NULL,
  gere_serie boolean NOT NULL DEFAULT false,
  unique_exemplaire boolean NOT NULL DEFAULT false,
  transferable boolean NOT NULL DEFAULT true,
  retient_pieces boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE central.article_field (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_type_id uuid NOT NULL,
  cle text NOT NULL,
  libelle text NOT NULL,
  type_champ text NOT NULL CHECK (type_champ IN ('texte', 'nombre', 'date', 'liste', 'booleen', 'fichier', 'geo')),
  obligatoire boolean NOT NULL DEFAULT false,
  options jsonb,
  ordre integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (article_type_id,cle)
);
CREATE TABLE central.payment_plan (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id uuid NOT NULL,
  article_type_id uuid NOT NULL,
  nom text NOT NULL,
  prix_min bigint NOT NULL,
  prix_max bigint NOT NULL,
  apport_min_pct numeric(18,4) NOT NULL,
  duree_mois integer NOT NULL,
  frequence text NOT NULL CHECK (frequence IN ('hebdomadaire', 'mensuel', 'trimestriel')),
  frais_pct numeric(18,4),
  penalite_retard_pct numeric(18,4),
  valide_du date NOT NULL,
  valide_au date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (prix_min<=prix_max)
);
CREATE TABLE central.threshold (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id uuid NOT NULL,
  cle text NOT NULL,
  article_type_id uuid,
  valeur numeric(18,4) NOT NULL,
  unite text,
  valide_du date NOT NULL,
  valide_au date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE central.document_template (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id uuid NOT NULL,
  code text NOT NULL,
  type text NOT NULL CHECK (type IN ('recu', 'contrat', 'facture', 'bulletin', 'pv', 'sms', 'whatsapp', 'email')),
  langue text NOT NULL DEFAULT 'fr',
  corps text NOT NULL,
  version integer NOT NULL DEFAULT 1,
  actif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (country_id,code,version)
);
CREATE TABLE central.validation_circuit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id uuid NOT NULL,
  objet text NOT NULL,
  actif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (country_id,objet)
);
CREATE TABLE central.validation_circuit_step (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  circuit_id uuid NOT NULL,
  rang integer NOT NULL,
  role_code text NOT NULL,
  seuil_montant bigint,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (circuit_id,rang)
);
CREATE TABLE central.referral_rule (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id uuid NOT NULL,
  code text NOT NULL,
  profil_parrain text NOT NULL CHECK (profil_parrain IN ('client', 'employe', 'commercial')),
  beneficiaire text NOT NULL CHECK (beneficiaire IN ('parrain', 'filleul', 'les_deux')),
  nature text NOT NULL CHECK (nature IN ('remise_solde', 'remise_prix', 'avoir', 'commission', 'prime_paie')),
  calcul text NOT NULL CHECK (calcul IN ('montant_fixe', 'pct_prix_vente', 'pct_encaisse')),
  valeur numeric(18,4) NOT NULL,
  plafond_filleul bigint,
  plafond_parrain bigint,
  plafond_periode text NOT NULL DEFAULT 'sans' CHECK (plafond_periode IN ('mois', 'annee', 'sans')),
  article_type_id uuid,
  prix_min bigint,
  prix_max bigint,
  declencheur text NOT NULL DEFAULT 'apport_valide' CHECK (declencheur IN ('recensement_valide', 'apport_valide', 'premiere_echeance', 'vente_soldee')),
  validation_auto boolean NOT NULL DEFAULT false,
  nb_filleuls_max integer,
  validite_code_jours integer NOT NULL DEFAULT 90,
  cumul_remise boolean NOT NULL DEFAULT false,
  surplus text NOT NULL DEFAULT 'avoir' CHECK (surplus IN ('avoir', 'perdu')),
  valide_du date NOT NULL,
  valide_au date,
  actif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (country_id,code),
  CHECK (prix_min<=prix_max)
);
CREATE TABLE central.config_version (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id uuid,
  entite text NOT NULL,
  entite_id uuid NOT NULL,
  avant jsonb,
  apres jsonb,
  valide_du timestamptz NOT NULL,
  auteur_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE central.anchor_registry (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id uuid NOT NULL,
  objet_type text NOT NULL,
  hash text NOT NULL,
  tx_id text NOT NULL,
  ancre_le timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE central.kpi_consolidated (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id uuid NOT NULL,
  jour date NOT NULL,
  indicateur text NOT NULL,
  valeur numeric(18,4) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (country_id,jour,indicateur)
);

-- ======== Clés étrangères ========
ALTER TABLE central.country ADD CONSTRAINT fk_country_currency_id FOREIGN KEY (currency_id) REFERENCES central.currency(id);
ALTER TABLE central.company ADD CONSTRAINT fk_company_country_id FOREIGN KEY (country_id) REFERENCES central.country(id);
ALTER TABLE central.module_activation ADD CONSTRAINT fk_module_activation_country_id FOREIGN KEY (country_id) REFERENCES central.country(id);
ALTER TABLE central.article_field ADD CONSTRAINT fk_article_field_article_type_id FOREIGN KEY (article_type_id) REFERENCES central.article_type(id);
ALTER TABLE central.payment_plan ADD CONSTRAINT fk_payment_plan_country_id FOREIGN KEY (country_id) REFERENCES central.country(id);
ALTER TABLE central.payment_plan ADD CONSTRAINT fk_payment_plan_article_type_id FOREIGN KEY (article_type_id) REFERENCES central.article_type(id);
ALTER TABLE central.threshold ADD CONSTRAINT fk_threshold_country_id FOREIGN KEY (country_id) REFERENCES central.country(id);
ALTER TABLE central.threshold ADD CONSTRAINT fk_threshold_article_type_id FOREIGN KEY (article_type_id) REFERENCES central.article_type(id);
ALTER TABLE central.document_template ADD CONSTRAINT fk_document_template_country_id FOREIGN KEY (country_id) REFERENCES central.country(id);
ALTER TABLE central.validation_circuit ADD CONSTRAINT fk_validation_circuit_country_id FOREIGN KEY (country_id) REFERENCES central.country(id);
ALTER TABLE central.validation_circuit_step ADD CONSTRAINT fk_validation_circuit_step_circuit_id FOREIGN KEY (circuit_id) REFERENCES central.validation_circuit(id);
ALTER TABLE central.referral_rule ADD CONSTRAINT fk_referral_rule_country_id FOREIGN KEY (country_id) REFERENCES central.country(id);
ALTER TABLE central.referral_rule ADD CONSTRAINT fk_referral_rule_article_type_id FOREIGN KEY (article_type_id) REFERENCES central.article_type(id);
ALTER TABLE central.config_version ADD CONSTRAINT fk_config_version_country_id FOREIGN KEY (country_id) REFERENCES central.country(id);
ALTER TABLE central.config_version ADD CONSTRAINT fk_config_version_auteur_id FOREIGN KEY (auteur_id) REFERENCES central.central_user(id);
ALTER TABLE central.anchor_registry ADD CONSTRAINT fk_anchor_registry_country_id FOREIGN KEY (country_id) REFERENCES central.country(id);
ALTER TABLE central.kpi_consolidated ADD CONSTRAINT fk_kpi_consolidated_country_id FOREIGN KEY (country_id) REFERENCES central.country(id);

-- ======== Index ========
CREATE INDEX ix_country_currency_id ON central.country (currency_id);
CREATE INDEX ix_company_country_id ON central.company (country_id);
CREATE INDEX ix_module_activation_country_id ON central.module_activation (country_id);
CREATE INDEX ix_article_field_article_type_id ON central.article_field (article_type_id);
CREATE INDEX ix_payment_plan_country_id ON central.payment_plan (country_id);
CREATE INDEX ix_payment_plan_article_type_id ON central.payment_plan (article_type_id);
CREATE INDEX ix_threshold_country_id ON central.threshold (country_id);
CREATE INDEX ix_threshold_article_type_id ON central.threshold (article_type_id);
CREATE INDEX ix_document_template_country_id ON central.document_template (country_id);
CREATE INDEX ix_validation_circuit_country_id ON central.validation_circuit (country_id);
CREATE INDEX ix_validation_circuit_step_circuit_id ON central.validation_circuit_step (circuit_id);
CREATE INDEX ix_referral_rule_country_id ON central.referral_rule (country_id);
CREATE INDEX ix_referral_rule_article_type_id ON central.referral_rule (article_type_id);
CREATE INDEX ix_config_version_country_id ON central.config_version (country_id);
CREATE INDEX ix_config_version_auteur_id ON central.config_version (auteur_id);
CREATE INDEX ix_anchor_registry_country_id ON central.anchor_registry (country_id);
CREATE INDEX ix_kpi_consolidated_country_id ON central.kpi_consolidated (country_id);

-- ======== Déclencheur de mise à jour ========
CREATE TRIGGER trg_country_upd BEFORE UPDATE ON central.country FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_currency_upd BEFORE UPDATE ON central.currency FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_company_upd BEFORE UPDATE ON central.company FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_central_user_upd BEFORE UPDATE ON central.central_user FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_module_activation_upd BEFORE UPDATE ON central.module_activation FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_article_type_upd BEFORE UPDATE ON central.article_type FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_article_field_upd BEFORE UPDATE ON central.article_field FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_payment_plan_upd BEFORE UPDATE ON central.payment_plan FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_threshold_upd BEFORE UPDATE ON central.threshold FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_document_template_upd BEFORE UPDATE ON central.document_template FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_validation_circuit_upd BEFORE UPDATE ON central.validation_circuit FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_validation_circuit_step_upd BEFORE UPDATE ON central.validation_circuit_step FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_referral_rule_upd BEFORE UPDATE ON central.referral_rule FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ======== Règles d'intégrité de la base centrale ========
-- Deux plans de même durée ne se chevauchent pas pour un pays, un type, une tranche de prix et une période.
ALTER TABLE central.payment_plan ADD CONSTRAINT ex_payment_plan_no_overlap EXCLUDE USING gist (
  country_id WITH =, article_type_id WITH =, duree_mois WITH =,
  int8range(prix_min, prix_max, '[]') WITH &&,
  daterange(valide_du, valide_au, '[]') WITH &&);
-- Le centre ne contient aucune donnée opérationnelle : aucune table client, vente, versement ou stock.
-- Les journaux sont en ajout seul.
CREATE OR REPLACE FUNCTION central.forbid_update_delete() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Table % en ajout seul : % interdit', TG_TABLE_NAME, TG_OP; END $$;
CREATE TRIGGER trg_config_version_ro BEFORE UPDATE OR DELETE ON central.config_version FOR EACH ROW EXECUTE FUNCTION central.forbid_update_delete();
CREATE TRIGGER trg_anchor_registry_ro BEFORE UPDATE OR DELETE ON central.anchor_registry FOR EACH ROW EXECUTE FUNCTION central.forbid_update_delete();
