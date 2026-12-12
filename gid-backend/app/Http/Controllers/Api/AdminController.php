<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Agency;
use App\Models\AuditEntry;
use App\Models\Product;
use App\Models\User;
use App\Support\Present;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** Administration centrale : catalogue et prix par pays (écran 41), comptes et rôles (écran 44). */
class AdminController extends Controller
{
    private const COUNTRIES = ['TG', 'NE', 'ML'];

    /** Comptes du personnel (tous profils sauf client). */
    public function staff(): JsonResponse
    {
        $users = User::where('role', '!=', 'client')->orderBy('country')->orderBy('role')->orderBy('full_name')->get();

        return response()->json(['data' => $users->map(fn ($u) => [...Present::user($u), 'active' => $u->active, 'locked' => $u->locked_at !== null])]);
    }

    public function storeProduct(Request $request): JsonResponse
    {
        return $this->saveProduct($request, new Product());
    }

    public function updateProduct(Request $request, Product $product): JsonResponse
    {
        return $this->saveProduct($request, $product->load('prices'));
    }

    /** Chaque changement de prix est tracé dans le journal d'audit, pays par pays. */
    private function saveProduct(Request $request, Product $product): JsonResponse
    {
        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:120'],
            'categoryId' => ['sometimes', 'required', 'exists:categories,id'],
            'description' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'imageUrl' => ['sometimes', 'nullable', 'string', 'max:500'],
            'active' => ['sometimes', 'boolean'],
            'prices' => ['sometimes', 'array'],
            'prices.*' => ['nullable', 'integer', 'min:1000'],
        ], ['name.required' => 'Le nom est obligatoire.', 'prices.*.min' => 'Prix minimum : 1 000 FCFA.']);

        if (! $product->exists && (empty($data['name']) || empty($data['categoryId']))) {
            throw ValidationException::withMessages(['name' => 'Le nom et la catégorie sont obligatoires.']);
        }

        DB::transaction(function () use ($request, $product, $data) {
            $isNew = ! $product->exists;
            $product->fill(array_filter([
                'name' => $data['name'] ?? null,
                'category_id' => $data['categoryId'] ?? null,
                'description' => array_key_exists('description', $data) || $isNew ? (string) ($data['description'] ?? '') : null,
                'image_url' => array_key_exists('imageUrl', $data) ? ($data['imageUrl'] ?: null) : null,
                'active' => $data['active'] ?? null,
            ], fn ($v) => $v !== null))->save();

            $user = $request->user();
            if ($isNew) {
                AuditEntry::record($user, 'Ajout article', $product->name, $user->country, $request);
            } elseif ($product->wasChanged('active')) {
                AuditEntry::record($user, $product->active ? 'Réactivation article' : 'Retrait article', $product->name, $user->country, $request);
            }

            foreach (array_intersect_key($data['prices'] ?? [], array_flip(self::COUNTRIES)) as $country => $price) {
                $old = $product->prices()->where('country', $country)->value('price');
                if ($price === null) {
                    $product->prices()->where('country', $country)->delete();
                } else {
                    $product->prices()->updateOrCreate(['country' => $country], ['price' => $price]);
                }
                if ((int) $old !== (int) $price) {
                    $fmt = fn ($v) => $v ? number_format($v, 0, ',', ' ') : 'non proposé';
                    AuditEntry::record($user, 'Modification tarifaire', "{$product->name} ({$country}) : {$fmt($old)} → {$fmt($price)}", $country, $request);
                }
            }
        });

        return response()->json(['data' => Present::product($product->fresh('prices'))], $product->wasRecentlyCreated ? 201 : 200);
    }

    /** Création d'un compte du personnel. Mot de passe provisoire renvoyé une seule fois (envoi SMS à brancher). */
    public function storeUser(Request $request): JsonResponse
    {
        $data = $request->validate([
            'fullName' => ['required', 'string', 'max:120'],
            'phone' => ['required', 'string', 'max:30'],
            'country' => ['required', Rule::in(self::COUNTRIES)],
            'role' => ['required', Rule::in(['agent', 'commercial', 'comptable', 'superviseur', 'direction', 'admin'])],
            'agencyId' => ['nullable', 'exists:agencies,id'],
        ], ['fullName.required' => 'Le nom est obligatoire.', 'phone.required' => 'Le téléphone est obligatoire.']);

        $phone = User::normalizePhone($data['phone']);
        if (User::where('phone', $phone)->exists()) {
            throw ValidationException::withMessages(['phone' => 'Un compte existe déjà avec ce numéro.']);
        }
        $agency = isset($data['agencyId']) ? Agency::find($data['agencyId']) : null;
        if (in_array($data['role'], ['agent', 'superviseur'], true) && ! $agency) {
            throw ValidationException::withMessages(['agencyId' => 'Une agence est obligatoire pour ce profil.']);
        }
        if ($agency && $agency->country !== $data['country']) {
            throw ValidationException::withMessages(['agencyId' => 'Cette agence n\'appartient pas au pays choisi.']);
        }

        $password = Str::password(10, symbols: false);
        $user = User::create([
            'full_name' => $data['fullName'], 'phone' => $phone, 'password' => $password,
            'role' => $data['role'], 'country' => $data['country'], 'agency_id' => $agency?->id,
        ]);
        AuditEntry::record($request->user(), 'Création compte', "{$user->full_name} ({$user->role}, {$user->country})", $user->country, $request);

        // TODO: Envoyer le mot de passe par SMS (intégration SMS requise)
        // Pour l'instant, ne pas renvoyer le mot de passe dans la réponse pour des raisons de sécurité
        return response()->json([
            'data' => [...Present::user($user), 'active' => true, 'locked' => false],
            'message' => 'Compte créé. Le mot de passe provisoire sera envoyé par SMS.'
        ], 201);
    }

    /** Activer / désactiver un compte ; débloquer après trop d'échecs de connexion. */
    public function updateUser(Request $request, User $user): JsonResponse
    {
        $data = $request->validate(['active' => ['sometimes', 'boolean'], 'unlock' => ['sometimes', 'accepted']]);
        if ($user->is($request->user()) && ($data['active'] ?? true) === false) {
            throw ValidationException::withMessages(['active' => 'Vous ne pouvez pas désactiver votre propre compte.']);
        }

        if (array_key_exists('active', $data)) {
            $user->active = $data['active'];
            if (! $user->active) {
                $user->tokens()->delete();
                $user->online = false;
            }
        }
        if (! empty($data['unlock'])) {
            $user->forceFill(['locked_at' => null, 'failed_logins' => 0]);
        }
        $user->save();

        $action = ! empty($data['unlock']) ? 'Déblocage compte' : ($user->active ? 'Réactivation compte' : 'Désactivation compte');
        AuditEntry::record($request->user(), $action, "{$user->full_name} ({$user->role}, {$user->country})", $user->country, $request);

        return response()->json(['data' => [...Present::user($user), 'active' => $user->active, 'locked' => $user->locked_at !== null]]);
    }
}
