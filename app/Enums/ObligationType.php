<?php

namespace App\Enums;

/**
 * SEED SOURCE ONLY for the `obligation_type` master-data group — same contract
 * as LegalRequestType and AdvisoryContractType: `obligations.type` stores a
 * plain string validated against `lookups`, and adding a case here changes
 * nothing without an install migration.
 *
 * `ContractRenewal` is load-bearing rather than illustrative: it is the type
 * AdvisoryContractService assigns to the obligation generated from a contract's
 * `renewal_date` (D-08 §5). Removing it would break that generation silently,
 * so it must stay in the install migration too.
 */
enum ObligationType: string
{
    case LicenseRenewal    = 'license_renewal';
    case ContractRenewal   = 'contract_renewal';
    case RegulatoryReply   = 'regulatory_reply';
    case PeriodicMeeting   = 'periodic_meeting';
    case PaymentDue        = 'payment_due';
    case FilingSubmission  = 'filing_submission';

    public function label(): string
    {
        return match($this) {
            self::LicenseRenewal   => 'تجديد رخصة',
            self::ContractRenewal  => 'تجديد عقد',
            self::RegulatoryReply  => 'رد نظامي',
            self::PeriodicMeeting  => 'اجتماع دوري',
            self::PaymentDue       => 'سداد مستحقات',
            self::FilingSubmission => 'تقديم إقرار',
        };
    }
}
