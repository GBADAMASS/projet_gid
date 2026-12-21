from app.core.permissions import register

register("central", {
    "central.countries": "Pays, sociétés et devises",
    "central.modules": "Modules activés par pays",
    "central.article_types": "Types d'article et champs",
    "central.payment_plans": "Plans d'échelonnement",
    "central.thresholds": "Seuils et plafonds",
    "central.documents": "Modèles de documents et notifications",
    "central.circuits": "Circuits de validation",
    "central.secrets": "Secrets d'intégration (webhook, SMS, WhatsApp, e-mail)",
    "central.consolidated": "Vue consolidée des trois pays",
})
