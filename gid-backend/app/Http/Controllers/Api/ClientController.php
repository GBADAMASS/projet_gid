<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditEntry;
use App\Models\Client;
use App\Models\Product;
use App\Models\User;
use App\Support\Present;
use App\Support\Visibility;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class ClientController extends Controller
{
    private const DIAL = ['TG' => '+228', 'NE' => '+227', 'ML' => '+223'];

    public function show(Request $request, string $id): JsonResponse
    {
        $client = Visibility::for($request->user())->clients()->with('purchases')->findOrFail($id);

        return response()->json(['data' => Present::client($client)]);
    }

    /** Écran 20 — nouveau client, créé dans le pays et l'agence de l'agent ; doublon de téléphone refusé. */
    public function store(Request $request): JsonResponse
    {
        $agent = $request->user();
        $data = $request->validate([
            'fullName' => ['required', 'string', 'max:120'],
            'phone' => ['required', 'string', 'max:30'],
            'phone2' => ['nullable', 'string', 'max:30'],
            'district' => ['required', 'string', 'max:160'],
            'idType' => ['nullable', 'in:cni,passeport,electeur'],
            'idNumber' => ['nullable', 'string', 'max:40'],
        ], [
            'fullName.required' => 'Le nom est obligatoire.',
            'phone.required' => 'Le téléphone est obligatoire.',
            'district.required' => 'Le quartier est obligatoire.',
        ]);

        $country = $agent->country;
        $phone = User::normalizePhone($data['phone']);
        if (! str_starts_with($phone, self::DIAL[$country]) || strlen($phone) !== strlen(self::DIAL[$country]) + 8) {
            throw ValidationException::withMessages(['phone' => 'Numéro invalide : '.self::DIAL[$country].' suivi de 8 chiffres.']);
        }
        if ($dup = Client::where('country', $country)->where('phone', $phone)->first()) {
            throw ValidationException::withMessages(['phone' => "Ce numéro existe déjà : {$dup->full_name} ({$dup->dossier})."]);
        }

        $client = Client::create([
            'dossier' => Client::nextDossier($country),
            'full_name' => $data['fullName'],
            'phone' => $phone,
            'phone2' => ! empty($data['phone2']) ? User::normalizePhone($data['phone2']) : null,
            'district' => $data['district'],
            'id_type' => $data['idType'] ?? null,
            'id_number' => $data['idNumber'] ?? null,
            'country' => $country,
            'agency_id' => $agent->agency_id,
            'agent_id' => $agent->id,
            'visit_status' => 'visite',
        ]);
        AuditEntry::record($agent, 'Création dossier client', "{$client->dossier} — {$client->full_name}", $country, $request);

        return response()->json(['data' => Present::client($client->load('purchases'))], 201);
    }

    /** Écran 21 — ajoute un achat ; le prix est celui du pays du client, figé à la date de l'achat. */
    public function storePurchase(Request $request, string $id): JsonResponse
    {
        $client = Visibility::for($request->user())->clients()->findOrFail($id);
        $data = $request->validate(['productId' => ['required', 'integer']]);

        $product = Product::with('prices')->where('active', true)->find($data['productId']);
        $price = $product?->priceIn($client->country);
        if (! $price) {
            throw ValidationException::withMessages(['productId' => 'Cet article n\'est pas disponible dans votre pays.']);
        }

        $purchase = $client->purchases()->create([
            'product_id' => $product->id, 'price' => $price, 'started_at' => now()->toDateString(),
        ]);
        AuditEntry::record($request->user(), 'Nouvel achat', "{$client->dossier} — {$product->name}", $client->country, $request);

        return response()->json(['data' => Present::purchase($purchase->fresh())], 201);
    }
}
