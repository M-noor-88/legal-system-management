<?php

namespace App\Events\Advisory;

use App\Enums\LegalRequestStatus;
use App\Models\LegalRequest;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/**
 * A legal request changed state.
 *
 * ONE event for every transition rather than one per target: the recipients
 * differ, but the fact does not, and a listener that switches on `$to` keeps the
 * whole notification map readable in a single file. S7's `converted` slots in
 * without a new event class.
 *
 * `$actor` is a User for an office action and a Client for a portal one — which
 * is exactly what the listener needs to word "the office returned it" versus
 * "the company returned it".
 */
class LegalRequestTransitioned implements ShouldDispatchAfterCommit
{
    use Dispatchable, SerializesModels;

    public function __construct(
        public readonly LegalRequest $request,
        public readonly LegalRequestStatus $from,
        public readonly LegalRequestStatus $to,
        public readonly ?Model $actor = null,
        public readonly ?string $reason = null,
    ) {}
}
