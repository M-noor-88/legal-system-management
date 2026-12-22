<?php

namespace App\Support\Lookups;

use App\Enums\AdvisoryContractType;
use App\Enums\CaseType;
use App\Enums\ClientAttendance;
use App\Enums\ClientRole;
use App\Enums\ClientType;
use App\Enums\ContractType;
use App\Enums\HearingResult;
use App\Enums\HearingType;
use App\Enums\LegalRequestType;
use App\Enums\ObligationType;
use App\Enums\PartyRole;
use App\Enums\PartyType;
use App\Enums\PaymentMethod;
use App\Enums\TaskPriority;

/**
 * The single place that declares every master-data (lookup) group.
 *
 * To convert another classification into admin-editable master data, add ONE
 * entry here — the seeder, admin screen, validation guard, delete-protection,
 * and the categorised admin center all read from this map. Nothing else needs
 * to change to introduce a new group.
 *
 * Fields:
 *  - label:      Arabic heading for the group.
 *  - category:   which domain section it appears under in the admin center.
 *  - enum:       the code enum it is seeded from (also the stable key source).
 *  - usage:      a LIST of [table, column] pairs the value is stored on — powers
 *                the delete-guard. Always a list, even for a single pair: one
 *                group can back several columns (task_priority backs both
 *                tasks.priority and legal_requests.priority), and accepting two
 *                shapes would mean an `is_array($usage[0])` sniff at every read.
 *  - colors:     key => tone token (see lib/lookups.ts) for the display chips.
 *  - structural: true when frontend logic branches on the keys (e.g. 'company',
 *                'postponed'). Such groups are LABELS-ONLY in the UI: relabel /
 *                recolour / reorder / toggle, but no add or delete — adding a
 *                key the code doesn't know would have no structural behaviour.
 */
final class LookupRegistry
{
    /**
     * @return array<string, array{
     *   label: string, category: string, enum: class-string,
     *   usage: list<array{0:string,1:string}>, colors?: array<string,string>, structural?: bool
     * }>
     */
    public static function all(): array
    {
        return [
            // ── Cases ─────────────────────────────────────────────────
            'case_type' => [
                'label' => 'أنواع القضايا', 'category' => 'cases', 'enum' => CaseType::class,
                'usage' => [['legal_cases', 'type']],
                'colors' => [
                    'commercial' => 'blue', 'labor' => 'emerald', 'personal_status' => 'violet',
                    'criminal' => 'rose', 'administrative' => 'slate', 'real_estate' => 'amber', 'execution' => 'gold',
                ],
            ],
            'client_role' => [
                'label' => 'دور العميل في القضية', 'category' => 'cases', 'enum' => ClientRole::class,
                'usage' => [['legal_cases', 'client_role']],
                'colors' => ['plaintiff' => 'blue', 'defendant' => 'rose', 'third_party' => 'slate'],
            ],

            // ── Hearings ──────────────────────────────────────────────
            'hearing_type' => [
                'label' => 'أنواع الجلسات', 'category' => 'hearings', 'enum' => HearingType::class,
                'usage' => [['hearings', 'type']],
                'colors' => [
                    'preliminary' => 'blue', 'pleading' => 'violet', 'judgment' => 'amber',
                    'appeal' => 'gold', 'execution' => 'rose',
                ],
            ],
            'hearing_result' => [
                'label' => 'نتيجة الجلسة', 'category' => 'hearings', 'enum' => HearingResult::class,
                'usage' => [['hearing_minutes', 'result']],
                'colors' => [
                    'heard' => 'blue', 'postponed' => 'amber', 'reserved' => 'gold', 'judgment_issued' => 'emerald',
                ],
            ],
            'client_attendance' => [
                'label' => 'حضور الموكّل', 'category' => 'hearings', 'enum' => ClientAttendance::class,
                'usage' => [['hearing_minutes', 'client_attendance']],
                'colors' => ['present' => 'emerald', 'absent' => 'rose', 'represented' => 'amber'],
            ],

            // ── Parties ───────────────────────────────────────────────
            'party_type' => [
                'label' => 'أنواع الأطراف', 'category' => 'parties', 'enum' => PartyType::class,
                'usage' => [['case_parties', 'type']],
                'colors' => ['individual' => 'blue', 'company' => 'violet', 'government' => 'slate'],
            ],
            'party_role' => [
                'label' => 'أدوار الأطراف', 'category' => 'parties', 'enum' => PartyRole::class,
                'usage' => [['case_parties', 'role']],
                'colors' => [
                    'plaintiff' => 'blue', 'defendant' => 'rose', 'third_party' => 'slate',
                    'witness' => 'amber', 'expert' => 'emerald',
                ],
            ],

            // ── Clients ───────────────────────────────────────────────
            'client_type' => [
                'label' => 'أنواع العملاء', 'category' => 'clients', 'enum' => ClientType::class,
                'usage' => [['clients', 'type']], 'structural' => true,
                'colors' => ['individual' => 'blue', 'company' => 'violet'],
            ],

            // ── Finance ───────────────────────────────────────────────
            'contract_type' => [
                'label' => 'أنواع العقود', 'category' => 'finance', 'enum' => ContractType::class,
                'usage' => [['fee_contracts', 'type']],
                'colors' => ['fixed' => 'blue', 'percentage' => 'emerald', 'hourly' => 'amber', 'mixed' => 'violet'],
            ],
            'payment_method' => [
                'label' => 'طرق الدفع', 'category' => 'finance', 'enum' => PaymentMethod::class,
                'usage' => [['receipts', 'payment_method']],
                'colors' => ['bank_transfer' => 'blue', 'mada' => 'violet', 'cash' => 'emerald', 'check' => 'slate'],
            ],

            // ── Tasks ─────────────────────────────────────────────────
            'task_priority' => [
                'label' => 'أولويات المهام', 'category' => 'tasks', 'enum' => TaskPriority::class,
                // Two columns: legal requests reuse the SAME priority list
                // rather than getting their own (D-05). Without the second pair
                // the delete-guard would happily drop a priority still in use
                // on advisory requests.
                'usage' => [['tasks', 'priority'], ['legal_requests', 'priority']],
                'colors' => ['high' => 'rose', 'medium' => 'amber', 'low' => 'slate'],
            ],

            // ── Advisory ──────────────────────────────────────────────
            'legal_request_type' => [
                'label' => 'أنواع الطلبات القانونية', 'category' => 'advisory', 'enum' => LegalRequestType::class,
                'usage' => [['legal_requests', 'type']],
                'colors' => [
                    'consultation' => 'blue', 'contract_review' => 'violet', 'letter_notice' => 'amber',
                    'admin_decision_review' => 'slate', 'violation_study' => 'rose', 'legal_opinion' => 'emerald',
                ],
            ],
            // The CLIENT COMPANY's own contracts, which the firm reviews — not
            // `contract_type` above, which classifies the firm's fee agreements
            // (D-16). Two groups, two meanings, deliberately separate.
            'advisory_contract_type' => [
                'label' => 'أنواع عقود الشركات', 'category' => 'advisory', 'enum' => AdvisoryContractType::class,
                'usage' => [['advisory_contracts', 'type']],
                'colors' => [
                    'supply' => 'blue', 'lease' => 'amber', 'employment' => 'emerald', 'services' => 'violet',
                    'agency' => 'sky', 'partnership' => 'indigo', 'non_disclosure' => 'slate',
                ],
            ],
            'obligation_type' => [
                'label' => 'أنواع الالتزامات', 'category' => 'advisory', 'enum' => ObligationType::class,
                'usage' => [['obligations', 'type']],
                'colors' => [
                    'license_renewal' => 'amber', 'contract_renewal' => 'violet', 'regulatory_reply' => 'rose',
                    'periodic_meeting' => 'blue', 'payment_due' => 'emerald', 'filing_submission' => 'slate',
                ],
            ],
        ];
    }

    /** Ordered domain sections for the admin center (category => Arabic label). */
    public static function categories(): array
    {
        return [
            'cases'    => 'القضايا',
            'hearings' => 'الجلسات',
            'parties'  => 'الأطراف',
            'clients'  => 'العملاء',
            'finance'  => 'المالية',
            'tasks'    => 'المهام',
            'advisory' => 'الاستشارات والشركات',
        ];
    }

    /** @return list<string> the declared group keys */
    public static function groups(): array
    {
        return array_keys(self::all());
    }

    public static function has(string $group): bool
    {
        return array_key_exists($group, self::all());
    }

    /** True when frontend logic branches on the keys → labels-only in the UI. */
    public static function isStructural(string $group): bool
    {
        return (bool) (self::all()[$group]['structural'] ?? false);
    }

    /**
     * Every [table, column] pair a group's values are stored on (empty if the
     * group is unknown).
     *
     * NOTE: renamed from usage(), and the shape changed from ONE pair to a LIST
     * of pairs. The rename is deliberate: a call site still doing
     * `[$table, $column] = LookupRegistry::usage($g)` would silently bind
     * $table to the whole pair and $column to null, and only blow up at runtime
     * on the delete path. Renaming turns every stale call site into a hard error.
     *
     * @return list<array{0:string,1:string}>
     */
    public static function usages(string $group): array
    {
        return self::all()[$group]['usage'] ?? [];
    }

    /** Arabic label for a group heading. */
    public static function label(string $group): ?string
    {
        return self::all()[$group]['label'] ?? null;
    }
}
