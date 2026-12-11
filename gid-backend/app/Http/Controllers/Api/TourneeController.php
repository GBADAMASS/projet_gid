<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Tournee;
use App\Support\Present;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Tournée du commercial (écran 50) : une seule en cours par utilisateur. */
class TourneeController extends Controller
{
    public function current(Request $request): JsonResponse
    {
        $tournee = Tournee::where('user_id', $request->user()->id)->whereNull('ended_at')->latest('started_at')->first();

        return response()->json(['data' => $tournee ? Present::tournee($tournee) : null]);
    }

    public function start(Request $request): JsonResponse
    {
        $data = $request->validate([
            'position' => ['required', 'array'],
            'position.lat' => ['required', 'numeric'],
            'position.lng' => ['required', 'numeric'],
            'position.accuracy' => ['nullable', 'numeric'],
            'position.label' => ['nullable', 'string', 'max:160'],
            'selfie' => ['nullable', 'string', 'max:2000000'],
        ]);

        $user = $request->user();
        $tournee = Tournee::create([
            'user_id' => $user->id,
            'country' => $user->country,
            'started_at' => now(),
            'position' => $data['position'],
            'selfie' => $data['selfie'] ?? null,
        ]);

        return response()->json(['data' => Present::tournee($tournee)], 201);
    }

    public function end(Request $request): JsonResponse
    {
        $tournee = Tournee::where('user_id', $request->user()->id)->whereNull('ended_at')->latest('started_at')->firstOrFail();
        $tournee->update(['ended_at' => now()]);

        return response()->json(['data' => Present::tournee($tournee->fresh())]);
    }

    public function cancel(Request $request): JsonResponse
    {
        Tournee::where('user_id', $request->user()->id)->whereNull('ended_at')->delete();

        return response()->json(null, 204);
    }
}
