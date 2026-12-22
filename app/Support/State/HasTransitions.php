<?php

namespace App\Support\State;

/**
 * The state-machine contract every status enum follows (roadmap §2, principle 3).
 *
 * The enum supplies one thing — `allowedTransitions()`, the single source of
 * truth for which moves exist — and gets the questions every caller asks from
 * that one table, so two hand-written lists of the same fact can never drift.
 *
 * A move absent from the table is refused, INCLUDING a self-transition:
 * re-applying a status is a caller bug, never a no-op worth hiding.
 *
 * Reference implementation: LegalRequestStatus (D-05). Other enums adopt this
 * trait in the section that decides their table (R3 cases/tasks/hearings, R4
 * finance, R5 advisory) — the table carries business decisions.
 *
 * @phpstan-require-implements \BackedEnum
 */
trait HasTransitions
{
    /** @return list<static> */
    abstract public function allowedTransitions(): array;

    abstract public function label(): string;

    public function canTransitionTo(self $to): bool
    {
        return in_array($to, $this->allowedTransitions(), true);
    }

    /** No move leaves this status. Derived from the table, never listed separately. */
    public function isFinal(): bool
    {
        return $this->allowedTransitions() === [];
    }

    /**
     * Refuse a move the table does not allow — 422 with an Arabic message, the
     * same shape as every other business-rule refusal (`abort(422, '…')`, which
     * bootstrap/app.php renders for the user). Never a 500, never silent.
     */
    public function assertTransitionTo(self $to, ?string $message = null): void
    {
        abort_unless(
            $this->canTransitionTo($to),
            422,
            $message ?? "لا يمكن الانتقال من [{$this->label()}] إلى [{$to->label()}]",
        );
    }
}
