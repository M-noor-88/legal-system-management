<?php

namespace App\Support\Integrity;

use App\Support\Integrity\Invariants\Advisory;
use App\Support\Integrity\Invariants\Files;
use App\Support\Integrity\Invariants\Finance;
use App\Support\Integrity\Invariants\Litigation;
use App\Support\Integrity\Invariants\Platform;
use Illuminate\Support\Collection;

/**
 * Every invariant the system promises (roadmap §3, layer 3). Each roadmap
 * section appends the rules its cascades keep true — a rule written in a
 * section's integrity matrix but missing here is a rule nobody checks.
 *
 * Code-owned and closed, like the permission catalogue: the list is the
 * contract, so it lives in one place rather than being discovered.
 */
final class InvariantRegistry
{
    /** @var list<class-string<Invariant>> */
    public const INVARIANTS = [
        Finance\InvoiceLedgerReconciles::class,
        Finance\InvoicePaidStatusMatchesReceipts::class,
        Finance\InvoiceOverdueAgreesWithDueDate::class,
        Finance\InstallmentMatchesItsInvoice::class,
        Finance\ContractCompletionMatchesInstallments::class,
        Finance\DocumentNumbersAreContiguous::class,
        Finance\LiveInvoicePerInstallmentIsUnique::class,
        Finance\InvoiceChainBelongsToOneClient::class,
        Litigation\HeldHearingsHaveMinutes::class,
        Litigation\TaskOverdueAgreesWithDueDate::class,
        Litigation\ClosedCaseHasNoUpcomingHearing::class,
        Advisory\RequestLinksHold::class,
        Advisory\DerivedContractStageMatchesRequests::class,
        Advisory\ContactsAndConfidentialityHold::class,
        Advisory\ObligationOverdueAgreesWithDueDate::class,
        Advisory\ContractExpiryAgreesWithEndDate::class,
        Files\FileRowsHaveFiles::class,
        Platform\SingleOfficeSettingsRow::class,
        Platform\AtLeastOneActiveSuperUser::class,
        Platform\NoSessionForInactiveUser::class,
        Platform\EmailsAreLowercaseAndUnique::class,
    ];

    /** @return Collection<int, Invariant> */
    public static function all(?string $module = null): Collection
    {
        return collect(self::INVARIANTS)
            ->map(fn (string $class) => app($class))
            ->when($module !== null, fn (Collection $c) => $c->filter(fn (Invariant $i) => $i->module() === $module))
            ->values();
    }

    /** @return list<string> */
    public static function modules(): array
    {
        return self::all()->map(fn (Invariant $i) => $i->module())->unique()->values()->all();
    }

    /**
     * Run the invariants and return what each found.
     *
     * @return Collection<int, array{invariant: Invariant, violations: Collection<int, Violation>}>
     */
    public static function check(?string $module = null): Collection
    {
        return self::all($module)->map(fn (Invariant $i) => [
            'invariant'  => $i,
            'violations' => $i->violations(),
        ]);
    }
}
