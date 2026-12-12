<?php

namespace App\Support;

use App\Models\Delivery;
use App\Models\InventoryCount;
use App\Models\InventoryCountLine;
use App\Models\PurchaseOrder;
use App\Models\PurchaseOrderLine;
use App\Models\Reception;
use App\Models\ReceptionLine;
use App\Models\SavAction;
use App\Models\SavTicket;
use App\Models\SerialNumber;

/**
 * Sérialisation de l'assistant 6 (livraison, SAV, inventaire terrain, réception) au format attendu
 * par le frontend (src/types/assistant6.ts) : identifiants en chaîne, camelCase, dates ISO 8601.
 */
trait PresentsAssistant6
{
    /** Champs communs BaseEntity / AuditableEntity. */
    private static function entity($model, ?string $country, $createdBy = null): array
    {
        return [
            'id' => (string) $model->id,
            'countryCode' => $country,
            'country' => $country,
            'createdBy' => $createdBy !== null ? (string) $createdBy : '',
            'createdAt' => self::dt($model->created_at),
            'updatedAt' => self::dt($model->updated_at),
            'syncStatus' => 'synchronise',
            'auditLog' => [],
        ];
    }

    public static function delivery(Delivery $d): array
    {
        $serial = $d->serialNumber;

        return [
            ...self::entity($d, $d->country),
            'ref' => $d->ref,
            'clientId' => (string) $d->client_id,
            'clientName' => $d->client?->full_name ?? '',
            'clientPhone' => $d->client?->phone ?? '',
            'serialNumberId' => $d->serial_number_id ? (string) $d->serial_number_id : null,
            'serialValue' => $serial?->value,
            'itemId' => $serial?->stock_item_id ? (string) $serial->stock_item_id : null,
            'itemName' => $serial?->stockItem?->name,
            'driverId' => $d->driver_id ? (string) $d->driver_id : null,
            'driverName' => $d->driver?->full_name,
            'status' => $d->status,
            'address' => $d->address,
            'district' => $d->client?->district,
            'latitude' => $d->latitude !== null ? (float) $d->latitude : null,
            'longitude' => $d->longitude !== null ? (float) $d->longitude : null,
            'signature' => $d->signature,
            'photo' => $d->photo,
            'failureReason' => $d->failure_reason,
            'failureNote' => $d->failure_note,
            'scheduledAt' => self::dt($d->scheduled_at),
            'startedAt' => self::dt($d->started_at),
            'completedAt' => self::dt($d->completed_at),
            'routeId' => $d->driver_id ? "route-{$d->driver_id}-{$d->scheduled_at?->toDateString()}" : null,
        ];
    }

    public static function savTicket(SavTicket $t): array
    {
        $serial = $t->serialNumber;
        // Garantie : 12 mois à compter de la livraison réussie du numéro de série (à défaut, de son entrée en stock).
        $deliveredAt = $serial ? Delivery::where('serial_number_id', $serial->id)->where('status', 'livre')->max('completed_at') : null;
        $start = $deliveredAt ? \Illuminate\Support\Carbon::parse($deliveredAt) : $serial?->created_at;
        $warrantyEnd = $start?->copy()->addYear();

        return [
            ...self::entity($t, $t->country),
            'ref' => $t->ref,
            'clientId' => (string) $t->client_id,
            'clientName' => $t->client?->full_name ?? '',
            'clientPhone' => $t->client?->phone ?? '',
            'serialNumberId' => (string) $t->serial_number_id,
            'serialValue' => $serial?->value ?? '',
            'itemId' => $serial?->stock_item_id ? (string) $serial->stock_item_id : '',
            'itemName' => $serial?->stockItem?->name ?? '',
            'status' => $t->status,
            'category' => $t->category,
            'description' => $t->description,
            'photos' => $t->photos ?? [],
            'diagnosis' => $t->diagnosis,
            'resolution' => $t->resolution,
            'assignedTo' => $t->assigned_to ? (string) $t->assigned_to : null,
            'assignedToName' => $t->assignedTo?->full_name,
            'warranty' => $warrantyEnd !== null && $t->opened_at->lte($warrantyEnd),
            'warrantyEnd' => self::dt($warrantyEnd),
            'openedAt' => self::dt($t->opened_at),
            'diagnosedAt' => self::dt($t->diagnosed_at),
            'resolvedAt' => self::dt($t->resolved_at),
            'closedAt' => self::dt($t->closed_at),
            'priority' => $t->priority,
            'slaDeadline' => self::dt($t->sla_deadline),
            'overdue' => $t->sla_deadline !== null && $t->closed_at === null && $t->sla_deadline->isPast(),
        ];
    }

    public static function savAction(SavAction $a): array
    {
        return [
            'id' => (string) $a->id,
            'createdAt' => self::dt($a->created_at),
            'countryCode' => $a->ticket?->country,
            'createdBy' => $a->user_id ? (string) $a->user_id : '',
            'ticketId' => (string) $a->ticket_id,
            'type' => $a->action,
            'userId' => $a->user_id ? (string) $a->user_id : null,
            'userName' => $a->user?->full_name ?? 'Système',
            'note' => $a->note ?? '',
            'attachments' => $a->attachments ?? [],
            'isInternal' => (bool) $a->is_internal,
        ];
    }

    public static function serialNumber(SerialNumber $s): array
    {
        return [
            'id' => (string) $s->id,
            'value' => $s->value,
            'status' => $s->status,
            'stockItemId' => (string) $s->stock_item_id,
            'itemName' => $s->stockItem?->name,
            'warehouseId' => $s->warehouse_id ? (string) $s->warehouse_id : null,
            'clientId' => $s->client_id ? (string) $s->client_id : null,
        ];
    }

    public static function inventoryCount(InventoryCount $i): array
    {
        $lines = $i->relationLoaded('lines') ? $i->lines : collect();
        $counted = $lines->whereNotNull('counted_at');
        $variance = (int) $counted->sum('variance');

        return [
            ...self::entity($i, $i->warehouse?->country, $i->created_by),
            'ref' => $i->ref,
            'warehouseId' => (string) $i->warehouse_id,
            'warehouseName' => $i->warehouse?->name ?? '',
            'type' => $i->type,
            'status' => $i->status,
            'startedAt' => self::dt($i->started_at),
            'completedAt' => self::dt($i->completed_at),
            'validatedBy' => $i->validated_by ? (string) $i->validated_by : null,
            'validatedAt' => self::dt($i->validated_at),
            'lines' => $lines->map(fn ($l) => self::inventoryLine($l, $i))->values()->all(),
            'totalExpected' => (int) $counted->sum('qty_expected'),
            'totalCounted' => (int) $counted->sum('qty_counted'),
            'totalVariance' => $variance,
            'varianceValue' => (int) $counted->sum(fn ($l) => ($l->variance ?? 0) * ($l->stockItem?->cost_price ?? 0)),
            'linesCount' => $lines->count(),
            'linesCounted' => $counted->count(),
        ];
    }

    public static function inventoryLine(InventoryCountLine $l, ?InventoryCount $inv = null): array
    {
        $inv ??= $l->inventoryCount;
        $isCounted = $l->counted_at !== null;
        $status = ! $isCounted ? 'en_attente' : ($inv?->status === 'valide' ? 'valide' : (($l->variance ?? 0) !== 0 ? 'ecart' : 'compte'));

        return [
            'id' => (string) $l->id,
            'createdAt' => self::dt($l->created_at),
            'countryCode' => $inv?->warehouse?->country,
            'createdBy' => '',
            'inventoryId' => (string) $l->inventory_count_id,
            'stockItemId' => (string) $l->stock_item_id,
            'itemName' => $l->stockItem?->name ?? '',
            'sku' => $l->stockItem?->sku,
            'barcode' => $l->stockItem?->barcode,
            'location' => $l->location?->code,
            // Comptage à l'aveugle : la quantité attendue n'est révélée qu'une fois la ligne comptée.
            'expectedQty' => $isCounted ? $l->qty_expected : null,
            'countedQty' => $l->qty_counted,
            'status' => $status,
            'variance' => $isCounted ? $l->variance : null,
            'motive' => $l->motive,
            'countedBy' => $l->counted_by ? (string) $l->counted_by : null,
            'countedByName' => $l->countedBy?->full_name,
            'countedAt' => self::dt($l->counted_at),
        ];
    }

    private const PO_STATUS = ['recu_partiel' => 'recu_partiellement'];

    public static function purchaseOrder(PurchaseOrder $o): array
    {
        $lines = $o->relationLoaded('lines') ? $o->lines : collect();

        return [
            ...self::entity($o, $o->warehouse?->country, $o->created_by),
            'ref' => $o->ref,
            'supplierId' => $o->supplier,
            'supplierName' => $o->supplier,
            'warehouseId' => (string) $o->warehouse_id,
            'warehouseName' => $o->warehouse?->name,
            'status' => self::PO_STATUS[$o->status] ?? $o->status,
            'expectedDate' => $o->expected_at?->toDateString(),
            'receivedDate' => $o->status === 'recu' ? self::dt($o->updated_at) : null,
            'lines' => $lines->map(fn ($l) => self::purchaseOrderLine($l, $o))->values()->all(),
            'totalAmount' => (int) $lines->sum(fn ($l) => $l->qty_ordered * $l->unit_cost),
            'currency' => 'FCFA',
        ];
    }

    public static function purchaseOrderLine(PurchaseOrderLine $l, ?PurchaseOrder $o = null): array
    {
        $item = $l->stockItem;

        return [
            'id' => (string) $l->id,
            'createdAt' => self::dt($l->created_at),
            'countryCode' => $o?->warehouse?->country,
            'createdBy' => '',
            'orderId' => (string) $l->purchase_order_id,
            'stockItemId' => (string) $l->stock_item_id,
            'itemName' => $item?->name ?? '',
            'sku' => $item?->sku,
            'quantityOrdered' => (int) $l->qty_ordered,
            'quantityReceived' => (int) $l->qty_received,
            'unitCost' => (int) $l->unit_cost,
            'hasSerial' => (bool) $item?->has_serial,
            'hasLots' => (bool) $item?->has_lots,
            'trackExpiry' => (bool) $item?->track_expiry,
        ];
    }

    public static function reception(Reception $r): array
    {
        $order = $r->purchaseOrder;

        return [
            ...self::entity($r, $r->warehouse?->country, $r->received_by),
            'orderId' => (string) $r->purchase_order_id,
            'orderRef' => $order?->ref ?? '',
            'order' => $order && $order->relationLoaded('lines') ? self::purchaseOrder($order) : null,
            'warehouseId' => (string) $r->warehouse_id,
            'warehouseName' => $r->warehouse?->name,
            'status' => $r->status,
            'receivedAt' => self::dt($r->received_at),
            'receivedBy' => (string) $r->received_by,
            'receivedByName' => $r->receivedBy?->full_name,
            'lines' => ($r->relationLoaded('lines') ? $r->lines : collect())->map(fn ($l) => self::receptionLine($l, $r))->values()->all(),
            'damagePhotos' => $r->damage_photos ?? [],
            'notes' => $r->notes,
        ];
    }

    public static function receptionLine(ReceptionLine $l, ?Reception $r = null): array
    {
        return [
            'id' => (string) $l->id,
            'createdAt' => self::dt($l->created_at),
            'countryCode' => $r?->warehouse?->country,
            'createdBy' => '',
            'receptionId' => (string) $l->reception_id,
            'orderLineId' => (string) $l->purchase_order_line_id,
            'stockItemId' => (string) $l->stock_item_id,
            'itemName' => $l->item_name,
            'quantityExpected' => (int) $l->qty_expected,
            'quantityReceived' => (int) $l->qty_received,
            'serialNumbers' => $l->serial_numbers ?? [],
            'lotNumber' => $l->lot_number,
            'expiryDate' => $l->expiry_date?->toDateString(),
            'condition' => $l->condition,
            'damagePhoto' => $l->damage_photo,
            'damageNote' => $l->damage_note,
        ];
    }
}
