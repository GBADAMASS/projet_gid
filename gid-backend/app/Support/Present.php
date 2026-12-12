<?php

namespace App\Support;

use App\Models\Agency;
use App\Models\Alert;
use App\Models\AuditEntry;
use App\Models\Category;
use App\Models\Client;
use App\Models\ClientNotification;
use App\Models\Operation;
use App\Models\Product;
use App\Models\Prospect;
use App\Models\ProspectEvent;
use App\Models\Purchase;
use App\Models\Tournee;
use App\Models\User;
use App\Models\Visit;
use Carbon\CarbonInterface;

/**
 * Sérialisation JSON au format attendu par le front React (src/types/domain.ts) :
 * identifiants en chaîne, noms en camelCase, dates « AAAA-MM-JJTHH:mm ».
 */
class Present
{
    use PresentsAssistant6;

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

    /** « +22890123456 » → « 90123456 » (numéro national, format attendu par le module prospection). */
    public static function localPhone(?string $phone, string $country): ?string
    {
        $dial = ['TG' => '228', 'NE' => '227', 'ML' => '223'][$country] ?? null;
        if ($dial && str_starts_with((string) $phone, '+'.$dial)) {
            return substr($phone, 4);
        }

        return $phone ? preg_replace('/\D/', '', $phone) : $phone;
    }

    public static function prospect(Prospect $p): array
    {
        return array_filter([
            'id' => (string) $p->id,
            'fullName' => $p->full_name,
            'phone' => self::localPhone($p->phone, $p->country),
            'country' => $p->country,
            'district' => $p->district,
            'etape' => $p->etape,
            'score' => $p->score,
            'source' => $p->source,
            'category' => $p->category,
            'productInterest' => $p->product_interest,
            'budget' => $p->budget,
            'payment' => $p->payment,
            'nextAction' => $p->next_action_label ? [
                'label' => $p->next_action_label,
                'at' => $p->next_action_at?->format('Y-m-d'),
            ] : null,
            'lastContactAt' => self::dt($p->last_contact_at),
            'createdAt' => self::dt($p->created_at),
            'sync' => $p->sync,
            'position' => $p->position,
            'events' => $p->events->map(fn ($e) => self::prospectEvent($e))->values(),
            'lostReason' => $p->lost_reason,
            'consentAt' => self::dt($p->consent_at),
            'photo' => $p->photo,
        ], fn ($v) => $v !== null);
    }

    public static function prospectEvent(ProspectEvent $e): array
    {
        return array_filter([
            'id' => (string) $e->id,
            'at' => self::dt($e->at),
            'kind' => $e->kind,
            'label' => $e->label,
            'detail' => $e->detail,
        ], fn ($v) => $v !== null);
    }

    public static function tournee(Tournee $t): array
    {
        return array_filter([
            'id' => (string) $t->id,
            'startedAt' => self::dt($t->started_at),
            'endedAt' => self::dt($t->ended_at),
            'position' => $t->position,
            'selfie' => $t->selfie,
            'comment' => $t->comment,
            'summary' => $t->summary,
        ], fn ($v) => $v !== null);
    }

    public static function notification(ClientNotification $n): array
    {
        return [
            'id' => (string) $n->id, 'kind' => $n->kind, 'title' => $n->title, 'body' => $n->body,
            'at' => self::dt($n->at), 'read' => $n->read_at !== null,
        ];
    }
}
