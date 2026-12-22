<?php

namespace App\Support\Portal;

use App\Enums\HearingStatus;
use App\Models\Document;
use App\Models\Hearing;
use App\Models\LegalCase;
use App\Models\Lookup;
use App\Models\Receipt;

/**
 * What the client portal is allowed to see of a case, a hearing, a document
 * and a receipt — hand-shaped arrays, never raw Eloquent rows.
 *
 * Two layers, on purpose (same doctrine as PortalObligationController):
 *  1. the controllers read ONLY the columns listed in the `*_COLUMNS`
 *     constants below, so an internal column is never fetched at all;
 *  2. the methods here build the payload key by key, so a column added to a
 *     select later still does not reach the wire unless it is named here.
 *
 * Deliberately absent: a case's `description`, `closing_note`, `client_role`,
 * `najiz_url` and the raw `lawyer_id`; a hearing's `notes`, `reminder_days`,
 * `reminder_sent_at` and `lawyer_id`; a receipt's `notes`, `created_by` and
 * `reference_number`; a document's `uploaded_by` and `file_path`.
 *
 * Lookup-backed fields (case type, hearing type, hearing result, payment
 * method) travel with their Arabic label resolved here — including a value
 * the office has since disabled — so the portal never needs a hard-coded map.
 * One instance per request: the label maps are memoised on the instance.
 */
final class PortalShapes
{
    /** Columns read for a case — `lawyer_id`/`court_id` only to eager-load names. */
    public const CASE_COLUMNS = [
        'id', 'client_id', 'case_number', 'subject', 'type', 'status', 'outcome',
        'court_id', 'court_division', 'lawyer_id', 'najiz_case_number',
        'filed_at', 'closed_at', 'created_at',
    ];

    public const HEARING_COLUMNS = [
        'id', 'case_id', 'court_id', 'court_division', 'type', 'scheduled_at', 'status',
    ];

    public const DOCUMENT_COLUMNS = [
        'id', 'case_id', 'name', 'file_type', 'file_size', 'is_client_upload',
        'is_shared_with_client', 'created_at',
    ];

    public const RECEIPT_COLUMNS = [
        'id', 'invoice_id', 'receipt_number', 'amount_collected', 'payment_method', 'paid_at',
    ];

    /** @var array<string, array<string, string>> */
    private array $labels = [];

    /** @return array<string, mixed> */
    public function caseRow(LegalCase $case): array
    {
        return [
            'id'                => $case->id,
            'case_number'       => $case->case_number,
            'subject'           => $case->subject,
            'type'              => $case->type,
            'type_label'        => $this->label('case_type', $case->type),
            'status'            => $case->status?->value,
            'status_label'      => $case->status?->label(),
            'outcome_label'     => $case->outcome?->label(),
            'court'             => $case->court ? ['id' => $case->court->id, 'name' => $case->court->name] : null,
            'court_division'    => $case->court_division,
            'lawyer_name'       => $case->lawyer?->name,
            'najiz_case_number' => $case->najiz_case_number,
            'filed_at'          => $case->filed_at?->toDateString(),
            'closed_at'         => $case->closed_at?->toDateString(),
        ];
    }

    /** @return array<string, mixed> */
    public function hearingRow(Hearing $hearing): array
    {
        $completed = $hearing->status === HearingStatus::Completed;

        return [
            'id'             => $hearing->id,
            'scheduled_at'   => $hearing->scheduled_at?->toISOString(),
            'type'           => $hearing->type,
            'type_label'     => $this->label('hearing_type', $hearing->type),
            'status'         => $hearing->status?->value,
            'status_label'   => $hearing->status?->label(),
            // The outcome of a sitting is told only once it has been held.
            'result_label'   => $completed && $hearing->relationLoaded('minutes') && $hearing->minutes
                ? $this->label('hearing_result', $hearing->minutes->result)
                : null,
            'court'          => $hearing->court ? ['id' => $hearing->court->id, 'name' => $hearing->court->name] : null,
            'court_division' => $hearing->court_division,
            'legal_case'     => $hearing->relationLoaded('legalCase') && $hearing->legalCase ? [
                'id'          => $hearing->legalCase->id,
                'case_number' => $hearing->legalCase->case_number,
                'subject'     => $hearing->legalCase->subject,
            ] : null,
        ];
    }

    /** @return array<string, mixed> */
    public function documentRow(Document $document): array
    {
        return [
            'id'               => $document->id,
            'name'             => $document->name,
            'file_type'        => $document->file_type,
            'file_size'        => $document->file_size,
            'is_client_upload' => (bool) $document->is_client_upload,
            'created_at'       => $document->created_at?->toISOString(),
            'case'             => $document->relationLoaded('case') && $document->case ? [
                'id'          => $document->case->id,
                'case_number' => $document->case->case_number,
                'subject'     => $document->case->subject,
            ] : null,
        ];
    }

    /** @return array<string, mixed> */
    public function receiptRow(Receipt $receipt): array
    {
        return [
            'id'                   => $receipt->id,
            'receipt_number'       => $receipt->receipt_number,
            'amount_collected'     => $receipt->amount_collected,
            'paid_at'              => $receipt->paid_at?->toDateString(),
            'payment_method'       => $receipt->payment_method,
            'payment_method_label' => $this->label('payment_method', $receipt->payment_method),
        ];
    }

    private function label(string $group, ?string $key): ?string
    {
        if ($key === null || $key === '') {
            return null;
        }

        $this->labels[$group] ??= Lookup::labels($group);

        return $this->labels[$group][$key] ?? $key;
    }
}
