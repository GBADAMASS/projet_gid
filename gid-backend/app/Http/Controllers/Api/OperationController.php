<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Operation;
use App\Services\PaymentService;
use App\Support\Present;
use App\Support\Visibility;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class OperationController extends Controller
{
    public function __construct(private readonly PaymentService $payments) {}

    private static function rules(string $prefix = ''): array
    {
        return [
            $prefix.'uuid' => ['nullable', 'uuid'],
            $prefix.'clientId' => ['required'],
            $prefix.'purchaseId' => ['required'],
            $prefix.'amount' => ['required', 'integer', 'min:100'],
            $prefix.'method' => ['required', Rule::in(Operation::METHODS)],
            $prefix.'receiptNumber' => ['required', 'string', 'min:4', 'max:30'],
            $prefix.'capturedAt' => ['nullable', 'date'],
        ];
    }

    private const MESSAGES = [
        'amount.min' => 'Montant minimum : 100 FCFA.',
        'receiptNumber.required' => 'Le numéro du reçu physique est obligatoire.',
        'receiptNumber.min' => 'Le numéro du reçu doit comporter au moins 4 caractères.',
    ];

    public function show(Request $request, string $id): JsonResponse
    {
        $op = Visibility::for($request->user())->operations()->with('validator')->findOrFail($id);

        return response()->json(['data' => Present::operation($op)]);
    }

    /** Écran 22 — paiement saisi en ligne par l'agent. */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate(self::rules(), self::MESSAGES);
        $op = $this->payments->declare($request->user(), $data);

        return response()->json(['data' => Present::operation($op)], 201);
    }

    /**
     * Envoi en lot de la file hors ligne. Chaque paiement est traité seul :
     * les refus (reçu déjà utilisé…) sont renvoyés avec leur motif, les autres sont enregistrés.
     */
    public function sync(Request $request): JsonResponse
    {
        $request->validate(['operations' => ['required', 'array', 'max:200']]);
        $synced = [];
        $failed = [];

        foreach ($request->input('operations') as $item) {
            $uuid = is_array($item) ? ($item['uuid'] ?? '') : '';
            try {
                $data = Validator::make(is_array($item) ? $item : [], [...self::rules(), 'uuid' => ['required', 'uuid']], self::MESSAGES)->validate();
                $synced[] = Present::operation($this->payments->declare($request->user(), $data));
            } catch (ValidationException $e) {
                $failed[] = ['uuid' => $uuid, 'message' => collect($e->errors())->flatten()->first()];
            }
        }

        return response()->json(['synced' => $synced, 'failed' => $failed]);
    }

    /** Écran 27 — validation comptable. */
    public function validateOperation(Request $request, string $id): JsonResponse
    {
        $op = Visibility::for($request->user())->operations()->findOrFail($id);

        return response()->json(['data' => Present::operation($this->payments->validate($request->user(), $op))]);
    }

    /** Écran 27 — rejet avec motif obligatoire. */
    public function reject(Request $request, string $id): JsonResponse
    {
        $op = Visibility::for($request->user())->operations()->findOrFail($id);
        $data = $request->validate([
            'reason' => ['required', Rule::in(Operation::REJECT_REASONS)],
            'comment' => ['nullable', 'string', 'max:500'],
        ], ['reason.required' => 'Le motif du rejet est obligatoire.', 'reason.in' => 'Motif de rejet inconnu.']);

        return response()->json(['data' => Present::operation($this->payments->reject($request->user(), $op, $data['reason'], $data['comment'] ?? null))]);
    }
}
