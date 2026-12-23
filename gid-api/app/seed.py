"""Données de référence et de démonstration (Togo, Niger, Mali). Idempotent : peut être relancé.

- Toujours : droits (registre des écrans), rôles livrés et leur matrice par défaut.
- En développement seulement : comptes de démonstration (mot de passe « password »), agences, configuration.
"""
from datetime import UTC, datetime

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.ids import uuid7
from app.core.permissions import ACTION_LABELS, ACTIONS, SCREENS
from app.core.security import hash_password
from app.db.session import CENTRAL, databases
from app.modules import load_models

COUNTRIES = [
    {"code": "TG", "name": "Togo", "dial_code": "+228", "timezone": "Africa/Lome", "hosting": "Lomé (à confirmer)"},
    {"code": "NE", "name": "Niger", "dial_code": "+227", "timezone": "Africa/Niamey", "hosting": "Niamey (à confirmer)"},
    {"code": "ML", "name": "Mali", "dial_code": "+223", "timezone": "Africa/Bamako", "hosting": "Bamako (à confirmer)"},
]

# Modules activés par pays (le Togo a tout, le Niger et le Mali démarrent sans RH ni blockchain).
ACTIVE_MODULES = {
    "TG": None,
    "NE": {"hr", "blockchain"},
    "ML": {"hr", "blockchain", "accounting"},
}

ARTICLE_TYPES = [
    ("terrain", "Terrain", "terrain", True, False, [
        ("site", "Site / lotissement", "text", True, None), ("lot", "Numéro de lot", "text", True, None),
        ("surface_m2", "Surface (m²)", "number", True, None), ("titre", "Type de titre", "select", True,
                                                               ["Titre foncier", "Convention", "Attestation"]),
        ("parcelle", "Contour de la parcelle", "geo", False, None)]),
    ("vehicule", "Véhicule", "vehicule", True, True, [
        ("marque", "Marque", "text", True, None), ("modele", "Modèle", "text", True, None),
        ("chassis", "Numéro de châssis", "text", True, None), ("annee", "Année", "number", True, None),
        ("carte_grise", "Carte grise", "file", False, None)]),
    ("bien_durable", "Bien durable", "bien_durable", True, True, [
        ("marque", "Marque", "text", True, None), ("serie", "Numéro de série / IMEI", "text", True, None),
        ("garantie_mois", "Garantie (mois)", "number", False, None)]),
    ("bien_courant", "Bien courant", "bien_courant", False, True, [
        ("unite", "Unité de vente", "select", True, ["pièce", "carton", "sac", "litre"]),
        ("peremption", "Date de péremption", "date", False, None)]),
]

# (type, libellé, min, max, apport %, durées, fréquence, frais %) — montants en FCFA
PLANS = {
    "terrain": [("Terrain — standard", 0, 5_000_000, 3000, [12, 24, 36], "monthly", 0),
                ("Terrain — haut de gamme", 5_000_000, 50_000_000, 4000, [24, 36, 60], "monthly", 0)],
    "vehicule": [("Moto", 0, 1_500_000, 2500, [6, 12], "weekly", 500),
                 ("Voiture", 1_500_000, 30_000_000, 3500, [12, 24, 36], "monthly", 500)],
    "bien_durable": [("Petit équipement", 0, 300_000, 2000, [3, 6], "weekly", 300),
                     ("Électroménager", 300_000, 3_000_000, 2000, [6, 12], "monthly", 300)],
    "bien_courant": [("Bien courant", 0, 500_000, 1000, [2, 4, 8], "weekly", 0)],
}

THRESHOLDS = [
    ("cash.max_per_payment", 500_000, "amount", "Plafond d'espèces par versement"),
    ("discount.max_bp", 1000, "bp", "Remise maximale sans validation (10 %)"),
    ("direction.validation_amount", 10_000_000, "amount", "Seuil de validation par la direction"),
    ("stock.adjustment_second_validation", 250_000, "amount", "Ajustement de stock soumis à seconde validation"),
    ("reservation.days", 7, "days", "Durée d'une réservation sans versement"),
]

CIRCUITS = {
    "cash_payment": [{"role": "regisseur", "label": "Vérifier"}, {"role": "caissier", "label": "Recevoir"},
                     {"role": "comptable", "label": "Valider"}],
    "stock_adjustment": [{"role": "magasinier", "label": "Déclarer"}, {"role": "comptable", "label": "Valider"}],
    "discount": [{"role": "commercial", "label": "Demander"}, {"role": "superviseur", "label": "Valider"}],
}

TEMPLATES = [
    ("auth.otp", "notification", "sms", None,
     "GID : votre code de connexion est {{ code }}. Il expire dans {{ minutes }} minutes. Ne le communiquez à personne."),
    ("payment.validated", "notification", "whatsapp", None,
     "GID : votre versement de {{ montant }} du {{ date }} est validé. Reste à payer : {{ solde }}."),
    ("receipt.payment", "receipt", "pdf", None,
     "Reçu n° {{ numero }}\nClient : {{ client_nom }}\nMontant : {{ montant }}\nDate : {{ date }}\nCommercial : {{ commercial }}"),
]

AGENCIES = {
    "TG": [("LOM-C", "Agence Lomé Centre", "Lomé"), ("KAR", "Agence Kara", "Kara")],
    "NE": [("NIA-C", "Agence Niamey Centre", "Niamey")],
    "ML": [("BKO-C", "Agence Bamako Centre", "Bamako")],
}

# Comptes de démonstration (mot de passe « password ») — mêmes téléphones que l'ancien projet pour le Togo.
# Connexion aussi par e-mail : <identifiant>@gid.demo (ex. admin.tg@gid.demo). Domaine fictif, développement seulement.
DEMO_EMAIL_DOMAIN = "gid.demo"
# Compte administrateur de connexion par e-mail demandé pour le développement (identifiant, e-mail, mot de passe).
DEV_ADMIN = ("admin", "admin@gmail.com", "password123")
DEMO_USERS = {
    "TG": [
        ("client.demo", "+22890123456", "Kofi Mensah", ["client"], "LOM-C"),
        ("agent.demo", "+22890112233", "Afi Mensah", ["agent", "commercial"], "LOM-C"),
        ("comptable.tg", "+22890001122", "Kossi Amegbor", ["comptable"], "LOM-C"),
        ("superviseur.tg", "+22890003344", "Yao Atari", ["superviseur"], "LOM-C"),
        ("direction.tg", "+22890005566", "Ama Dogbe", ["direction"], None),
        ("admin.tg", "+22890007788", "Admin Togo", ["admin"], None),
        ("admin.central", "+22890009900", "Administrateur central", ["admin_central"], None),
        ("magasinier.tg", "+22890004455", "Kodjo Savi", ["magasinier"], "LOM-C"),
        ("regisseur.tg", "+22890006677", "Edem Kpodar", ["regisseur"], "LOM-C"),
        ("caissier.tg", "+22890008899", "Akouvi Lawson", ["caissier"], "LOM-C"),
    ],
    "NE": [
        ("admin.ne", "+22790007788", "Admin Niger", ["admin"], None),
        ("comptable.ne", "+22790001122", "Moussa Issoufou", ["comptable"], "NIA-C"),
        ("agent.ne", "+22790112233", "Aïchatou Hamani", ["agent", "commercial"], "NIA-C"),
    ],
    "ML": [
        ("admin.ml", "+22390007788", "Admin Mali", ["admin"], None),
        ("comptable.ml", "+22390001122", "Mariam Traoré", ["comptable"], "BKO-C"),
        ("agent.ml", "+22390112233", "Bakary Coulibaly", ["agent", "commercial"], "BKO-C"),
    ],
}


async def seed_central(s: AsyncSession) -> None:
    from app.modules.central.models import (MODULES, ArticleField, ArticleType, Company, Country, Currency,
                                            DocumentTemplate, ModuleActivation, PaymentPlan, Threshold,
                                            ValidationCircuit)
    if await s.get(Currency, "XOF") is None:
        s.add(Currency(code="XOF", name="Franc CFA (UEMOA)", minor_units=0))
        await s.flush()
    new = [c for c in COUNTRIES if await s.get(Country, c["code"]) is None]
    s.add_all(Country(currency_code="XOF", **c) for c in new)
    await s.flush()  # les pays avant les sociétés (clé étrangère)
    s.add_all(Company(country_code=c["code"], name=f"GID {c['name']}") for c in new)
    await s.flush()
    existing = {(m.country_code, m.module) for m in (await s.execute(select(ModuleActivation))).scalars()}
    for c in COUNTRIES:
        off = ACTIVE_MODULES[c["code"]] or set()
        for module in MODULES:
            if (c["code"], module) not in existing:
                s.add(ModuleActivation(country_code=c["code"], module=module, active=module not in off))
    types = {t.code: t for t in (await s.execute(select(ArticleType))).scalars()}
    for code, label, category, unique, transferable, fields in ARTICLE_TYPES:
        if code not in types:
            t = ArticleType(code=code, label=label, category=category, unique_item=unique, transferable=transferable,
                            fields=[ArticleField(key=k, label=lb, field_type=ft, required=req, options=opt, position=i)
                                    for i, (k, lb, ft, req, opt) in enumerate(fields)])
            s.add(t)
            types[code] = t
    await s.flush()
    if not (await s.execute(select(PaymentPlan.id).limit(1))).first():
        for c in COUNTRIES:
            for type_code, plans in PLANS.items():
                for label, lo, hi, down, durations, freq, fees in plans:
                    s.add(PaymentPlan(plan_key=uuid7(), version=1, article_type_id=types[type_code].id,
                                      country_code=c["code"], label=label, currency="XOF", price_min=lo, price_max=hi,
                                      min_down_payment_bp=down, durations=durations, frequency=freq, fees_bp=fees,
                                      late_penalty_bp=200))
    if not (await s.execute(select(Threshold.id).limit(1))).first():
        for c in COUNTRIES:
            for key, value, unit, label in THRESHOLDS:
                s.add(Threshold(key=key, country_code=c["code"], value=value, unit=unit, label=label))
    if not (await s.execute(select(ValidationCircuit.id).limit(1))).first():
        for c in COUNTRIES:
            for obj, steps in CIRCUITS.items():
                s.add(ValidationCircuit(country_code=c["code"], object_type=obj, steps=steps))
    if not (await s.execute(select(DocumentTemplate.id).limit(1))).first():
        for code, kind, channel, country, body in TEMPLATES:
            s.add(DocumentTemplate(code=code, kind=kind, channel=channel, country_code=country, body=body))
    await s.commit()


async def seed_country(s: AsyncSession, country: str, *, demo: bool) -> None:
    from app.modules.security.models import Agency, Permission, Role, User, UserScope
    from app.modules.security.roles import ROLES, expand

    perms = {p.code: p for p in (await s.execute(select(Permission))).scalars()}
    for code, screen in SCREENS.items():
        for action in ACTIONS:
            if f"{code}:{action}" not in perms:
                p = Permission(module=screen.module, screen=code, action=action,
                               label=f"{screen.label} — {ACTION_LABELS[action]}")
                s.add(p)
                perms[p.code] = p
    await s.flush()
    roles = {r.code: r for r in (await s.execute(select(Role))).scalars()}
    for rd in ROLES:
        wanted = [perms[c] for c in sorted(expand(rd.grants)) if c in perms]
        if rd.code not in roles:
            role = Role(code=rd.code, label=rd.label, sensitive=rd.sensitive, system=True, permissions=wanted)
            s.add(role)
            roles[rd.code] = role
        else:
            # Rôle livré : on ajoute les droits des écrans apparus depuis (nouveaux modules), sans rien retirer.
            role = roles[rd.code]
            have = {p.code for p in role.permissions}
            role.permissions.extend(p for p in wanted if p.code not in have)
    await s.flush()
    if not demo:
        await s.commit()
        return
    agencies = {a.code: a for a in (await s.execute(select(Agency))).scalars()}
    for code, name, city in AGENCIES.get(country, []):
        if code not in agencies:
            a = Agency(code=code, name=name, city=city)
            s.add(a)
            agencies[code] = a
    await s.flush()
    password = hash_password("password")
    for identifier, phone, name, role_codes, agency in DEMO_USERS.get(country, []):
        email = f"{identifier}@{DEMO_EMAIL_DOMAIN}"
        existing = (await s.execute(select(User).where(User.identifier == identifier))).scalar_one_or_none()
        if existing is not None:
            if existing.email is None:  # comptes créés avant l'ajout de l'e-mail
                existing.email = email
            continue
        user = User(identifier=identifier, phone=phone, email=email, full_name=name, password_hash=password,
                    country_code=country,
                    agency_id=agencies[agency].id if agency else None, roles=[roles[r] for r in role_codes],
                    scopes=[] if agency else [UserScope(agency_id=None)])
        s.add(user)
    if country == "TG":
        # Administrateur central joignable par e-mail : admin@gmail.com / password123 (développement seulement).
        identifier, email, secret = DEV_ADMIN
        if (await s.execute(select(User.id).where(or_(User.identifier == identifier, User.email == email)))).first() is None:
            s.add(User(identifier=identifier, email=email, phone=None, full_name="Administrateur GID",
                       password_hash=hash_password(secret), country_code=country, agency_id=None,
                       roles=[roles["admin_central"]], scopes=[UserScope(agency_id=None)]))
    await _seed_catalog(s, country)
    await _seed_stock(s, country, agencies)
    await s.commit()


async def _seed_catalog(s: AsyncSession, country: str) -> None:
    """Données de démonstration du catalogue (CAT) : unités, familles, articles multi-types."""
    from app.modules.catalog.models import Article, ArticleFamily, Uom

    uoms = {u.code: u for u in (await s.execute(select(Uom))).scalars()}
    for code, name, cat in [("PCE", "Pièce", "unite"), ("LOT", "Parcelle", "surface"), ("CRT", "Carton", "colis")]:
        if code not in uoms:
            u = Uom(code=code, name=name, category=cat)
            s.add(u)
            uoms[code] = u
    await s.flush()

    families = {f.code: f for f in (await s.execute(select(ArticleFamily))).scalars()}
    for code, name, tcode, val, exit_s in [
        ("FAM-TERRAIN", "Terrains lotis", "terrain", "standard", "libre"),
        ("FAM-MOTO", "Motos & Tricycles", "vehicule", "fifo", "fifo"),
        ("FAM-ELEC", "Électroménager & Téléphones", "bien_durable", "cmp", "fifo"),
        ("FAM-COURANT", "Biens courants", "bien_courant", "cmp", "fefo"),
    ]:
        if code not in families:
            f = ArticleFamily(code=code, name=name, article_type_code=tcode, valuation_method=val, exit_strategy=exit_s)
            s.add(f)
            families[code] = f
    await s.flush()

    articles = {a.code: a for a in (await s.execute(select(Article))).scalars()}
    demo_articles = [
        ("ART-TER-01", "Parcelle 300 m² — Zone résidentielle", "terrain", "FAM-TERRAIN", "LOT", 3_500_000, "aucun", True,
         {"site": f"Site {country}", "lot": "A-12", "surface_m2": 300, "titre": "Titre foncier"}),
        ("ART-MOTO-01", "Moto Haojue 125cc", "vehicule", "FAM-MOTO", "PCE", 680_000, "serie", True,
         {"marque": "Haojue", "modele": "HJ125", "chassis": f"CH-{country}-001", "annee": 2026}),
        ("ART-TV-01", "Téléviseur LED 43\" Smart", "bien_durable", "FAM-ELEC", "PCE", 195_000, "serie", True,
         {"marque": "Samsung", "serie": f"SN-{country}-4301", "garantie_mois": 12}),
        ("ART-SOL-01", "Kit solaire domestique 200W", "bien_durable", "FAM-ELEC", "PCE", 145_000, "lot", False,
         {"marque": "SunKing", "garantie_mois": 24}),
        ("ART-RIZ-01", "Sac de riz parfumé 50 kg", "bien_courant", "FAM-COURANT", "PCE", 32_000, "lot", False,
         {"unite": "sac", "peremption": "2027-06-30"}),
    ]
    for code, name, tcode, fam_code, uom_code, price, track, unique_item, fields in demo_articles:
        if code not in articles:
            s.add(Article(
                code=code, name=name, description=f"{name} — disponible en vente à crédit ({country})",
                article_type_code=tcode, family_id=families[fam_code].id, sale_price=price, currency="XOF",
                uom_stock_id=uoms[uom_code].id, uom_purchase_id=uoms[uom_code].id, uom_sale_id=uoms[uom_code].id,
                tracking=track, unique_item=unique_item, fields=fields,
            ))


async def _seed_stock(s: AsyncSession, country: str, agencies: dict) -> None:
    """Données de démonstration du stock (STK) : entrepôt principal, emplacements, fournisseur et stock initial."""
    from datetime import date, timedelta
    from decimal import Decimal
    from app.modules.catalog.models import Article
    from app.modules.stock.models import Location, StockLot, StockQuant, Supplier, Warehouse

    if not agencies:
        return
    first_agency = next(iter(agencies.values()))
    wh_code = f"WH-{country}-01"
    wh = (await s.execute(select(Warehouse).where(Warehouse.code == wh_code))).scalar_one_or_none()
    if wh is None:
        wh = Warehouse(agency_id=first_agency.id, code=wh_code, name=f"Entrepôt principal {country}",
                       kind="magasin", address=first_agency.city)
        s.add(wh)
        await s.flush()
    locs = {l.code: l for l in (await s.execute(select(Location).where(Location.warehouse_id == wh.id))).scalars()}
    for code, kind in [("RECEP", "reception"), ("A-01-01", "case"), ("QUAR", "quarantaine"), ("REBUT", "rebut"), ("PERTE", "perte")]:
        if code not in locs:
            loc = Location(warehouse_id=wh.id, code=code, kind=kind, qr_code=f"{wh_code}:{code}")
            s.add(loc)
            locs[code] = loc
    await s.flush()

    sup_code = f"FOUR-{country}-01"
    if (await s.execute(select(Supplier.id).where(Supplier.code == sup_code))).first() is None:
        s.add(Supplier(code=sup_code, name=f"Fournisseur Général {country}", avg_lead_days=7))

    storage_loc = locs["A-01-01"]
    articles = list((await s.execute(select(Article))).scalars())
    for art in articles:
        existing_q = (await s.execute(select(StockQuant.id).where(
            StockQuant.article_id == art.id, StockQuant.location_id == storage_loc.id
        ))).first()
        if existing_q is None:
            lot_id = None
            if art.tracking == "lot":
                lot = StockLot(article_id=art.id, number=f"LOT-{art.code}-01",
                               expiry_date=date.today() + timedelta(days=180), received_on=date.today(), status="libre")
                s.add(lot)
                await s.flush()
                lot_id = lot.id
            s.add(StockQuant(article_id=art.id, lot_id=lot_id, location_id=storage_loc.id,
                             qty_physical=Decimal("10"), qty_reserved=Decimal("0")))


async def seed() -> None:
    load_models()
    settings = get_settings()
    demo = settings.is_dev
    async with databases.session(CENTRAL) as s:
        if demo:
            await seed_central(s)
    for country in settings.countries:
        async with databases.session(country) as s:
            await seed_country(s, country, demo=demo)
    await databases.dispose()
    print(f"✔ données {'de démonstration' if demo else 'de référence'} chargées ({datetime.now(UTC):%H:%M:%S})")
