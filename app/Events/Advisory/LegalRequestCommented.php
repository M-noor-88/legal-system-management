<?php

namespace App\Events\Advisory;

use App\Models\RequestComment;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/**
 * Somebody wrote on a request's timeline.
 *
 * Fired for human comments only — a system entry describes a transition that
 * already dispatched LegalRequestTransitioned, and notifying twice for one act
 * is how a notification bell stops being read.
 */
class LegalRequestCommented implements ShouldDispatchAfterCommit
{
    use Dispatchable, SerializesModels;

    public function __construct(
        public readonly RequestComment $comment,
    ) {}
}
