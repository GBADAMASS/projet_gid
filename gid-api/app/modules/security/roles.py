"""Rôles livrés et leur matrice de droits par défaut (modifiable ensuite par l'administrateur).

Syntaxe d'un droit : "écran:action", "écran:*" (toutes les actions), "module.*:view" (tous les écrans du module),
"*:*" (tout). Un motif précédé de « ! » retire des droits (ex. "!central.*:update").
Les codes de rôle `client` à `agent_recouvrement` sont ceux attendus par le front React (types/domain.ts).
"""
from dataclasses import dataclass, field

from app.core.permissions import ACTIONS, SCREENS


@dataclass(frozen=True)
class RoleDef:
    code: str
    label: str
    sensitive: bool = False
    grants: tuple[str, ...] = field(default_factory=tuple)


# Rôles sensibles : double authentification obligatoire (SEC-04).
ROLES: list[RoleDef] = [
    RoleDef("admin_central", "Administrateur central", True, ("*:*",)),
    # L'administrateur pays lit la configuration centrale mais seul l'administrateur central la modifie.
    RoleDef("admin", "Administrateur pays", True, ("*:*", "!central.*:create", "!central.*:update", "!central.*:validate")),
    RoleDef("direction", "Direction", True, ("*:view", "*:export", "central.consolidated:view",
                                               "stock.transfers:validate")),
    RoleDef("comptable", "Comptable", True, ("security.audit:view", "catalog.*:view", "catalog.*:export",
                                              "catalog.prices:create", "catalog.prices:update",
                                              "stock.*:view", "stock.*:export", "stock.inventories:validate",
                                              "stock.adjustments:validate", "stock.purchases:validate",
                                              "stock.valuation:create", "blockchain.anchors:view",
                                              "blockchain.anchors:export", "blockchain.verify:view",
                                              "cpt.*:view", "cpt.*:create", "cpt.*:update", "cpt.*:export",
                                              "enc.*:view", "enc.payments:validate", "rec.*:view")),
    RoleDef("regisseur", "Régisseur", True),
    RoleDef("caissier", "Caissier", True, ("enc.*:view", "enc.payments:create", "enc.payments:validate")),
    RoleDef("rh", "Ressources humaines", True, ("rh.*:view", "rh.*:create", "rh.*:update", "rh.*:validate",
                                                 "rh.*:export")),
    RoleDef("superviseur", "Superviseur", False, ("security.devices:view", "security.devices:update", "catalog.*:view",
                                                  "stock.*:view", "stock.transfers:validate",
                                                  "supervision.*:view", "supervision.closing:validate",
                                                  "supervision.visits:create", "supervision.alerts:update",
                                                  "supervision.dashboard:create", "portal.interests:view",
                                                  "blockchain.anchors:view", "blockchain.verify:view",
                                                  "blockchain.contracts:view",
                                                  "cli.census:view", "cli.census:validate", "vte.contracts:view", "vte.contracts:validate",
                                                  "enc.*:view", "enc.payments:validate", "rec.*:view",
                                                  "rec.overdue_cases:update", "rec.payment_promises:create")),
    RoleDef("auditeur", "Auditeur", False, ("security.audit:view", "security.audit:export", "catalog.*:view",
                                            "stock.*:view", "supervision.*:view")),
    RoleDef("agent", "Agent commercial", False, ("catalog.articles:view", "catalog.families:view",
                                                 "catalog.sites:view", "catalog.prices:view",
                                                 "stock.levels:view", "stock.handovers:view", "stock.handovers:update",
                                                 "supervision.workdays:create", "supervision.workdays:view",
                                                 "supervision.tracking:create", "supervision.visits:create",
                                                 "supervision.visits:view", "supervision.closing:create",
                                                 "portal.interests:view", "cli.clients:create", "cli.clients:view",
                                                 "vte.contracts:create", "vte.installments:view",
                                                 "enc.payments:create", "enc.payments:view")),
    RoleDef("commercial", "Commercial", False, ("catalog.articles:view", "catalog.families:view",
                                                "catalog.sites:view", "catalog.prices:view",
                                                "stock.levels:view", "stock.handovers:view", "stock.handovers:update",
                                                "supervision.workdays:create", "supervision.workdays:view",
                                                "supervision.tracking:create", "supervision.visits:create",
                                                "supervision.visits:view", "supervision.closing:create",
                                                "portal.interests:view", "cli.clients:create", "cli.clients:view",
                                                "vte.contracts:create", "vte.installments:view",
                                                 "enc.payments:create", "enc.payments:view")),
    RoleDef("magasinier", "Magasinier", False, ("catalog.*:view", "catalog.articles:create", "catalog.articles:update",
                                                "catalog.sites:create", "catalog.sites:update",
                                                "stock.*:view", "stock.*:create", "stock.*:update",
                                                "stock.movements:validate", "stock.purchases:validate")),
    RoleDef("livreur", "Livreur", False, ("catalog.articles:view",)),
    RoleDef("agent_recouvrement", "Agent de recouvrement", False, ("catalog.articles:view", "supervision.visits:view",
                                                                  "cli.ledger:view", "vte.collection:update",
                                                                  "rec.*:view", "rec.overdue_cases:update",
                                                                  "rec.payment_promises:create", "rec.payment_promises:update",
                                                                  "rec.claims:create", "enc.payments:create", "enc.payments:view")),
    RoleDef("client", "Client", False, ("catalog.articles:view", "catalog.families:view", "catalog.prices:view",
                                        "portal.*:view", "portal.profile:update", "portal.interests:create",
                                        "portal.statements:create", "cli.clients:view", "cli.ledger:view",
                                        "vte.installments:view", "vte.payments:view")),
]

# Ordre de priorité pour le « rôle principal » renvoyé au front (un seul rôle par écran d'accueil).
PRIMARY_ORDER = [r.code for r in ROLES]


def expand(grants: tuple[str, ...]) -> set[str]:
    """Transforme les motifs en liste de droits concrets selon le registre actuel."""
    out: set[str] = set()
    for grant in sorted(grants, key=lambda g: g.startswith("!")):  # ajouts d'abord, retraits ensuite
        negative = grant.startswith("!")
        screen_pat, _, action_pat = grant.lstrip("!").partition(":")
        actions = ACTIONS if action_pat == "*" else (action_pat,)
        for code in SCREENS:
            if screen_pat == "*" or screen_pat == code or (screen_pat.endswith(".*") and code.startswith(screen_pat[:-1])):
                codes = {f"{code}:{a}" for a in actions}
                out = out - codes if negative else out | codes
    return out


def primary_role(codes: list[str]) -> str:
    for code in PRIMARY_ORDER:
        if code in codes:
            return code
    return codes[0] if codes else "client"


# Le front React ne connaît pas encore les rôles ajoutés par le PGI : on lui donne l'écran d'accueil le plus proche.
FRONT_ROLE = {"admin_central": "admin", "regisseur": "comptable", "caissier": "comptable", "rh": "direction",
              "auditeur": "direction"}


def front_role(codes: list[str]) -> str:
    role = primary_role(codes)
    return FRONT_ROLE.get(role, role)
