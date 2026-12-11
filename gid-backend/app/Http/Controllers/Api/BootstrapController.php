<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\ClientNotification;
use App\Models\Product;
use App\Support\Present;
use App\Support\Visibility;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BootstrapController extends Controller
{
    private const COUNTRIES = ['TG', 'NE', 'ML'];

    private const MONTHS = [1 => 'Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.'];

    /** Catalogue public (avant connexion) : catégories, articles et prix par pays. */
    public function catalog(): JsonResponse
    {
        return response()->json(self::catalogPayload());
    }

    /**
     * Toutes les données visibles par l'utilisateur connecté, en un seul appel.
     * Le périmètre est calculé côté serveur (Visibility) : le front ne reçoit jamais de données hors périmètre.
     */
    public function show(Request $request): JsonResponse
    {
        $user = $request->user();
        $v = Visibility::for($user);

        $operations = $v->operations()->with('validator:id,full_name')->orderByDesc('captured_at')->get();

        return response()->json([
            ...self::catalogPayload(),
            'agencies' => $v->agencies()->orderBy('id')->get()->map(fn ($a) => Present::agency($a)),
            'agents' => $v->agents()->orderBy('id')->get()->map(fn ($a) => Present::agent($a)),
            'clients' => $v->clients()->with('purchases')->orderBy('dossier')->get()->map(fn ($c) => Present::client($c)),
            'operations' => $operations->map(fn ($o) => Present::operation($o)),
            'visits' => $v->visits()->orderByDesc('date')->get()->map(fn ($x) => Present::visit($x)),
            'alerts' => $v->alerts()->orderByDesc('at')->get()->map(fn ($a) => Present::alert($a)),
            'audit' => $v->audit()->orderByDesc('at')->limit(300)->get()->map(fn ($e) => Present::audit($e)),
            'notifications' => ClientNotification::where('user_id', $user->id)->orderByDesc('at')->get()->map(fn ($n) => Present::notification($n)),
            ...$this->stats($v),
        ]);
    }

    public static function catalogPayload(): array
    {
        return [
            'categories' => Category::orderBy('id')->get()->map(fn ($c) => Present::category($c)),
            'products' => Product::with('prices')->orderBy('id')->get()->map(fn ($p) => Present::product($p)),
        ];
    }

    /**
     * Recettes validées des 6 derniers mois (millions FCFA) et synthèse déclaré / reçu / validé du mois.
     * « Reçu » = opérations arrivées sur le serveur et non rejetées (en attendant un module de remise de caisse).
     */
    private function stats(Visibility $v): array
    {
        $from = now()->startOfMonth()->subMonths(5);
        $ops = $v->operations()->where('captured_at', '>=', $from)->get(['country', 'amount', 'validation', 'sync', 'captured_at', 'validated_at']);

        $monthly = [];
        for ($i = 0; $i < 6; $i++) {
            $m = $from->copy()->addMonths($i);
            $row = ['month' => self::MONTHS[$m->month]];
            foreach (self::COUNTRIES as $c) {
                $sum = $ops->where('country', $c)->where('validation', 'valide')
                    ->filter(fn ($o) => $o->validated_at?->isSameMonth($m))->sum('amount');
                $row[$c] = round($sum / 1_000_000, 1);
            }
            $monthly[] = $row;
        }

        $cash = [];
        $month = $ops->filter(fn ($o) => $o->captured_at->isSameMonth(now()));
        foreach (self::COUNTRIES as $c) {
            $mine = $month->where('country', $c);
            $cash[$c] = [
                'declared' => (int) $mine->sum('amount'),
                'received' => (int) $mine->where('sync', 'synchronise')->where('validation', '!=', 'rejete')->sum('amount'),
                'validated' => (int) $mine->where('validation', 'valide')->sum('amount'),
            ];
        }

        return ['monthlyRevenue' => $monthly, 'cashSummary' => $cash];
    }
}
