<?php

namespace App\Enums;

/**
 * Where a client company's contract sits in its own life (D-08) — code-owned,
 * NOT master data (D-05), because the stage drives real behaviour: which
 * contracts the expiry sweep may touch, which the renewal reminder chases, and
 * what the company reads in its portal.
 *
 * ⭐ The distinction this enum exists to hold: **two of these stages are not the
 * office's to choose.** `under_review` and `reviewed` describe the state of the
 * WORK, and the work already has a state machine of its own on the linked
 * request — so they are computed from it (AdvisoryContractService::deriveStage)
 * and never offered in a form. `expired` is likewise computed, by the daily
 * `contracts:mark-expired` sweep. Only `draft`, `signed` and `archived` are
 * facts a human asserts.
 *
 * That is also why D-08 deleted the original `editing` and `approval` stages:
 * they duplicated `legal_requests.status` and would have let the two records
 * contradict each other.
 *
 * There is deliberately NO allowedTransitions() table here, unlike
 * LegalRequestStatus. Every ordered pair of MANUAL stages is legitimate —
 * un-archiving to `draft`, correcting a mis-archived contract to `signed`,
 * re-signing after a renewal extends `end_date` — so a transition table would
 * permit everything and guard nothing. The two guards that carry real weight
 * are expressed directly instead: manualOptions() bounds what a form may set,
 * and acceptsReviewDerivation() bounds what the derivation may overwrite.
 */
enum AdvisoryContractStage: string
{
    case Draft       = 'draft';
    case UnderReview = 'under_review';
    case Reviewed    = 'reviewed';
    case Signed      = 'signed';
    case Expired     = 'expired';
    case Archived    = 'archived';

    public function label(): string
    {
        return match($this) {
            self::Draft       => 'مسوّدة',
            self::UnderReview => 'قيد المراجعة',
            self::Reviewed    => 'تمّت مراجعته',
            self::Signed      => 'موقّع',
            self::Expired     => 'منتهٍ',
            self::Archived    => 'مؤرشف',
        };
    }

    /** @return list<array{value:string, name:string}> */
    public static function options(): array
    {
        return array_map(
            fn (self $case) => ['value' => $case->value, 'name' => $case->label()],
            self::cases(),
        );
    }

    /**
     * Computed by the system, never typed by a person. The form must not offer
     * these: a select showing a value the user cannot actually choose is a small
     * lie repeated every day.
     */
    public function isDerived(): bool
    {
        return in_array($this, [self::UnderReview, self::Reviewed, self::Expired], true);
    }

    /**
     * The stages a form may set — the complement of isDerived(). This is the
     * list the controller validates against, so a hand-crafted POST carrying
     * `stage=reviewed` is refused rather than silently overwritten by the next
     * request transition.
     *
     * @return list<array{value:string, name:string}>
     */
    public static function manualOptions(): array
    {
        return array_values(array_map(
            fn (self $case) => ['value' => $case->value, 'name' => $case->label()],
            array_filter(self::cases(), fn (self $case) => ! $case->isDerived()),
        ));
    }

    /** @return list<string> */
    public static function manualValues(): array
    {
        return array_column(self::manualOptions(), 'value');
    }

    /**
     * ⭐ The load-bearing guard of ق-2. May the request-driven derivation move a
     * contract that currently sits here?
     *
     * `signed`, `expired` and `archived` are office facts, and a later review
     * must not undo them: reviewing an addendum to a signed contract does not
     * make the contract unsigned. Note this is NOT the inverse of isDerived() —
     * `expired` is derived (by the date sweep) yet still refuses to be dragged
     * back to «under review» by a request.
     */
    public function acceptsReviewDerivation(): bool
    {
        return in_array($this, [self::Draft, self::UnderReview, self::Reviewed], true);
    }

    /**
     * May the list screen stamp this contract «موقّع» in one click, without
     * opening the edit form for the single field that changes?
     *
     * Two stages qualify, and they are the two where the document is not yet
     * signed and nothing is running against it:
     *   • `draft`    — registered, never reviewed. Signed as it stands.
     *   • `reviewed` — the office finished reading it, and signing is literally
     *                  the next step. ⭐ This is where the shortcut earns its
     *                  keep: the derivation moves a contract here by itself the
     *                  moment its review completes, so a draft-only shortcut
     *                  would vanish exactly when it is most wanted.
     *
     * Every other stage refuses for its own reason. `under_review` has work in
     * flight and signing would contradict it. `signed` is already there.
     * `expired` and `archived` are out of service — re-signing one is a
     * correction, and a correction belongs in the form, where it is deliberate.
     *
     * This is NOT a transition table (see the class docblock for why there is
     * none): it bounds one shortcut, exactly as manualOptions() bounds the form.
     */
    public function acceptsSignature(): bool
    {
        return in_array($this, [self::Draft, self::Reviewed], true);
    }

    /** Out of service — excluded from the "expiring soon" figures. */
    public function isClosed(): bool
    {
        return $this === self::Archived;
    }
}
