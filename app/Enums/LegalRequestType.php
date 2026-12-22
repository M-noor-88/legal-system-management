<?php

namespace App\Enums;

/**
 * SEED SOURCE ONLY for the `legal_request_type` master-data group.
 *
 * `legal_requests.type` stores a plain string and is validated against the
 * `lookups` table, NOT against this enum — the admin may add, relabel and
 * recolour request types from the master-data screen without a deploy. This
 * file exists because LookupRegistry seeds a group from `enum::cases()` and
 * calls `label()` on each case (see LookupInstaller::installFromRegistry).
 *
 * Consequence: adding a case here changes nothing on an already-migrated
 * database. A new type needs a row in an install migration too — which is what
 * LookupInstallCoverageTest enforces, per (group, key), at build time.
 */
enum LegalRequestType: string
{
    case Consultation        = 'consultation';
    case ContractReview      = 'contract_review';
    case LetterNotice        = 'letter_notice';
    case AdminDecisionReview = 'admin_decision_review';
    case ViolationStudy      = 'violation_study';
    case LegalOpinion        = 'legal_opinion';

    public function label(): string
    {
        return match($this) {
            self::Consultation        => 'استشارة',
            self::ContractReview      => 'مراجعة عقد',
            self::LetterNotice        => 'خطاب / إنذار',
            self::AdminDecisionReview => 'مراجعة قرار إداري',
            self::ViolationStudy      => 'دراسة مخالفة / مطالبة',
            self::LegalOpinion        => 'رأي قانوني',
        };
    }
}
