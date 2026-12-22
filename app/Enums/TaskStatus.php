<?php

namespace App\Enums;

use App\Support\State\HasTransitions;

enum TaskStatus: string
{
    use HasTransitions;

    case New        = 'new';
    case InProgress = 'in_progress';
    case Completed  = 'completed';
    case Overdue    = 'overdue';

    public function label(): string
    {
        return match($this) {
            self::New        => 'جديدة',
            self::InProgress => 'قيد التنفيذ',
            self::Completed  => 'مكتملة',
            self::Overdue    => 'متأخرة',
        };
    }

    /**
     * The moves a person may make. `overdue` is DERIVED, never chosen: the
     * nightly `tasks:update-overdue` sets it on an open task past its date, and
     * TaskService::update() and the same sweep clear it back to `new` when the
     * date moves to today or later. Those derivations write the column
     * directly and are deliberately absent from this table — nobody "moves" a
     * task into lateness. `completed` is final: there is no reopen.
     *
     * @return list<self>
     */
    public function allowedTransitions(): array
    {
        return match ($this) {
            self::New        => [self::InProgress, self::Completed],
            self::InProgress => [self::Completed],
            self::Overdue    => [self::InProgress, self::Completed],
            self::Completed  => [],
        };
    }

    public static function options(): array
    {
        return array_map(
            fn (self $case) => ['value' => $case->value, 'name' => $case->label()],
            self::cases(),
        );
    }
}
