"""Module STK · Stock, magasins et stock avancé : critères d'acceptation."""
from datetime import date, timedelta
from uuid import uuid4

import pytest

API = "/api/v1"


async def test_stock_procurement_qc_fefo_and_three_way_match(client, headers):
    from tests.conftest import auth
    h_admin = await headers("admin")
    h_mag = await auth(client, "+22890004455")
    h_compta = await headers("comptable")

    # Récupère entrepôt, emplacements, et crée un article FEFO + fournisseur
    wh = (await client.get(f"{API}/stock/warehouses", headers=h_mag)).json()[0]
    locs = (await client.get(f"{API}/stock/warehouses/{wh['id']}/locations", headers=h_mag)).json()
    storage = next(l for l in locs if l["code"] == "A-01-01")
    fam = next(f for f in (await client.get(f"{API}/catalog/families", headers=h_mag)).json()
               if f["exitStrategy"] == "fefo")

    art = (await client.post(f"{API}/catalog/articles", headers=h_admin, json={
        "code": "ART-FEFO-TEST", "name": "Article FEFO Test", "articleTypeCode": "bien_courant",
        "familyId": fam["id"], "salePrice": 10_000, "tracking": "lot",
        "fields": {"unite": "pièce"},
    })).json()
    sup = (await client.post(f"{API}/stock/suppliers", headers=h_mag, json={
        "code": "SUP-FEFO-1", "name": "Fournisseur FEFO", "avgLeadDays": 5,
    })).json()

    po = (await client.post(f"{API}/stock/purchase-orders", headers=h_mag, json={
        "supplierId": sup["id"], "warehouseId": wh["id"],
        "lines": [{"articleId": art["id"], "quantity": 5, "unitPrice": 6_000}],
    })).json()

    # Réception avec 2 lots à dates de péremption différentes
    gr = (await client.post(f"{API}/stock/receipts", headers=h_mag, json={
        "orderId": po["id"], "warehouseId": wh["id"], "deliveryNote": "BL-001",
        "lines": [
            {"articleId": art["id"], "lotNumber": "LOT-TARD",
             "expiryDate": (date.today() + timedelta(days=90)).isoformat(), "quantity": 3, "locationId": storage["id"]},
            {"articleId": art["id"], "lotNumber": "LOT-TOT",
             "expiryDate": (date.today() + timedelta(days=10)).isoformat(), "quantity": 2, "locationId": storage["id"]},
        ],
    })).json()
    assert gr["status"] == "controle" and len(gr["lines"]) == 2
    lots = (await client.get(f"{API}/stock/lots", headers=h_mag, params={"article_id": art["id"]})).json()
    lot_tard = next(l for l in lots if l["number"] == "LOT-TARD")
    lot_tot = next(l for l in lots if l["number"] == "LOT-TOT")
    line_tard = next(l for l in gr["lines"] if l["lotId"] == lot_tard["id"])
    line_tot = next(l for l in gr["lines"] if l["lotId"] == lot_tot["id"])

    # Accepte les deux lots au contrôle qualité
    for line in (line_tard, line_tot):
        qc = await client.post(f"{API}/stock/receipts/{gr['id']}/qc", headers=h_compta,
                               json={"lineId": line["id"], "decision": "accepte"})
        assert qc.status_code == 200, qc.text

    # Sortie FEFO : tenter de prélever LOT-TARD avant LOT-TOT est refusé !
    bad_fefo = await client.post(f"{API}/stock/prepare-exit", headers=h_mag, json={
        "articleId": art["id"], "warehouseId": wh["id"], "quantity": 1, "lotId": lot_tard["id"],
    })
    assert bad_fefo.status_code == 422
    assert bad_fefo.json()["code"] == "lot_non_conforme_fifo_fefo"

    # Prélèvement conforme (sans lot imposé ou avec LOT-TOT) -> succès
    ok_fefo = await client.post(f"{API}/stock/prepare-exit", headers=h_mag, json={
        "articleId": art["id"], "warehouseId": wh["id"], "quantity": 1, "lotId": lot_tot["id"],
    })
    assert ok_fefo.status_code == 200, ok_fefo.text

    # Rapprochement 3 pièces : bloqué en cas d'écart, accepté quand conforme
    bad_match = await client.post(f"{API}/stock/three-way-match", headers=h_compta, json={
        "orderId": po["id"], "receiptId": gr["id"], "invoiceAmount": 30_000, "invoiceQtyTotal": 4,
    })
    assert bad_match.status_code == 422 and bad_match.json()["code"] == "ecart_rapprochement"

    ok_match = await client.post(f"{API}/stock/three-way-match", headers=h_compta, json={
        "orderId": po["id"], "receiptId": gr["id"], "invoiceAmount": 30_000, "invoiceQtyTotal": 5,
    })
    assert ok_match.status_code == 200 and ok_match.json()["matched"] is True


async def test_stock_adjustments_separation_and_blind_inventory(client, headers):
    from tests.conftest import auth
    h_admin = await headers("admin")
    h_mag = await auth(client, "+22890004455")
    h_compta = await headers("comptable")

    wh = (await client.get(f"{API}/stock/warehouses", headers=h_mag)).json()[0]
    locs = (await client.get(f"{API}/stock/warehouses/{wh['id']}/locations", headers=h_mag)).json()
    storage = next(l for l in locs if l["code"] == "A-01-01")
    art = (await client.get(f"{API}/catalog/articles", headers=h_admin, params={"q": "ART-TER-01"})).json()["items"][0]

    # Ajustement au-dessus du seuil (250 000 FCFA) -> reste en statut "propose"
    adj = (await client.post(f"{API}/stock/adjustments", headers=h_mag, json={
        "warehouseId": wh["id"], "kind": "casse", "reason": "Chute palette", "amount": 300_000,
        "lines": [{"articleId": art["id"], "locationId": storage["id"], "quantity": 1}],
    }))
    assert adj.status_code == 201, adj.text
    adj_data = adj.json()
    assert adj_data["thresholdExceeded"] is True and adj_data["status"] == "propose"

    # Le proposeur ne peut pas se valider lui-même (séparation des tâches)
    self_val = await client.post(f"{API}/stock/adjustments/{adj_data['id']}/decide", headers=h_mag,
                                 json={"approve": True, "reason": "Auto-validation"})
    assert self_val.status_code in (403, 422)

    # Le comptable valide avec motif
    ok_val = await client.post(f"{API}/stock/adjustments/{adj_data['id']}/decide", headers=h_compta,
                               json={"approve": True, "reason": "Constat visé"})
    assert ok_val.status_code == 200 and ok_val.json()["status"] == "valide"

    # Inventaire à l'aveugle : compteur != valideur
    inv = (await client.post(f"{API}/stock/inventories", headers=h_mag,
                             json={"warehouseId": wh["id"], "kind": "tournant"})).json()
    counted = await client.post(f"{API}/stock/inventories/{inv['id']}/count", headers=h_mag, json={
        "lines": [{"articleId": art["id"], "locationId": storage["id"], "qtyCounted": 9}],
    })
    assert counted.status_code == 200

    same_val = await client.post(f"{API}/stock/inventories/{inv['id']}/validate", headers=h_mag,
                                 json={"reason": "Validation"})
    assert same_val.status_code in (403, 422)

    compta_val = await client.post(f"{API}/stock/inventories/{inv['id']}/validate", headers=h_compta,
                                   json={"reason": "Écart validé après recomptage"})
    assert compta_val.status_code == 200 and compta_val.json()["status"] == "clos"


async def test_handover_reservation_and_inter_country_transfer(client, headers):
    from tests.conftest import auth
    h_admin = await headers("admin")
    h_mag = await auth(client, "+22890004455")
    h_agent = await headers("agent")
    h_dir = await headers("direction")

    wh = (await client.get(f"{API}/stock/warehouses", headers=h_mag)).json()[0]
    art_id = (await client.get(f"{API}/catalog/articles", headers=h_admin, params={"q": "ART-TER-01"})).json()["items"][0]["id"]
    me_agent = (await client.get(f"{API}/auth/me", headers=h_agent)).json()["user"]

    # Réservation VTE -> STK puis libération
    sale_id = str(uuid4())
    res = await client.post(f"{API}/stock/reserve", headers=h_admin, json={
        "articleId": art_id, "warehouseId": wh["id"], "quantity": 1,
        "saleId": sale_id, "commercialId": me_agent["id"],
    })
    assert res.status_code == 200, res.text

    rel = await client.post(f"{API}/stock/release", headers=h_admin, json={
        "articleId": art_id, "warehouseId": wh["id"], "quantity": 1,
        "saleId": sale_id, "reason": "Annulation client",
    })
    assert rel.status_code == 204

    # Remise au commercial avec signature -> stock_in_hand
    ho = (await client.post(f"{API}/stock/handovers", headers=h_mag, json={
        "commercialId": me_agent["id"], "warehouseId": wh["id"],
        "lines": [{"articleId": art_id, "quantity": 1}],
    })).json()
    conf = await client.post(f"{API}/stock/handovers/{ho['id']}/confirm", headers=h_agent,
                             json={"signature": "sig-base64-demo"})
    assert conf.status_code == 200 and conf.json()["status"] == "confirmee"
    in_hand = (await client.get(f"{API}/stock/in-hand", headers=h_agent, params={"commercial_id": me_agent["id"]})).json()
    assert len(in_hand) >= 1

    # Transfert inter-pays exige 2 validations (agence puis direction)
    tr = (await client.post(f"{API}/stock/transfers", headers=h_admin, json={
        "kind": "inter_pays", "fromWarehouseId": wh["id"], "toCountry": "NE",
        "lines": [{"articleId": art_id, "qtySent": 1}],
    })).json()
    v1 = await client.post(f"{API}/stock/transfers/{tr['id']}/validate", headers=h_admin)
    assert v1.status_code == 200 and v1.json()["status"] == "valide"
    v2 = await client.post(f"{API}/stock/transfers/{tr['id']}/validate", headers=h_dir)
    assert v2.status_code == 200 and v2.json()["status"] == "en_transit"
