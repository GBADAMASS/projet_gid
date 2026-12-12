<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Tournee;
use App\Services\CommercialTraceService;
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

    /** Clôture de la tournée : commentaire du commercial et bilan figé (prospects, échanges, kilomètres). */
    public function end(Request $request, CommercialTraceService $trace): JsonResponse
    {
        $data = $request->validate(['comment' => ['nullable', 'string', 'max:1000']]);
        $tournee = Tournee::where('user_id', $request->user()->id)->whereNull('ended_at')->latest('started_at')->firstOrFail();
        $tournee->ended_at = now();
        $tournee->update([
            'ended_at' => $tournee->ended_at,
            'comment' => $data['comment'] ?? null,
            'summary' => $trace->tourneeSummary($tournee),
        ]);

        return response()->json(['data' => Present::tournee($tournee->fresh())]);
    }

    public function cancel(Request $request): JsonResponse
    {
        Tournee::where('user_id', $request->user()->id)->whereNull('ended_at')->delete();

        return response()->json(null, 204);
    }
}
