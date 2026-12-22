<?php

namespace App\Domain\Advisory\Services;

use App\Models\Client;
use App\Models\ClientContact;
use Illuminate\Support\Facades\DB;

/**
 * Representatives of a client company — reference data, never an identity
 * (D-11). No password, no guard: `legal_requests.contact_id` records WHO inside
 * the company asked for something, it does not let them log in.
 *
 * The whole reason this is a service and not three controller methods is the
 * "exactly one primary" rule, which spans two statements and therefore needs a
 * transaction. The partial unique index `client_contacts_one_primary_idx` backs
 * it at the database level; this class is what keeps the common path from
 * hitting that constraint in the first place.
 */
class ClientContactService
{
    /** @param array<string,mixed> $data already validated by the caller */
    public function create(Client $client, array $data): ClientContact
    {
        return DB::transaction(function () use ($client, $data) {
            // First contact of a company is its primary by default: a company
            // with representatives but no primary one is a state the request
            // form would render as "no default", for no reason anyone chose.
            $isFirst = ! $client->contacts()->exists();
            $primary = (bool) ($data['is_primary'] ?? false) || $isFirst;

            if ($primary) {
                $this->demoteCurrentPrimary($client);
            }

            return $client->contacts()->create([...$data, 'is_primary' => $primary]);
        });
    }

    /** @param array<string,mixed> $data already validated by the caller */
    public function update(ClientContact $contact, array $data): ClientContact
    {
        return DB::transaction(function () use ($contact, $data) {
            $primary = (bool) ($data['is_primary'] ?? false);

            // Demote BEFORE promoting, in this order: the reverse would leave two
            // primaries momentarily and trip the unique index.
            if ($primary && ! $contact->is_primary) {
                $this->demoteCurrentPrimary($contact->client, exceptId: $contact->id);
            }

            // Refusing to demote the only primary keeps the invariant "a company
            // with contacts has exactly one primary" true in both directions.
            if (! $primary && $contact->is_primary) {
                $data['is_primary'] = true;
            }

            $contact->update($data);

            return $contact;
        });
    }

    public function delete(ClientContact $contact): void
    {
        DB::transaction(function () use ($contact) {
            $wasPrimary = $contact->is_primary;
            $clientId   = $contact->client_id;

            $contact->delete();

            if (! $wasPrimary) {
                return;
            }

            // Promote the longest-standing survivor rather than leaving the
            // company primary-less — the request form reads the primary as its
            // default, and a silent gap there is what produced unattributed
            // requests in the first place.
            ClientContact::where('client_id', $clientId)
                ->orderBy('created_at')
                ->orderBy('id')
                ->first()
                ?->update(['is_primary' => true]);
        });
    }

    private function demoteCurrentPrimary(Client $client, ?string $exceptId = null): void
    {
        $client->contacts()
            ->where('is_primary', true)
            ->when($exceptId, fn ($q, string $id) => $q->where('id', '!=', $id))
            ->update(['is_primary' => false]);
    }
}
