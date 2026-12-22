<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * "Exactly one primary representative per company" — enforced by the database,
 * not by the service's good intentions.
 *
 * A PARTIAL unique index is the right tool: it indexes only the rows where
 * `is_primary` is true, so its size tracks the number of COMPANIES, not the
 * number of contacts. A plain unique index on (client_id, is_primary) would
 * instead forbid a company from having two NON-primary contacts, which is the
 * opposite of what we want.
 *
 * Why a constraint at all, when ClientContactService already demotes the
 * previous primary inside a transaction? Because two concurrent promotions can
 * interleave between the demote and the promote. The service makes the common
 * path correct; the index makes the race impossible.
 */
return new class extends Migration
{
    public function up(): void
    {
        // Defensive: the table is empty today, but a migration must be correct
        // against any database it might meet. Keep the oldest primary per
        // client and demote the rest, otherwise CREATE UNIQUE INDEX fails.
        DB::statement(<<<'SQL'
            UPDATE client_contacts SET is_primary = false
            WHERE is_primary
              AND id NOT IN (
                  SELECT DISTINCT ON (client_id) id
                  FROM client_contacts
                  WHERE is_primary
                  ORDER BY client_id, created_at, id
              )
        SQL);

        DB::statement(
            'CREATE UNIQUE INDEX client_contacts_one_primary_idx
             ON client_contacts (client_id) WHERE is_primary'
        );
    }

    public function down(): void
    {
        DB::statement('DROP INDEX IF EXISTS client_contacts_one_primary_idx');
    }
};
