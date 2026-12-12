<?php

namespace App\Support;

use App\Models\Agency;
use App\Models\Alert;
use App\Models\AuditEntry;
use App\Models\Category;
use App\Models\Client;
use App\Models\ClientNotification;
use App\Models\FieldCheckIn;
use App\Models\Operation;
use App\Models\Product;
use App\Models\Prospect;
use App\Models\ProspectActivity;
use App\Models\Purchase;
use App\Models\SalesTarget;
use App\Models\User;
use App\Models\Visit;
use App\Models\WorkDay;
use App\Models\Zone;
use Carbon\CarbonInterface;

/**
 * Sérialisation JSON au format attendu par le front React (src/types/domain.ts) :
 * identifiants en chaîne, noms en camelCase, dates « AAAA-MM-JJTHH:mm ».
 */
class Present
{
    public static function dt(?CarbonInterface $d): ?string
    {
        return $d?->format('Y-m-d\TH:i');
    }

    /** « +22890123456 » → « +228 90 12 34 56 ». */
    public static function phone(?string $p): ?string
    {
        if (! $p || ! preg_match('/^\+(\d{3})(\d+)$/', $p, $m)) {
            return $p;
        }

        return '+'.$m[1].' '.trim(chunk_split($m[2], 2, ' '));
    }

    public static function user(User $u): array
    {
        return [
            'id' => (string) $u->id,
            'fullName' => $u->full_name,
            'phone' => self::phone($u->phone),
            'role' => $u->role,
            'country' => $u->country,
            'agencyId' => $u->agency_id ? (string) $u->agency_id : null,
        ];
    }

    public static function agent(User $u): array
    {
        return [
            'id' => (string) $u->id,
            'fullName' => $u->full_name,
            'phone' => self::phone($u->phone),
            'agencyId' => (string) $u->agency_id,
            'country' => $u->country,
            'active' => $u->active,
            'lastSeen' => self::dt($u->last_seen_at) ?? '',
            'online' => $u->online,
        ];
    }

    public static function agency(Agency $a): array
    {
        return ['id' => (string) $a->id, 'name' => $a->name, 'city' => $a->city, 'country' => $a->country, 'managerName' => $a->manager_name];
    }

    public static function category(Category $c): array
    {
        return ['id' => (string) $c->id, 'name' => $c->name, 'icon' => $c->icon];
    }

    public static function product(Product $p): array
    {
        return [
            'id' => (string) $p->id,
            'name' => $p->name,
            'categoryId' => (string) $p->category_id,
            'description' => $p->description,
            'prices' => (object) $p->prices->mapWithKeys(fn ($x) => [$x->country => (int) $x->price])->all(),
            'active' => $p->active,
            'interestCount' => $p->interest_count,
        ];
    }

    public static function purchase(Purchase $p): array
    {
        return [
            'id' => (string) $p->id,
            'productId' => (string) $p->product_id,
            'price' => (int) $p->price,
            'paidValidated' => (int) $p->paid_validated,
            'pending' => (int) $p->pending,
            'startedAt' => $p->started_at->format('Y-m-d'),
        ];
    }

    public static function client(Client $c): array
    {
        return [
            'id' => (string) $c->id,
            'dossier' => $c->dossier,
            'fullName' => $c->full_name,
            'phone' => self::phone($c->phone),
            'district' => $c->district,
            'country' => $c->country,
            'agencyId' => (string) $c->agency_id,
            'agentId' => (string) $c->agent_id,
            'accountLinked' => $c->user_id !== null,
            'userId' => $c->user_id ? (string) $c->user_id : null,
            'purchases' => $c->purchases->map(fn ($p) => self::purchase($p))->values(),
            'createdAt' => $c->created_at->format('Y-m-d'),
            'visitStatus' => $c->visit_status,
        ];
    }

    public static function operation(Operation $o): array
    {
        return array_filter([
            'id' => (string) $o->id,
            'receiptNumber' => $o->receipt_number,
            'clientId' => (string) $o->client_id,
            'purchaseId' => (string) $o->purchase_id,
            'agentId' => (string) $o->agent_id,
            'agencyId' => (string) $o->agency_id,
            'country' => $o->country,
            'amount' => (int) $o->amount,
            'method' => $o->method,
            'capturedAt' => self::dt($o->captured_at),
            'syncedAt' => self::dt($o->synced_at),
            'sync' => $o->sync,
            'validation' => $o->validation,
            'validatedBy' => $o->validator?->full_name,
            'validatedAt' => self::dt($o->validated_at),
            'rejectReason' => $o->reject_reason,
        ], fn ($v) => $v !== null);
    }

    public static function visit(Visit $v): array
    {
        return array_filter([
            'id' => (string) $v->id,
            'clientId' => (string) $v->client_id,
            'agentId' => (string) $v->agent_id,
            'date' => $v->date->format('Y-m-d'),
            'done' => $v->done,
            'reason' => $v->reason,
        ], fn ($v) => $v !== null);
    }

    public static function alert(Alert $a): array
    {
        return ['id' => (string) $a->id, 'level' => $a->level, 'title' => $a->title, 'detail' => $a->detail, 'country' => $a->country, 'at' => self::dt($a->at)];
    }

    public static function audit(AuditEntry $e): array
    {
        return [
            'id' => (string) $e->id, 'at' => self::dt($e->at), 'actor' => $e->actor, 'role' => $e->role,
            'action' => $e->action, 'target' => $e->target, 'country' => $e->country, 'ip' => $e->ip ?? '',
        ];
    }

    public static function prospect(Prospect $p): array
    {
        return [
            'id' => (string) $p->id,
            'fullName' => $p->full_name,
            'phone' => self::phone($p->phone),
            'district' => $p->district,
            'city' => $p->city,
            'country' => $p->country,
            'agentId' => (string) $p->agent_id,
            'agencyId' => (string) $p->agency_id,
            'zoneId' => $p->zone_id ? (string) $p->zone_id : null,
            'latitude' => $p->latitude,
            'longitude' => $p->longitude,
            'gpsAccuracy' => $p->gps_accuracy,
            'source' => $p->source,
            'productInterest' => $p->product_interest,
            'estimatedAmount' => (int) $p->estimated_amount,
            'paymentMode' => $p->payment_mode,
            'heat' => $p->heat,
            'stage' => $p->stage,
            'lostReason' => $p->lost_reason,
            'nextAction' => $p->next_action,
            'nextActionAt' => $p->next_action_at?->format('Y-m-d'),
            'consentAt' => self::dt($p->consent_at),
            'createdAt' => $p->created_at->format('Y-m-d'),
        ];
    }

    public static function prospectActivity(ProspectActivity $a): array
    {
        return [
            'id' => (string) $a->id,
            'prospectId' => (string) $a->prospect_id,
            'userId' => (string) $a->user_id,
            'kind' => $a->kind,
            'note' => $a->note,
            'stageTo' => $a->stage_to,
            'at' => self::dt($a->at),
            'sync' => $a->sync,
        ];
    }

    public static function checkIn(FieldCheckIn $c): array
    {
        return [
            'id' => (string) $c->id,
            'agentId' => (string) $c->agent_id,
            'prospectId' => $c->prospect_id ? (string) $c->prospect_id : null,
            'clientId' => $c->client_id ? (string) $c->client_id : null,
            'kind' => $c->kind,
            'lat' => $c->lat,
            'lng' => $c->lng,
            'accuracy' => $c->accuracy,
            'gapM' => $c->gap_m,
            'note' => $c->note,
            'at' => self::dt($c->at),
            'sync' => $c->sync,
        ];
    }

    public static function workDay(WorkDay $w): array
    {
        return [
            'id' => (string) $w->id,
            'agentId' => (string) $w->agent_id,
            'country' => $w->country,
            'date' => $w->date->format('Y-m-d'),
            'startedAt' => self::dt($w->started_at),
            'endedAt' => self::dt($w->ended_at),
            'startLat' => $w->start_lat,
            'startLng' => $w->start_lng,
            'startAccuracy' => $w->start_accuracy,
        ];
    }

    public static function zone(Zone $z): array
    {
        return [
            'id' => (string) $z->id,
            'name' => $z->name,
            'country' => $z->country,
            'agentId' => $z->agent_id ? (string) $z->agent_id : null,
            'color' => $z->color,
            'coverage' => $z->coverage,
        ];
    }

    public static function salesTarget(SalesTarget $t): array
    {
        return [
            'id' => (string) $t->id,
            'agentId' => (string) $t->agent_id,
            'country' => $t->country,
            'period' => $t->period,
            'prospectsTarget' => $t->prospects_target,
            'conversionsTarget' => $t->conversions_target,
            'amountTarget' => (int) $t->amount_target,
        ];
    }

    public static function notification(ClientNotification $n): array
    {
        return [
            'id' => (string) $n->id, 'kind' => $n->kind, 'title' => $n->title, 'body' => $n->body,
            'at' => self::dt($n->at), 'read' => $n->read_at !== null,
        ];
    }
}
