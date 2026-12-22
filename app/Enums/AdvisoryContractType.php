<?php

namespace App\Enums;

/**
 * SEED SOURCE ONLY for the `advisory_contract_type` master-data group.
 *
 * `advisory_contracts.type` stores a plain string validated against the
 * `lookups` table, NOT against this enum — the admin adds, relabels and
 * recolours contract types from the master-data screen without a deploy. This
 * file exists because LookupRegistry seeds a group from `enum::cases()` and
 * calls `label()` on each case (LookupInstaller::installFromRegistry).
 *
 * Same consequence as LegalRequestType: adding a case here changes nothing on
 * an already-migrated database. A new type needs a row in an install migration
 * too, which LookupInstallCoverageTest enforces per (group, key) at build time.
 *
 * These are the contracts of the CLIENT COMPANY that the firm reviews — not the
 * firm's own fee contracts, which live in `fee_contracts` with their own
 * `ContractType` enum (D-16).
 */
enum AdvisoryContractType: string
{
    case Supply       = 'supply';
    case Lease        = 'lease';
    case Employment   = 'employment';
    case Services     = 'services';
    case Agency       = 'agency';
    case Partnership  = 'partnership';
    case NonDisclosure = 'non_disclosure';

    public function label(): string
    {
        return match($this) {
            self::Supply        => 'توريد',
            self::Lease         => 'إيجار',
            self::Employment    => 'عمل',
            self::Services      => 'خدمات',
            self::Agency        => 'وكالة',
            self::Partnership   => 'شراكة',
            self::NonDisclosure => 'عدم إفشاء',
        };
    }
}
