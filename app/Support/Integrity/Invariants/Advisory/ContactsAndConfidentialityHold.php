<?php

namespace App\Support\Integrity\Invariants\Advisory;

use App\Models\Client;
use App\Models\ClientContact;
use App\Models\RequestAttachment;
use App\Models\RequestComment;
use App\Support\Integrity\Invariant;
use Illuminate\Support\Collection;

/**
 * Two guarantees CLAUDE.md calls load-bearing:
 *  - exactly one primary representative per company that has any (the
 *    partial unique index enforces "at most"; this also checks the data);
 *  - a company never authored anything internal — `is_internal` is coerced
 *    to false for a client author, so a client-written internal row means
 *    one of the two confidentiality guards has failed.
 */
final class ContactsAndConfidentialityHold extends Invariant
{
    public function name(): string
    {
        return 'ممثل أساسي واحد لكل شركة، ولا شيء «داخلي» كتبه عميل';
    }

    public function module(): string
    {
        return 'advisory';
    }

    public function violations(): Collection
    {
        $primaries = ClientContact::where('is_primary', true)
            ->selectRaw('client_id, count(*) as n')->groupBy('client_id')->pluck('n', 'client_id');

        $noPrimary = ClientContact::query()->select('client_id')->distinct()->pluck('client_id')
            ->reject(fn ($id) => $primaries->has($id));

        $names = Client::whereIn('id', $primaries->filter(fn ($n) => $n > 1)->keys()->concat($noPrimary))
            ->get(['id', 'name', 'company_name'])->keyBy('id');

        $name = fn (string $id) => $names[$id]?->company_name ?: ($names[$id]?->name ?? $id);

        return collect()
            ->concat($primaries->filter(fn ($n) => $n > 1)->map(fn ($n, $id) => $this->violation($name($id), "{$n} ممثلين أساسيين"))->values())
            ->concat($noPrimary->map(fn ($id) => $this->violation($name($id), 'لها ممثلون وليس بينهم أساسي'))->values())
            ->concat(RequestComment::with('legalRequest:id,request_number')->where('author_type', Client::class)->where('is_internal', true)->get()
                ->map(fn ($c) => $this->violation($c->legalRequest?->request_number ?? '—', 'تعليق داخلي كتبه العميل')))
            ->concat(RequestAttachment::with('legalRequest:id,request_number')->whereNotNull('uploaded_by_client_id')->where('is_internal', true)->get()
                ->map(fn ($a) => $this->violation($a->legalRequest?->request_number ?? '—', "مرفق داخلي رفعه العميل: {$a->name}")))
            ->values();
    }
}
