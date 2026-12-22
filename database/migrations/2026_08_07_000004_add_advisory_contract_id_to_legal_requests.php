<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/**
 * Links a review request to the contract it reviews (D-08), and back-fills the
 * requests that predate the contracts table.
 *
 * `contract_review` has been an offerable request type since S2 — deliberately,
 * to deliver value early — so by the time this runs there are already requests
 * describing a review of a contract the system has no record of. Without the
 * backfill those reviews stay orphaned forever: the office reviewed a contract,
 * closed the request, and the archive that justifies the whole unit has a hole
 * in it.
 *
 * One contract per orphaned request, and its stage is computed from that
 * request's status by the same rule as AdvisoryContractService::deriveStage.
 * Restating the rule here rather than calling the service is the standing
 * migration doctrine: a migration is a historical fact and must not change
 * meaning when the service is refactored next year.
 *
 * ⭐ NumberGenerator is deliberately NOT used. It takes a PostgreSQL advisory
 * lock per call to serialise concurrent allocation — which is exactly right at
 * runtime and pure overhead here, where a migration is single-threaded by
 * definition. MAX is read once and the sequence runs from it inside one
 * transaction. The unique index on contract_number remains the real guarantee
 * either way.
 */
return new class extends Migration
{
    /** Statuses that mean a review is still in flight — mirrors deriveStage(). */
    private const OPEN_STATUSES = ['in_progress', 'under_review', 'pending_client'];

    public function up(): void
    {
        Schema::table('legal_requests', function (Blueprint $table) {
            $table->foreignUuid('advisory_contract_id')->nullable()
                ->constrained('advisory_contracts')->nullOnDelete();

            $table->index('advisory_contract_id');   // the contract page's review timeline
        });

        $this->backfill();
    }

    public function down(): void
    {
        Schema::table('legal_requests', function (Blueprint $table) {
            $table->dropIndex(['advisory_contract_id']);
            $table->dropConstrainedForeignId('advisory_contract_id');
        });
    }

    /**
     * Give every pre-existing contract_review request the contract record it
     * should always have had. Re-runnable: `whereNull` means a second pass finds
     * nothing to do.
     */
    private function backfill(): void
    {
        $orphans = DB::table('legal_requests')
            ->where('type', 'contract_review')
            ->whereNull('advisory_contract_id')
            ->orderBy('created_at')
            ->get(['id', 'client_id', 'subject', 'status', 'created_at']);

        if ($orphans->isEmpty()) {
            return;
        }

        DB::transaction(function () use ($orphans) {
            $next = 1 + (int) DB::table('advisory_contracts')
                ->selectRaw("COALESCE(MAX(CAST(SUBSTRING(contract_number FROM 4) AS INTEGER)), 0) AS max_num")
                ->value('max_num');

            foreach ($orphans as $request) {
                $contractId = (string) Str::orderedUuid();

                DB::table('advisory_contracts')->insert([
                    'id'              => $contractId,
                    'contract_number' => sprintf('AC-%03d', $next++),
                    'client_id'       => $request->client_id,
                    'title'           => $request->subject,
                    // Unknown, and honestly so: nobody recorded the type, the
                    // counterparty or the dates at the time. The office completes
                    // the record from the contract screen.
                    'type'            => null,
                    'stage'           => $this->stageFor($request->status),
                    'reminder_days'   => 30,
                    'created_at'      => $request->created_at,
                    'updated_at'      => now(),
                ]);

                DB::table('legal_requests')
                    ->where('id', $request->id)
                    ->update(['advisory_contract_id' => $contractId]);
            }
        });
    }

    private function stageFor(string $requestStatus): string
    {
        return match (true) {
            in_array($requestStatus, self::OPEN_STATUSES, true) => 'under_review',
            $requestStatus === 'completed'                      => 'reviewed',
            default                                             => 'draft',
        };
    }
};
