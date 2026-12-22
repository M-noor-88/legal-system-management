<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Enums\CaseStatus;
use App\Enums\ClientType;
use App\Enums\InvoiceStatus;
use App\Enums\LegalRequestStatus;
use App\Models\Client;
use App\Models\Invoice;
use App\Models\LegalCase;
use App\Models\LegalRequest;
use App\Models\Lookup;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The record half of the global search (Ctrl+K). Pages and actions are matched
 * in the browser from the navigation config; this answers for records.
 *
 * Every group is searched through the SAME gate and the SAME `visibleTo()`
 * scope as the list screen it stands for, so a search can never return a row
 * its list would hide. Each group's OR conditions are grouped in one closure —
 * an ungrouped `orWhere` after a scope is exactly how a search escapes it.
 *
 * Matching is Arabic-aware on both sides: diacritics and tatweel are dropped
 * and أ/إ/آ/ٱ → ا, ة → ه, ى → ي, so «مؤسسه البيان» finds «مؤسسة البيان».
 */
class SearchController extends Controller
{
    private const PER_GROUP = 6;

    private const MIN_LENGTH = 2;

    private const MAX_LENGTH = 100;

    /** Harakat (U+064B–U+065F), superscript alef (U+0670) and tatweel (U+0640). */
    private const DIACRITICS = "[\u{064B}-\u{065F}\u{0670}\u{0640}]";

    private const FOLD_FROM = 'أإآٱةى';

    private const FOLD_TO = 'ااااهي';

    public function __invoke(Request $request): JsonResponse
    {
        $raw = $request->query('q');
        $q   = is_string($raw) ? trim(mb_substr($raw, 0, self::MAX_LENGTH)) : '';

        if (mb_strlen($q) < self::MIN_LENGTH) {
            return response()->json(['query' => $q, 'groups' => []]);
        }

        /** @var User $user */
        $user   = $request->user();
        $needle = '%'.addcslashes($this->fold($q), '\\%_').'%';

        $groups = array_values(array_filter([
            $this->cases($user, $q, $needle),
            $this->clients($user, $needle),
            $this->invoices($user, $q, $needle),
            $this->requests($user, $q, $needle),
        ]));

        return response()->json(['query' => $q, 'groups' => $groups]);
    }

    /** @return array<string, mixed>|null */
    private function cases(User $user, string $q, string $needle): ?array
    {
        if (! $user->hasPermission('cases.viewAny') || $user->permissionScope('cases.view') === null) {
            return null;
        }

        $types = Lookup::labels('case_type');

        $items = LegalCase::query()->visibleTo($user)
            ->with('client:id,name,company_name')
            ->where(function (Builder $w) use ($needle): void {
                $this->match($w, 'legal_cases.case_number', $needle);
                $this->match($w, 'legal_cases.subject', $needle);
                $this->match($w, 'legal_cases.najiz_case_number', $needle);
                $w->orWhereHas('client', fn (Builder $c) => $this->clientNameMatch($c, $needle));
            })
            ->orderByRaw('CASE WHEN LOWER(legal_cases.case_number) = LOWER(?) THEN 0 ELSE 1 END', [$q])
            ->latest('legal_cases.created_at')
            ->limit(self::PER_GROUP)
            ->get(['legal_cases.id', 'legal_cases.case_number', 'legal_cases.subject', 'legal_cases.type', 'legal_cases.status', 'legal_cases.client_id'])
            ->map(fn (LegalCase $c) => [
                'id'       => $c->id,
                'code'     => $c->case_number,
                'title'    => $c->subject,
                'subtitle' => implode(' · ', array_filter([$this->clientName($c->client), $types[$c->type] ?? null])),
                'status'   => ['label' => $c->status->label(), 'tone' => $this->caseTone($c->status)],
                'href'     => "/cases/{$c->id}",
            ])
            ->all();

        return $this->group('cases', 'القضايا', $items);
    }

    /** @return array<string, mixed>|null */
    private function clients(User $user, string $needle): ?array
    {
        if (! $user->hasPermission('clients.viewAny') || ! $user->hasPermission('clients.view')) {
            return null;
        }

        $items = Client::query()
            // Count only the cases this user may open — an unscoped count
            // would tell an own-scope user how many cases a client has with
            // other lawyers.
            ->withCount(['cases' => fn (Builder $q) => $q->visibleTo($user)])
            ->where(function (Builder $w) use ($needle): void {
                $this->clientNameMatch($w, $needle);
                foreach (['clients.phone', 'clients.email', 'clients.national_id', 'clients.commercial_reg', 'clients.tax_number'] as $column) {
                    $this->match($w, $column, $needle);
                }
            })
            ->orderBy('clients.company_name')
            ->orderBy('clients.name')
            ->limit(self::PER_GROUP)
            ->get(['clients.id', 'clients.name', 'clients.company_name', 'clients.type'])
            ->map(function (Client $c): array {
                $company = $c->type === ClientType::Company || $c->type === ClientType::Company->value;

                return [
                    'id'       => $c->id,
                    'code'     => null,
                    'title'    => $this->clientName($c),
                    'subtitle' => implode(' · ', array_filter([
                        $company ? 'شركة' : 'فرد',
                        $company && $c->company_name ? $c->name : null,
                        $c->cases_count ? "قضايا {$c->cases_count}" : 'لا قضايا',
                    ])),
                    'status'   => null,
                    'icon'     => $company ? 'company' : 'person',
                    'href'     => "/clients/{$c->id}",
                ];
            })
            ->all();

        return $this->group('clients', 'العملاء', $items);
    }

    /** @return array<string, mixed>|null */
    private function invoices(User $user, string $q, string $needle): ?array
    {
        $scope = $user->permissionScope('finance.invoices.view');

        if (! $user->hasPermission('finance.invoices.viewAny') || $scope === null) {
            return null;
        }

        $items = Invoice::query()
            ->with('client:id,name,company_name')
            // InvoicePolicy::view — 'own' is an invoice on a case the user leads.
            ->when($scope === 'own', fn (Builder $b) => $b->whereHas(
                'contract.case',
                fn (Builder $c) => $c->where('lawyer_id', $user->id),
            ))
            ->where(function (Builder $w) use ($needle): void {
                $this->match($w, 'invoices.invoice_number', $needle);
                $w->orWhereHas('client', fn (Builder $c) => $this->clientNameMatch($c, $needle));
            })
            ->orderByRaw('CASE WHEN LOWER(invoices.invoice_number) = LOWER(?) THEN 0 ELSE 1 END', [$q])
            ->latest('invoices.issued_at')
            ->limit(self::PER_GROUP)
            ->get(['invoices.id', 'invoices.invoice_number', 'invoices.client_id', 'invoices.total', 'invoices.status'])
            ->map(fn (Invoice $i) => [
                'id'       => $i->id,
                'code'     => $i->invoice_number,
                'title'    => $this->clientName($i->client) ?? 'فاتورة',
                'subtitle' => 'الإجمالي '.number_format((float) $i->total, 2).' ر.س',
                'status'   => ['label' => $i->status->label(), 'tone' => $this->invoiceTone($i->status)],
                'href'     => "/finance/invoices/{$i->id}",
            ])
            ->all();

        return $this->group('invoices', 'الفواتير', $items);
    }

    /** @return array<string, mixed>|null */
    private function requests(User $user, string $q, string $needle): ?array
    {
        // hasPermission() already answers false for a module this office lacks.
        if (! $user->hasPermission('advisory.requests.viewAny') || $user->permissionScope('advisory.requests.view') === null) {
            return null;
        }

        $items = LegalRequest::query()->visibleTo($user)
            ->with('client:id,name,company_name')
            ->where(function (Builder $w) use ($needle): void {
                $this->match($w, 'legal_requests.request_number', $needle);
                $this->match($w, 'legal_requests.subject', $needle);
                $w->orWhereHas('client', fn (Builder $c) => $this->clientNameMatch($c, $needle));
            })
            ->orderByRaw('CASE WHEN LOWER(legal_requests.request_number) = LOWER(?) THEN 0 ELSE 1 END', [$q])
            ->latest('legal_requests.created_at')
            ->limit(self::PER_GROUP)
            ->get(['legal_requests.id', 'legal_requests.request_number', 'legal_requests.subject', 'legal_requests.status', 'legal_requests.client_id'])
            ->map(fn (LegalRequest $r) => [
                'id'       => $r->id,
                'code'     => $r->request_number,
                'title'    => $r->subject,
                'subtitle' => $this->clientName($r->client) ?? '',
                'status'   => ['label' => $r->status->label(), 'tone' => $this->requestTone($r->status)],
                'href'     => "/advisory/requests/{$r->id}",
            ])
            ->all();

        return $this->group('requests', 'الطلبات القانونية', $items);
    }

    /* ── Matching ───────────────────────────────────────────────────────── */

    /** OR-adds a folded, case-insensitive substring match on one column. */
    private function match(Builder $query, string $column, string $needle): void
    {
        $query->orWhereRaw(
            "translate(regexp_replace(COALESCE({$column}, ''), ?, '', 'g'), ?, ?) ILIKE ?",
            [self::DIACRITICS, self::FOLD_FROM, self::FOLD_TO, $needle],
        );
    }

    private function clientNameMatch(Builder $query, string $needle): void
    {
        $query->where(function (Builder $w) use ($needle): void {
            $this->match($w, 'clients.name', $needle);
            $this->match($w, 'clients.company_name', $needle);
        });
    }

    /** The same folding as the SQL expression in match(), applied to the query. */
    private function fold(string $value): string
    {
        $value = preg_replace('/'.self::DIACRITICS.'/u', '', $value) ?? $value;

        return mb_strtolower(strtr($value, [
            'أ' => 'ا', 'إ' => 'ا', 'آ' => 'ا', 'ٱ' => 'ا', 'ة' => 'ه', 'ى' => 'ي',
        ]));
    }

    /* ── Presentation ───────────────────────────────────────────────────── */

    /**
     * @param  list<array<string, mixed>>  $items
     * @return array<string, mixed>|null
     */
    private function group(string $key, string $label, array $items): ?array
    {
        return $items === [] ? null : ['key' => $key, 'label' => $label, 'items' => $items];
    }

    private function clientName(?Client $client): ?string
    {
        return $client ? ($client->company_name ?: $client->name) : null;
    }

    private function caseTone(CaseStatus $status): string
    {
        return match ($status) {
            CaseStatus::Suspended => 'warning',
            CaseStatus::Closed    => 'neutral',
            CaseStatus::Completed => 'success',
            default               => 'info',
        };
    }

    private function invoiceTone(InvoiceStatus $status): string
    {
        return match ($status) {
            InvoiceStatus::Paid          => 'success',
            InvoiceStatus::PartiallyPaid => 'warning',
            InvoiceStatus::Overdue       => 'danger',
            InvoiceStatus::Draft         => 'neutral',
            default                      => 'info',
        };
    }

    private function requestTone(LegalRequestStatus $status): string
    {
        return match ($status) {
            LegalRequestStatus::UnderReview, LegalRequestStatus::PendingClient => 'warning',
            LegalRequestStatus::Completed, LegalRequestStatus::Converted       => 'success',
            LegalRequestStatus::Cancelled, LegalRequestStatus::New             => 'neutral',
            default                                                            => 'info',
        };
    }
}
