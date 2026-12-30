# Dépendances inter-modules pour le module CLI

## Aperçu

Le module CLI (recensement et carnet client) dépend de deux autres modules pour fonctionner complètement :
- **Module VTE (Vente)** : pour les détails des produits et l'historique des ventes
- **Module CPT (Comptabilité)** : pour la génération d'écritures comptables

## Dépendances VTE (Module Vente)

### Endpoints VTE requis par CLI

#### 1. Détail des produits pour un client
**Endpoint VTE à implémenter :**
```
GET /api/v1/products/clients/{client_id}
```

**Description :** Retourne la liste des produits achetés par un client avec les détails (prix, quantité, remise, etc.)

**Réponse attendue :**
```json
{
  "items": [
    {
      "productId": "uuid",
      "name": "Nom du produit",
      "code": "CODE001",
      "price": 15000,
      "quantity": 2,
      "total": 30000,
      "purchaseDate": "2026-12-18",
      "category": "Électroménager"
    }
  ],
  "total": 30000
}
```

**Utilisation dans CLI :** Endpoint `/clients/{id}/product-detail` du module CLI

#### 2. Historique des ventes et versements
**Endpoint VTE à implémenter :**
```
GET /api/v1/sales/clients/{client_id}
```

**Description :** Retourne l'historique des ventes et versements pour un client

**Réponse attendue :**
```json
{
  "sales": [
    {
      "saleId": "uuid",
      "saleDate": "2026-12-18",
      "total": 50000,
      "status": "completed"
    }
  ],
  "installments": [
    {
      "installmentId": "uuid",
      "amount": 10000,
      "dueDate": "2026-12-25",
      "status": "paid"
    }
  ]
}
```

**Utilisation dans CLI :** Pour alimenter le carnet client (`client_ledger_entry`)

## Dépendances CPT (Module Comptabilité)

### Endpoint CPT requis par CLI

#### 1. Génération d'écriture comptable
**Endpoint CPT à implémenter :**
```
POST /api/v1/accounting/entries
```

**Description :** Génère une écriture comptable pour les événements du module CLI

**Corps de la requête :**
```json
{
  "event": "client_creation",
  "eventId": "uuid",
  "amount": 0,
  "description": "Création de client {client_code}",
  "date": "2026-12-18",
  "clientId": "uuid"
}
```

**Réponse attendue :**
```json
{
  "entryId": "uuid",
  "status": "created",
  "journal": "Général",
  "account": "411000"
}
```

**Utilisation dans CLI :** Déclenché automatiquement lors de la validation d'un client ou d'autres événements significatifs

## Interfaces mock dans CLI

Le module CLI contient des interfaces mock qui seront remplacées par de vrais appels HTTP une fois les endpoints VTE et CPT implémentés :

### ProductDetail (VTE)
```python
class ProductDetail(ABC):
    @abstractmethod
    async def get_products_for_client(self, client_id: UUID) -> dict:
        pass
```

### AccountingEntry (CPT)
```python
class AccountingEntry(ABC):
    @abstractmethod
    async def create_entry(self, event: str, data: dict) -> dict:
        pass
```

## Plan d'action

### Pour AGBOFIN (Module VTE)
1. Implémenter l'endpoint `GET /api/v1/products/clients/{client_id}`
2. Implémenter l'endpoint `GET /api/v1/sales/clients/{client_id}`
3. Documenter ces endpoints dans OpenAPI du module VTE
4. Tester l'intégration avec le module CLI

### Pour l'équipe CPT
1. Implémenter l'endpoint `POST /api/v1/accounting/entries`
2. Définir les comptes comptables associés aux événements CLI
3. Documenter cet endpoint dans OpenAPI du module CPT
4. Tester l'intégration avec le module CLI

### Pour le module CLI
1. Une fois les endpoints VTE et CPT disponibles, remplacer les implémentations mock par de vrais appels HTTP
2. Activer les appels inter-modules dans le service CLI
3. Tester l'intégration de bout en bout

## État actuel

- ✅ Contrat OpenAPI CLI créé (`docs/cli/openapi_cli.yaml`)
- ✅ Interfaces mock créées dans `gid-api/app/modules/cli/interfaces.py`
- ⏳ Endpoints VTE à implémenter par AGBOFIN
- ⏳ Endpoint CPT à implémenter par l'équipe CPT
- ⏳ Remplacement des mocks par de vrais appels HTTP (après validation et implémentation)
