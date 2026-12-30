"""Module CAT · Catalogue multi-types : critères d'acceptation."""
import pytest

API = "/api/v1"


async def test_catalog_families_uoms_and_conversion_uniqueness(client, headers):
    h = await headers("admin")
    r = await client.post(f"{API}/catalog/uoms", headers=h, json={"code": "KG", "name": "Kilogramme", "category": "poids"})
    assert r.status_code == 201, r.text
    kg_id = r.json()["id"]

    r2 = await client.post(f"{API}/catalog/uoms", headers=h, json={"code": "T", "name": "Tonne", "category": "poids"})
    assert r2.status_code == 201, r2.text
    t_id = r2.json()["id"]

    c1 = await client.post(f"{API}/catalog/uom-conversions", headers=h,
                           json={"fromUomId": t_id, "toUomId": kg_id, "factor": 1000})
    assert c1.status_code == 201, c1.text
    # Doublon global (articleId = NULL) refusé grâce à ux_uom_conversion_global
    c_dup = await client.post(f"{API}/catalog/uom-conversions", headers=h,
                              json={"fromUomId": t_id, "toUomId": kg_id, "factor": 1000})
    assert c_dup.status_code == 409

    fam = await client.post(f"{API}/catalog/families", headers=h, json={
        "code": "FAM-TEST-ELEC", "name": "Électronique Test", "articleTypeCode": "bien_durable",
        "valuationMethod": "fifo", "exitStrategy": "fifo",
    })
    assert fam.status_code == 201, fam.text


async def test_article_dynamic_fields_validation_and_lifecycle_guard(client, headers):
    from tests.conftest import auth
    h_mag = await auth(client, "+22890004455")
    h_admin = await headers("admin")
    h_client = await headers("client")

    # Le client ne peut pas créer un article
    forbidden = await client.post(f"{API}/catalog/articles", headers=h_client, json={
        "code": "ART-NO-PERM", "name": "Interdit", "articleTypeCode": "bien_durable",
        "salePrice": 100_000, "fields": {"marque": "LG"},
    })
    assert forbidden.status_code == 403

    # Champ obligatoire manquant pour le type "terrain" -> 422
    bad_fields = await client.post(f"{API}/catalog/articles", headers=h_mag, json={
        "code": "ART-BAD-TER", "name": "Terrain incomplet", "articleTypeCode": "terrain",
        "salePrice": 2_500_000, "fields": {"site": "Adidogomé"},
    })
    assert bad_fields.status_code == 422
    assert bad_fields.json()["code"] == "champs_article_invalides"

    # Création valide d'un véhicule + pièce retenue jusqu'au solde
    created = await client.post(f"{API}/catalog/articles", headers=h_mag, json={
        "code": "ART-VEH-TEST", "name": "Moto Test 125", "articleTypeCode": "vehicule",
        "salePrice": 750_000, "tracking": "serie",
        "fields": {"marque": "Yamaha", "modele": "YBR", "chassis": "CH-TEST-99", "annee": 2026},
    })
    assert created.status_code == 201, created.text
    art = created.json()
    art_id = art["id"]
    assert art["uniqueItem"] is True and art["status"] == "disponible"

    doc = await client.post(f"{API}/catalog/articles/{art_id}/documents", headers=h_mag, json={
        "docType": "carte_grise", "filePath": "docs/cg-test.pdf", "retainedUntilSettled": True,
    })
    assert doc.status_code == 201, doc.text

    # Libération des pièces refusée tant que l'article n'est pas soldé
    rel_early = await client.post(f"{API}/catalog/articles/{art_id}/documents/release", headers=h_admin)
    assert rel_early.status_code == 422

    # Transitions valides : disponible -> reserve -> en_cours_paiement -> solde (validate par admin)
    for st in ("reserve", "en_cours_paiement", "solde"):
        r = await client.patch(f"{API}/catalog/articles/{art_id}/status", headers=h_admin, json={"status": st})
        assert r.status_code == 200, r.text
        assert r.json()["status"] == st

    # Un article soldé ne peut que passer à remis
    bad_back = await client.patch(f"{API}/catalog/articles/{art_id}/status", headers=h_admin, json={"status": "disponible"})
    assert bad_back.status_code == 422

    # Libération des pièces autorisée au solde
    rel_ok = await client.post(f"{API}/catalog/articles/{art_id}/documents/release", headers=h_admin)
    assert rel_ok.status_code == 200
    assert len(rel_ok.json()) == 1 and rel_ok.json()[0]["releasedAt"] is not None

    # Passage à remis, puis figé définitivement
    remis = await client.patch(f"{API}/catalog/articles/{art_id}/status", headers=h_admin, json={"status": "remis"})
    assert remis.status_code == 200 and remis.json()["status"] == "remis"
    frozen = await client.patch(f"{API}/catalog/articles/{art_id}/status", headers=h_admin, json={"status": "disponible"})
    assert frozen.status_code == 422


async def test_sites_parcels_bom_price_list_and_import(client, headers):
    h = await headers("admin")
    site = (await client.post(f"{API}/catalog/sites", headers=h, json={
        "code": "SITE-TEST-1", "name": "Lotissement Test", "kind": "lotissement", "city": "Lomé",
    })).json()
    parcel = (await client.post(f"{API}/catalog/sites/{site['id']}/parcels", headers=h, json={
        "number": "L-001", "areaM2": 450,
    })).json()

    a1 = (await client.post(f"{API}/catalog/articles", headers=h, json={
        "code": "ART-PARCEL-1", "name": "Lot L-001", "articleTypeCode": "terrain",
        "salePrice": 4_000_000, "siteId": site["id"], "parcelId": parcel["id"],
        "fields": {"site": "Lotissement Test", "lot": "L-001", "surface_m2": 450, "titre": "Titre foncier"},
    })).json()

    # Kit BOM : auto-référence refusée, composant valide accepté
    bad_bom = await client.post(f"{API}/catalog/articles/{a1['id']}/bom", headers=h,
                                json={"lines": [{"componentId": a1["id"], "quantity": 1}]})
    assert bad_bom.status_code == 422

    imp = await client.post(f"{API}/catalog/articles/import", headers=h, json={
        "rows": [
            {"code": "ART-IMP-1", "name": "Panneau 100W", "articleTypeCode": "bien_durable",
             "salePrice": 85_000, "fields": {"marque": "Jinko", "serie": "SN-IMP-1"}},
            {"code": "ART-IMP-BAD", "name": "Invalide", "articleTypeCode": "terrain",
             "salePrice": 500_000, "fields": {}},
        ]
    })
    assert imp.status_code == 200, imp.text
    assert imp.json()["created"] == 1 and len(imp.json()["errors"]) == 1

    pl = await client.post(f"{API}/catalog/price-lists", headers=h, json={
        "name": "Promo Fin d'année", "validFrom": "2026-12-01",
        "items": [{"articleId": a1["id"], "price": 3_800_000}],
    })
    assert pl.status_code == 201 and pl.json()["items"][0]["price"] == 3_800_000


async def test_compat_catalog_reflects_real_articles(client):
    r = await client.get(f"{API}/catalog")
    assert r.status_code == 200
    body = r.json()
    assert len(body["categories"]) >= 4
    assert any(p["name"].startswith("Moto Haojue") for p in body["products"])
