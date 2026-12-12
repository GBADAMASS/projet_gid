<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditEntry;
use App\Models\Client;
use App\Models\Prospect;
use App\Support\Present;
use App\Support\Visibility;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Prospects du commercial (module prospection, écrans 52 à 56).
 * Doublon : un numéro ne peut être prospect et client à la fois dans un même pays.
 */
class ProspectController extends Controller
{
    private const DIAL = ['TG' => '+228', 'NE' => '+227', 'ML' => '+223'];

    private const ETAPES = ['nouveau', 'contacte', 'interesse', 'negociation', 'converti', 'perdu'];
    private const SOURCES = ['porte_a_porte', 'recommandation', 'marche', 'evenement', 'appel'];
    private const EXCHANGES = ['visite', 'appel', 'whatsapp'];

    public function index(Request $request): JsonResponse
    {
        $prospects = Visibility::for($request->user())->prospects()
            ->with('events')->orderByDesc('created_at')->get();

        return response()->json(['data' => $prospects->map(fn ($p) => Present::prospect($p))]);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $prospect = Visibility::for($request->user())->prospects()->with('events')->findOrFail($id);

        return response()->json(['data' => Present::prospect($prospect)]);
    }

    /** Écran 52 / 53 — indique si un numéro existe déjà (prospect ou client) dans le pays. */
    public function checkPhone(Request $request): JsonResponse
    {
        $data = $request->validate(['phone' => ['required', 'string', 'max:30']]);
        $user = $request->user();
        $phone = $this->normalizeLocal($data['phone'], $user->country);

        $prospect = Visibility::for($user)->prospects()->where('phone', $phone)->first();
        if ($prospect) {
            return response()->json(['data' => [
                'type' => 'prospect', 'id' => (string) $prospect->id, 'fullName' => $prospect->full_name,
                'phone' => Present::localPhone($prospect->phone, $prospect->country), 'etape' => $prospect->etape,
            ]]);
        }

        $client = Client::where('country', $user->country)->where('phone', $phone)->first();
        if ($client) {
            return response()->json(['data' => [
                'type' => 'client', 'id' => (string) $client->id, 'fullName' => $client->full_name,
                'phone' => Present::localPhone($client->phone, $client->country), 'dossier' => $client->dossier,
                'district' => $client->district,
            ]]);
        }

        return response()->json(['data' => null]);
    }

    /** Écran 52 — création du prospect (étape 3, consentement horodaté). */
    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'fullName' => ['required', 'string', 'max:120'],
            'phone' => ['required', 'string', 'max:30'],
            'district' => ['required', 'string', 'max:160'],
            'etape' => ['sometimes', Rule::in(self::ETAPES)],
            'score' => ['sometimes', Rule::in(['froid', 'tiede', 'chaud'])],
            'source' => ['required', Rule::in(self::SOURCES)],
            'category' => ['nullable', 'string', 'max:80'],
            'productInterest' => ['nullable', 'string', 'max:120'],
            'budget' => ['nullable', 'integer', 'min:0'],
            'payment' => ['nullable', Rule::in(['comptant', 'echelonne'])],
            'position' => ['nullable', 'array'],
            'position.lat' => ['nullable', 'numeric'],
            'position.lng' => ['nullable', 'numeric'],
            'position.accuracy' => ['nullable', 'numeric'],
            'position.label' => ['nullable', 'string', 'max:160'],
            'consentAt' => ['required', 'date'],
            'photo' => ['nullable', 'string', 'max:2000000'],
        ], [
            'fullName.required' => 'Le nom est obligatoire.',
            'phone.required' => 'Le téléphone est obligatoire.',
            'district.required' => 'Le quartier est obligatoire.',
            'source.required' => 'La source est obligatoire.',
            'consentAt.required' => 'Le consentement du prospect est obligatoire.',
        ]);

        $local = preg_replace('/\D/', '', $data['phone']);
        if (strlen(substr($local, -8)) !== 8) {
            throw ValidationException::withMessages(['phone' => 'Numéro invalide : 8 chiffres pour votre pays.']);
        }
        $phone = $this->normalizeLocal($data['phone'], $user->country);

        $existing = $this->findDuplicate($user->country, $phone);
        if ($existing) {
            return response()->json([
                'message' => "Ce numéro existe déjà : {$existing['fullName']}".(! empty($existing['dossier']) ? " ({$existing['dossier']})" : '').'.',
                'errors' => ['phone' => ["Ce numéro existe déjà : {$existing['fullName']}".(! empty($existing['dossier']) ? " ({$existing['dossier']})" : '').'.']],
                'duplicate' => $existing,
            ], 422);
        }

        $prospect = DB::transaction(function () use ($data, $user, $phone) {
            $prospect = Prospect::create([
                'commercial_id' => $user->id,
                'country' => $user->country,
                'full_name' => $data['fullName'],
                'phone' => $phone,
                'district' => $data['district'],
                'etape' => $data['etape'] ?? 'nouveau',
                'score' => $data['score'] ?? 'froid',
                'source' => $data['source'],
                'category' => $data['category'] ?? null,
                'product_interest' => $data['productInterest'] ?? null,
                'budget' => $data['budget'] ?? null,
                'payment' => $data['payment'] ?? null,
                'consent_at' => $data['consentAt'] ?? null,
                'position' => $data['position'] ?? null,
                'photo' => $data['photo'] ?? null,
                'sync' => 'synchronise',
            ]);
            $prospect->events()->create([
                'user_id' => $user->id,
                'kind' => 'creation', 'label' => 'Prospect créé',
                'detail' => 'Saisie terrain (hors ligne possible)', 'at' => now(),
            ]);

            return $prospect;
        });
        AuditEntry::record($user, 'Création prospect', "{$prospect->full_name} ({$prospect->country})", $user->country, $request);

        return response()->json(['data' => Present::prospect($prospect->load('events'))], 201);
    }

    /** Écran 55/56 — événement de la chronologie (visite, appel, WhatsApp, note) + étape et prochaine action. */
    public function storeEvent(Request $request, string $id): JsonResponse
    {
        $prospect = Visibility::for($request->user())->prospects()->findOrFail($id);
        $data = $request->validate([
            'kind' => ['required', Rule::in([...self::EXCHANGES, 'note'])],
            'label' => ['required', 'string', 'max:160'],
            'detail' => ['nullable', 'string', 'max:2000'],
            'at' => ['nullable', 'date'],
            'etape' => ['nullable', Rule::in(self::ETAPES)],
            'nextActionLabel' => ['nullable', 'string', 'max:160'],
            'nextActionAt' => ['nullable', 'date'],
        ]);

        $user = $request->user();
        $prospect = DB::transaction(function () use ($prospect, $data, $user) {
            $at = $data['at'] ?? now();
            $prospect->events()->create([
                'user_id' => $user->id,
                'kind' => $data['kind'], 'label' => $data['label'],
                'detail' => $data['detail'] ?? null, 'at' => $at,
            ]);
            $patch = ['sync' => 'synchronise'];
            if (in_array($data['kind'], self::EXCHANGES, true)) {
                $patch['last_contact_at'] = $at;
            }
            if (! empty($data['etape']) && $data['etape'] !== $prospect->etape) {
                // Événement « etape » : le superviseur suit les conversions datées (écrans 61-62).
                $prospect->events()->create([
                    'user_id' => $user->id,
                    'kind' => 'etape', 'label' => 'Étape mise à jour',
                    'detail' => $data['etape'], 'at' => $at,
                ]);
                $patch['etape'] = $data['etape'];
            }
            if (array_key_exists('nextActionLabel', $data)) {
                $patch['next_action_label'] = $data['nextActionLabel'];
                $patch['next_action_at'] = $data['nextActionAt'] ?? null;
            }
            $prospect->update($patch);

            return $prospect->fresh('events');
        });
        AuditEntry::record($request->user(), 'Échange prospect', "{$prospect->full_name} — {$data['label']}", $prospect->country, $request);

        return response()->json(['data' => Present::prospect($prospect)], 201);
    }

    /** Écran 55 — « Marquer perdu » avec motif obligatoire. */
    public function markLost(Request $request, string $id): JsonResponse
    {
        $prospect = Visibility::for($request->user())->prospects()->findOrFail($id);
        $data = $request->validate(['reason' => ['required', 'string', 'max:200']]);

        $user = $request->user();
        $prospect = DB::transaction(function () use ($prospect, $data, $user) {
            $prospect->events()->create([
                'user_id' => $user->id,
                'kind' => 'perdu', 'label' => 'Marqué perdu', 'detail' => "Motif : {$data['reason']}", 'at' => now(),
            ]);
            $prospect->update(['etape' => 'perdu', 'lost_reason' => $data['reason'], 'sync' => 'synchronise']);

            return $prospect->fresh('events');
        });
        AuditEntry::record($request->user(), 'Prospect perdu', "{$prospect->full_name} — {$data['reason']}", $prospect->country, $request);

        return response()->json(['data' => Present::prospect($prospect)]);
    }

    /** « 90112233 » ou « +228 90 11 22 33 » → « +22890112233 ». */
    private function normalizeLocal(string $phone, string $country): string
    {
        $digits = preg_replace('/\D/', '', $phone);
        $dial = ltrim(self::DIAL[$country] ?? '', '+');

        return '+'.$dial.substr($digits, -8);
    }

    /** Doublon prospect OU client dans le pays ; retourne les infos pour l'écran 53. */
    private function findDuplicate(string $country, string $phone): ?array
    {
        if ($p = Prospect::where('country', $country)->where('phone', $phone)->first()) {
            return ['type' => 'prospect', 'id' => (string) $p->id, 'fullName' => $p->full_name, 'phone' => Present::localPhone($phone, $country), 'etape' => $p->etape];
        }
        if ($c = Client::where('country', $country)->where('phone', $phone)->first()) {
            return ['type' => 'client', 'id' => (string) $c->id, 'fullName' => $c->full_name, 'phone' => Present::localPhone($phone, $country), 'dossier' => $c->dossier, 'district' => $c->district];
        }

        return null;
    }
}
