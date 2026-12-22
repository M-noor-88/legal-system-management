<?php

namespace App\Events\Advisory;

use App\Models\LegalRequest;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/**
 * A legal request was created with nobody assigned to it — the first of the
 * three layers that keep an unassigned request from being forgotten (D-04).
 *
 * It matters because an unassigned request is invisible to every scope-'own'
 * adviser: LegalRequest::scopeVisibleTo filters on `assigned_to = me`, and no
 * equality predicate matches NULL. Somebody has to be told it arrived.
 */
class LegalRequestSubmitted implements ShouldDispatchAfterCommit
{
    use Dispatchable, SerializesModels;

    public function __construct(
        public readonly LegalRequest $request,
    ) {}
}
