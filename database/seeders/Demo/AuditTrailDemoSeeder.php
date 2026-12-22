<?php

namespace Database\Seeders\Demo;

use App\Models\AdvisoryContract;
use App\Models\FeeContract;
use App\Models\Hearing;
use App\Models\LegalCase;
use App\Models\LegalRequest;
use App\Models\Obligation;
use App\Models\Task;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * Part 7 (last) — put the audit trail on the calendar.
 *
 * spatie/laravel-activitylog stamps every row "now", so straight after seeding
 * «سجل النشاط» would read: a year of an office's work, all done this minute.
 * This part moves every row written during THIS run (id above the watermark
 * FullDemoSeeder took) to the moment it describes:
 *
 *  1. `created` rows → the subject's created_at; `updated` rows → its updated_at;
 *  2. rows a part pinned explicitly (an approval, then a completion, on the same
 *     contract) → their own moment, which wins over step 1;
 *  3. CoreDemoSeeder's rows carry no causer — it runs without one — so they are
 *     attributed the way the UI would have: a task to its creator, a case or a
 *     hearing to the staff member who registers them.
 *
 * Only `activity_log` is touched, and only rows above the watermark.
 */
class AuditTrailDemoSeeder extends DemoSeederPart
{
    /** Every model that uses LogsActivity => its table. */
    private const AUDITED = [
        LegalCase::class        => 'legal_cases',
        Hearing::class          => 'hearings',
        Task::class             => 'tasks',
        FeeContract::class      => 'fee_contracts',
        \App\Models\ContractInstallment::class => 'contract_installments',
        \App\Models\Invoice::class             => 'invoices',
        \App\Models\Receipt::class             => 'receipts',
        AdvisoryContract::class => 'advisory_contracts',
        Obligation::class       => 'obligations',
        LegalRequest::class     => 'legal_requests',
        \App\Models\Document::class => 'documents',
        \App\Models\CaseTeam::class => 'case_team',
    ];

    public static int $watermark = 0;

    public function run(): void
    {
        $watermark = self::$watermark;

        foreach (self::AUDITED as $class => $table) {
            foreach (['created' => 'created_at', 'updated' => 'updated_at'] as $event => $column) {
                DB::update(
                    "UPDATE activity_log a SET created_at = s.{$column}, updated_at = s.{$column}
                     FROM {$table} s
                     WHERE a.id > ? AND a.subject_type = ? AND a.event = ? AND a.subject_id = s.id::text",
                    [$watermark, $class, $event],
                );
            }
        }

        foreach (self::$activityMoments as $id => $moment) {
            DB::table('activity_log')->where('id', $id)
                ->update(['created_at' => $moment, 'updated_at' => $moment]);
        }

        DB::update(
            "UPDATE activity_log a SET causer_type = ?, causer_id = t.created_by::text
             FROM tasks t
             WHERE a.id > ? AND a.causer_id IS NULL AND a.subject_type = ? AND a.subject_id = t.id::text",
            [User::class, $watermark, Task::class],
        );

        DB::table('activity_log')
            ->where('id', '>', $watermark)
            ->whereNull('causer_id')
            ->whereIn('subject_type', [LegalCase::class, Hearing::class])
            ->update(['causer_type' => User::class, 'causer_id' => (string) $this->staff('secretary')->id]);

        $this->say('Audit trail: '.DB::table('activity_log')->where('id', '>', $watermark)->count().' entries moved to the dates they describe');
    }
}
