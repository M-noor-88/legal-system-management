<?php

namespace App\Enums;

use App\Support\State\HasTransitions;

/**
 * A case's life (R3). The live path is `active → closed`: CaseService::open
 * writes `active`, CaseService::close writes `closed`, and nothing else moves
 * the status.
 *
 * `new`, `suspended` and `completed` are kept for rows written before the
 * table existed — nothing in the code writes them any more. `new` and
 * `suspended` may still reopen or close; `completed`, like `closed`, is final
 * (LegalCase::isOpen() treats both as closed).
 */
enum CaseStatus: string
{
    use HasTransitions;

    case New       = 'new';
    case Active    = 'active';
    case Suspended = 'suspended';
    case Completed = 'completed';
    case Closed    = 'closed';

    /** @return list<self> */
    public function allowedTransitions(): array
    {
        return match ($this) {
            self::New       => [self::Active, self::Closed],
            self::Active    => [self::Closed],
            self::Suspended => [self::Active, self::Closed],
            self::Completed,
            self::Closed    => [],
        };
    }

    public function label(): string
    {
        return match($this) {
            self::New       => 'جديدة',
            self::Active    => 'نشطة',
            self::Suspended => 'معلّقة',
            self::Completed => 'مكتملة',
            self::Closed    => 'مغلقة',
        };
    }
}
