<?php

namespace App\Domain\Auth\Services;

use App\Models\Client;
use App\Models\User;
use App\Support\Audit\AuditEvent;
use App\Support\Concurrency\Locks;
use Illuminate\Support\Facades\DB;

/**
 * The one write point for a client's portal password — the client's half of
 * what UserAccountService does for staff (PLT-01, SEC-25):
 *
 *  · a password the OFFICE sets is a credential that changed: every device
 *    signs in again, and the client replaces it at the next sign-in;
 *  · a password the CLIENT chooses (from «حسابي» or a reset link) lowers that
 *    flag — the only path that does;
 *  · each is a named event in the audit trail, never with the password.
 *
 * The rest of the client record stays ClientController's: name, e-mail and
 * the portal switch are the office's file, not the account's.
 */
final class PortalAccountService
{
    public function __construct(private readonly DeviceSessionService $sessions) {}

    public function setByOffice(Client $target, #[\SensitiveParameter] string $password, ?User $actor): Client
    {
        return DB::transaction(function () use ($target, $password, $actor) {
            $client = Locks::fresh($target);

            $client->password             = $password;
            $client->must_change_password = true;
            $client->save();

            AuditEvent::record($client, 'password_set', $actor);

            $this->sessions->revokeAll($client);

            return $client;
        });
    }

    /** From the portal's «حسابي», with the current password proved. This device stays in. */
    public function changeOwnPassword(Client $client, #[\SensitiveParameter] string $password, ?string $keepSessionId): Client
    {
        return $this->replaceByOwner($client, $password, 'password_changed', $keepSessionId);
    }

    /** Through a reset link — every device signs in again. */
    public function resetPassword(Client $client, #[\SensitiveParameter] string $password): Client
    {
        return $this->replaceByOwner($client, $password, 'password_reset', null);
    }

    private function replaceByOwner(Client $target, string $password, string $event, ?string $keepSessionId): Client
    {
        return DB::transaction(function () use ($target, $password, $event, $keepSessionId) {
            $client = Locks::fresh($target);

            $client->password             = $password;
            $client->must_change_password = false;
            $client->save();

            AuditEvent::record($client, $event, $client);

            $this->sessions->revokeAll($client, $keepSessionId);

            return $client;
        });
    }
}
