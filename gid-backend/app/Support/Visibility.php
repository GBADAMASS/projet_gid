<?php

namespace App\Support;

use App\Models\Agency;
use App\Models\Alert;
use App\Models\AuditEntry;
use App\Models\Client;
use App\Models\ClientScore;
use App\Models\CollectionCase;
use App\Models\Commission;
use App\Models\CommissionRate;
use App\Models\Installment;
use App\Models\InstallmentContract;
use App\Models\Operation;
use App\Models\PaymentPlan;
use App\Models\Prospect;
use App\Models\User;
use App\Models\Visit;
use Illuminate\Database\Eloquent\Builder;

/**
 * Périmètre de données d'un utilisateur (section A : isolation stricte par pays).
 *
 * - direction, admin : tous les pays (vue consolidée) ;
 * - commercial : ses prospects uniquement, sans accès aux clients ni aux opérations ;
 * - comptable, superviseur : leur pays uniquement ;
 * - agent : ses clients affectés et ses opérations ;
 * - client : son dossier et ses opérations.
 *
 * Toute lecture de données passe par cette classe : aucun contrôleur ne requête une table « terrain » sans elle.
 */
class Visibility
{
    public function __construct(private readonly User $user) {}

    public static function for(User $user): self
    {
        return new self($user);
    }

    /** Pays visibles ; null = tous. */
    public function countries(): ?array
    {
        return $this->user->canConsolidate() ? null : [$this->user->country];
    }

    private function inCountries(Builder $q, string $column = 'country'): Builder
    {
        $countries = $this->countries();

        return $countries === null ? $q : $q->whereIn($column, $countries);
    }

    public function clients(): Builder
    {
        $q = Client::query();

        return match ($this->user->role) {
            'client' => $q->where('user_id', $this->user->id),
            'agent' => $q->where('agent_id', $this->user->id),
            'commercial' => $q->whereRaw('1 = 0'),
            default => $this->inCountries($q),
        };
    }

    /** Prospects du commercial (module prospection) ; les autres profils voient ceux de leur pays. */
    public function prospects(): Builder
    {
        $q = Prospect::query();

        return match ($this->user->role) {
            'client' => $q->whereRaw('1 = 0'),
            'commercial' => $q->where('commercial_id', $this->user->id),
            default => $this->inCountries($q),
        };
    }

    public function operations(): Builder
    {
        $q = Operation::query();

        return match ($this->user->role) {
            'client' => $q->whereIn('client_id', $this->clients()->select('id')),
            'agent' => $q->where('agent_id', $this->user->id),
            'commercial' => $q->whereRaw('1 = 0'),
            default => $this->inCountries($q),
        };
    }

    public function paymentPlans(): Builder
    {
        return $this->inCountries(PaymentPlan::query(), 'country_code');
    }

    public function installmentContracts(): Builder
    {
        return $this->inCountries(InstallmentContract::query(), 'country_code');
    }

    public function installments(): Builder
    {
        return $this->inCountries(Installment::query(), 'country_code');
    }

    public function clientScores(): Builder
    {
        return $this->inCountries(ClientScore::query(), 'country_code');
    }

    public function collectionCases(): Builder
    {
        return $this->inCountries(CollectionCase::query(), 'country_code');
    }

    public function commissions(): Builder
    {
        return $this->inCountries(Commission::query(), 'country_code');
    }

    public function commissionRates(): Builder
    {
        return $this->inCountries(CommissionRate::query(), 'country_code');
    }

    /** Agents de terrain visibles. */
    public function agents(): Builder
    {
        $q = User::query()->where('role', 'agent');

        return match ($this->user->role) {
            // Le client voit seulement le nom des agents qui ont encaissé ses paiements.
            'client' => $q->whereIn('id', $this->operations()->select('agent_id')),
            'agent' => $q->where('agency_id', $this->user->agency_id),
            default => $this->inCountries($q),
        };
    }

    /** Commerciaux de terrain (module K) dont l'utilisateur peut suivre la traçabilité. */
    public function commercials(): Builder
    {
        $q = User::query()->where('role', 'commercial');

        return match ($this->user->role) {
            'commercial' => $q->where('id', $this->user->id),
            'superviseur', 'direction', 'admin' => $this->inCountries($q),
            default => $q->whereRaw('1 = 0'),
        };
    }

    public function agencies(): Builder
    {
        return $this->inCountries(Agency::query());
    }

    public function visits(): Builder
    {
        $q = Visit::query();

        return match ($this->user->role) {
            'client' => $q->whereRaw('1 = 0'),
            'agent' => $q->where('agent_id', $this->user->id),
            default => $q->whereIn('client_id', $this->clients()->select('id')),
        };
    }

    public function alerts(): Builder
    {
        $q = Alert::query();

        return $this->user->hasRole('client', 'agent') ? $q->whereRaw('1 = 0') : $this->inCountries($q);
    }

    public function audit(): Builder
    {
        $q = AuditEntry::query();

        return $this->user->hasRole('admin', 'superviseur', 'direction') ? $this->inCountries($q) : $q->whereRaw('1 = 0');
    }

    /** Vérifie qu'un pays fait partie du périmètre (403 sinon). */
    public function assertCountry(string $country): void
    {
        $countries = $this->countries();
        abort_unless($countries === null || in_array($country, $countries, true), 403, 'Ce pays ne fait pas partie de votre périmètre.');
    }
}
