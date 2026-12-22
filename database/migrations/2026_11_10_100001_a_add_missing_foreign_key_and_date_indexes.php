<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Indexes the audit found missing (2026-11-10): the date columns every report
 * window filters on, and the foreign keys that PostgreSQL — unlike MySQL —
 * does NOT index on its own (a delete/update on the parent, or any "rows of
 * this user" lookup, otherwise seq-scans the child).
 *
 * `activity_log(created_at)` — CLAUDE.md deliberately declined this index
 * while the nightly prune was its only reader: a seq-scan once a night was
 * cheaper than maintaining the index on every insert. That is no longer the
 * situation. The audit-log page (/settings/audit) is a second, interactive
 * reader: it orders the whole table by created_at, paginates with a COUNT,
 * and filters by a from/to date range on every visit. A page an administrator
 * opens during the working day must not seq-scan and sort a table that grows
 * by every write in the system, so the index now earns its insert cost.
 *
 * `invoices.installment_id` is deliberately NOT here — another migration adds
 * a partial UNIQUE index on it that serves lookups as well.
 *
 * Every index is `IF NOT EXISTS` and guarded by hasColumn(), so the migration
 * is safe on a database where an equivalent index was added by hand. Plain
 * CREATE INDEX (not CONCURRENTLY): migrations run inside a transaction, and
 * these tables are office-sized. PostgreSQL 15-compatible.
 */
return new class extends Migration
{
    /** @var list<array{0: string, 1: string, 2: string}> [table, column, index name] */
    private const INDEXES = [
        ['activity_log',        'created_at',            'activity_log_created_at_idx'],
        ['receipts',            'paid_at',               'receipts_paid_at_idx'],
        ['receipts',            'created_by',            'receipts_created_by_idx'],
        ['invoices',            'issued_at',             'invoices_issued_at_idx'],
        ['legal_cases',         'created_at',            'legal_cases_created_at_idx'],
        ['legal_cases',         'court_id',              'legal_cases_court_id_idx'],
        ['hearings',            'court_id',              'hearings_court_id_idx'],
        ['tasks',               'created_at',            'tasks_created_at_idx'],
        ['tasks',               'created_by',            'tasks_created_by_idx'],
        ['case_notes',          'user_id',               'case_notes_user_id_idx'],
        ['case_team',           'user_id',               'case_team_user_id_idx'],
        ['documents',           'uploaded_by',           'documents_uploaded_by_idx'],
        ['payment_proofs',      'client_id',             'payment_proofs_client_id_idx'],
        ['legal_requests',      'contact_id',            'legal_requests_contact_id_idx'],
        ['legal_requests',      'requested_by',          'legal_requests_requested_by_idx'],
        ['legal_requests',      'approved_by',           'legal_requests_approved_by_idx'],
        ['request_comments',    'contact_id',            'request_comments_contact_id_idx'],
        ['request_attachments', 'uploaded_by_user_id',   'request_attachments_uploaded_by_user_id_idx'],
        ['request_attachments', 'uploaded_by_client_id', 'request_attachments_uploaded_by_client_id_idx'],
    ];

    public function up(): void
    {
        foreach (self::INDEXES as [$table, $column, $name]) {
            if (Schema::hasColumn($table, $column)) {
                DB::statement("CREATE INDEX IF NOT EXISTS {$name} ON {$table} ({$column})");
            }
        }
    }

    public function down(): void
    {
        foreach (self::INDEXES as [, , $name]) {
            DB::statement("DROP INDEX IF EXISTS {$name}");
        }
    }
};
