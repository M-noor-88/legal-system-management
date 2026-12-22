<?php

namespace App\Events\Cases;

use App\Models\LegalCase;
use App\Models\User;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class LawyerAssignedToCase implements ShouldDispatchAfterCommit
{
    use Dispatchable, SerializesModels;

    public function __construct(
        public readonly LegalCase $case,
        public readonly User $lawyer,
    ) {}
}
