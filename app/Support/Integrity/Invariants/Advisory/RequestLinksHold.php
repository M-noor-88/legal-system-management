<?php

namespace App\Support\Integrity\Invariants\Advisory;

use App\Enums\LegalRequestStatus;
use App\Models\LegalRequest;
use App\Support\Integrity\Invariant;
use Illuminate\Support\Collection;

/**
 * The request's two structural links (CLAUDE.md, D-07 / D-08):
 *  - a contract review always reviews a contract (`ensureForRequest`);
 *  - «محوّل» means a case was born from it, so `case_id` is set;
 *  - «بانتظار اعتماد الشركة» needs the approval flag and an open portal.
 */
final class RequestLinksHold extends Invariant
{
    public function name(): string
    {
        return 'روابط الطلب القانوني قائمة: مراجعة العقد لها عقد، والمحوّل له قضية، وانتظار الشركة له بوابة';
    }

    public function module(): string
    {
        return 'advisory';
    }

    public function violations(): Collection
    {
        return collect()
            ->concat(LegalRequest::where('type', 'contract_review')->whereNull('advisory_contract_id')->get()
                ->map(fn ($r) => $this->violation($r->request_number, 'مراجعة عقد بلا عقد مرتبط')))
            ->concat(LegalRequest::where('status', LegalRequestStatus::Converted->value)->whereNull('case_id')->get()
                ->map(fn ($r) => $this->violation($r->request_number, 'محوّل بلا قضية')))
            ->concat(LegalRequest::with('client:id,portal_active')->where('status', LegalRequestStatus::PendingClient->value)->get()
                ->reject(fn ($r) => $r->requires_client_approval && $r->client?->portal_active)
                ->map(fn ($r) => $this->violation($r->request_number, 'بانتظار الشركة دون شرط الاعتماد أو دون بوابة مفعّلة')))
            ->values();
    }
}
