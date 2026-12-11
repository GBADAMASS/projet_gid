<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ClientNotification;
use App\Models\Visit;
use App\Support\Present;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Visites de l'agent (écran 24) et notifications du client (écran 15). */
class FieldController extends Controller
{
    /** Enregistre le résultat des visites du jour : visité, ou non visité avec motif. */
    public function saveVisits(Request $request): JsonResponse
    {
        $data = $request->validate([
            'visits' => ['required', 'array'],
            'visits.*.id' => ['required'],
            'visits.*.done' => ['required', 'boolean'],
            'visits.*.reason' => ['nullable', 'string', 'max:200', 'required_if:visits.*.done,false'],
        ], ['visits.*.reason.required_if' => 'Indiquez le motif de chaque visite non effectuée.']);

        $saved = DB::transaction(fn () => collect($data['visits'])->map(function ($item) use ($request) {
            $visit = Visit::where('agent_id', $request->user()->id)->findOrFail($item['id']);
            $visit->update(['done' => $item['done'], 'reason' => $item['done'] ? null : $item['reason']]);
            $visit->client()->update(['visit_status' => $item['done'] ? 'visite' : 'non_visite']);

            return Present::visit($visit);
        }));

        return response()->json(['data' => $saved]);
    }

    public function readNotifications(Request $request): JsonResponse
    {
        ClientNotification::where('user_id', $request->user()->id)->whereNull('read_at')->update(['read_at' => now()]);

        return response()->json(null, 204);
    }
}
