from app.core.permissions import register

register("cpt", {
    "cpt.accounts": "Plan comptable",
    "cpt.journals": "Journaux comptables",
    "cpt.taxes": "Taxes (TVA, retenues)",
    "cpt.fiscal_years": "Exercices fiscaux",
    "cpt.periods": "Périodes comptables",
    "cpt.partners": "Tiers (clients, fournisseurs, salariés)",
    "cpt.moves": "Écritures comptables",
    "cpt.invoices": "Factures clients/fournisseurs",
    "cpt.payment_batches": "Lots de paiement",
    "cpt.bank_accounts": "Comptes bancaires",
    "cpt.assets": "Immobilisations",
    "cpt.budgets": "Budgets",
    "cpt.exchange_rates": "Taux de change",
})
