<?php

namespace App\Domain\Cases\Services;

use App\Enums\CaseStatus;
use App\Enums\ClientRole;
use App\Enums\HearingStatus;
use App\Enums\PartyType;
use App\Enums\TaskStatus;
use App\Events\Cases\CaseClosed;
use App\Events\Cases\LawyerAssignedToCase;
use App\Events\Hearings\HearingRescheduled;
use App\Models\Client;
use App\Models\Hearing;
use App\Models\LegalCase;
use App\Models\Task;
use App\Models\User;
use App\Notifications\Cases\CaseTransferredNotification;
use App\Support\Concurrency\Locks;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CaseService
{
    /** The case form's opponent fields — they become a party, never case columns. */
    public const OPPONENT_FIELDS = ['opponent_name', 'opponent_type', 'opponent_lawyer_name', 'opponent_phone'];

    public function open(array $data): LegalCase
    {
        $opponent = array_intersect_key($data, array_flip(self::OPPONENT_FIELDS));
        $data     = array_diff_key($data, $opponent);

        return NumberGenerator::retryOnDuplicate(fn () => DB::transaction(function () use ($data, $opponent) {
            $data['case_number'] = NumberGenerator::nextCase();
            $data['status']      = CaseStatus::Active->value;

            $case = LegalCase::create($data);

            $this->addClientAsParty($case);
            $this->addOpponent($case, $opponent);

            return $case;
        }));
    }

    /**
     * Seed the case's party list with the firm's own client. The client's
     * standing in the case (client_role) maps 1:1 to a party role, and a client
     * is always an individual or company — both valid party types. The party's
     * lawyer is the firm's assigned lawyer, and the note marks this row as the
     * موكّل so it reads apart from opposing parties added later.
     *
     * A company is named by its trade name, as on every other screen — its
     * `name` column is the person the office deals with, and a court roll
     * reading «that person ضد the opponent» names the wrong litigant.
     */
    private function addClientAsParty(LegalCase $case): void
    {
        $client = $case->client;

        if (! $client) {
            return;
        }

        $case->parties()->create([
            'name'        => self::clientName($client),
            'role'        => $case->client_role,
            'type'        => $client->type,
            'phone'       => $this->localPhone($client->phone),
            'lawyer_name' => $case->lawyer?->name,
            'notes'       => 'الموكّل',
        ]);
    }

    /**
     * The opponent from the case form, as a party facing our client. Optional:
     * nothing is written when no name was given.
     *
     * @param  array<string, mixed>  $opponent
     */
    private function addOpponent(LegalCase $case, array $opponent): void
    {
        $name = trim((string) ($opponent['opponent_name'] ?? ''));

        if ($name === '') {
            return;
        }

        $role = ClientRole::tryFrom((string) $case->client_role) ?? ClientRole::Plaintiff;

        $case->parties()->create([
            'name'        => $name,
            'role'        => $role->opposingPartyRole(),
            'type'        => $opponent['opponent_type'] ?? PartyType::Individual->value,
            'phone'       => $opponent['opponent_phone'] ?? null,
            'lawyer_name' => $opponent['opponent_lawyer_name'] ?? null,
        ]);
    }

    /** How a client is named on screen — a company by its trade name, a person by their name. */
    public static function clientName(Client $client): string
    {
        return $client->type === 'company' && $client->company_name ? $client->company_name : $client->name;
    }

    /**
     * Reduce a stored client phone to the 10-digit local Saudi form the party
     * column holds (varchar(10)); clients.phone is wider (varchar(20)) and may
     * carry a +966 country code. Anything that still doesn't fit is dropped
     * rather than truncated — the party phone is optional.
     */
    private function localPhone(?string $phone): ?string
    {
        if (! $phone) {
            return null;
        }

        $digits = preg_replace('/\D/', '', $phone);

        if (str_starts_with($digits, '966')) {
            $digits = '0' . substr($digits, 3);   // +9665XXXXXXXX → 05XXXXXXXX
        }

        return strlen($digits) === 10 ? $digits : null;
    }

    /** The note a sitting carries when closing its case cancelled it. */
    public const CLOSURE_CANCEL_NOTE = 'أُلغيت تلقائياً لإغلاق القضية.';

    /**
     * Close a case once. A second close would rewrite the outcome and notify
     * the client a second time (DATA-16), so the row is locked and re-read:
     * two rapid submissions both see it open otherwise.
     *
     * In the same transaction every UPCOMING sitting is cancelled: left
     * scheduled, it kept sending reminders to the lawyer and the client for a
     * file that is over. Cancelling dispatches nothing — the client hears of
     * the closure once, through CaseClosed. A past sitting still awaiting its
     * minutes is left as it is: it took place, and the minutes record it.
     *
     * @return int how many upcoming sittings were cancelled
     */
    public function close(LegalCase $case, array $data): int
    {
        $cancelled = DB::transaction(function () use ($case, $data): int {
            $locked = Locks::fresh($case);

            if (! $locked->isOpen()) {
                throw ValidationException::withMessages([
                    'outcome' => 'القضية مغلقة أصلاً، ولا يُعاد إغلاقها.',
                ]);
            }

            $locked->status->assertTransitionTo(CaseStatus::Closed);

            $locked->update([
                'status'       => CaseStatus::Closed->value,
                'outcome'      => $data['outcome'],
                'closing_note' => $data['note'] ?? null,
                'closed_at'    => now(),
            ]);
            $case->setRawAttributes($locked->getAttributes(), true);

            $upcoming = self::upcomingHearings($locked)->lockForUpdate()->get();

            foreach ($upcoming as $hearing) {
                $hearing->status->assertTransitionTo(HearingStatus::Cancelled);
                $hearing->update([
                    'status' => HearingStatus::Cancelled->value,
                    'notes'  => trim(($hearing->notes ? $hearing->notes."\n" : '').self::CLOSURE_CANCEL_NOTE),
                ]);
            }

            return $upcoming->count();
        });

        event(new CaseClosed($case));

        return $cancelled;
    }

    /**
     * The sittings closing this case would cancel — still scheduled, still
     * ahead. Also what the close dialog counts, so it says the same number.
     *
     * @return \Illuminate\Database\Eloquent\Builder<Hearing>
     */
    public static function upcomingHearings(LegalCase $case): \Illuminate\Database\Eloquent\Builder
    {
        return Hearing::query()
            ->where('case_id', $case->id)
            ->where('status', HearingStatus::Scheduled->value)
            ->where('scheduled_at', '>', now());
    }

    /**
     * Save an edit of the case file (the client is fixed, parties have their
     * own screen). When the responsible lawyer changes, the change carries:
     *
     *  - the client's party row names the new lawyer (only where it still named
     *    the old one — a name typed by hand is left alone);
     *  - with `$transferOpenWork` (the form's default), the case's upcoming
     *    sittings attended by the old lawyer, and its open tasks assigned to
     *    them, move to the new lawyer — reminder stamps cleared so the new
     *    holder is reminded, the sittings' reminders re-armed through
     *    HearingRescheduled. A sitting moves only to a lawyer who may attend
     *    one (`hearings.addMinutes`); otherwise it stays where it was;
     *  - the old lawyer is told (bell), the new one through LawyerAssignedToCase.
     *
     * Everything is one transaction on the locked case; the events and the
     * notification go out after the commit.
     */
    public function update(LegalCase $case, array $data, bool $transferOpenWork = true): LegalCase
    {
        $result = DB::transaction(function () use ($case, $data, $transferOpenWork): array {
            $locked = Locks::fresh($case);
            $locked->assertOpen();

            $fromId = $locked->lawyer_id;
            $locked->update($data);
            $case->setRawAttributes($locked->getAttributes(), true);

            if (($data['lawyer_id'] ?? $fromId) === $fromId) {
                return ['changed' => false];
            }

            $from = User::find($fromId);
            $to   = User::findOrFail($locked->lawyer_id);

            if ($from) {
                $locked->parties()->where('lawyer_name', $from->name)->update(['lawyer_name' => $to->name]);
            }

            $hearings = collect();
            $tasks    = 0;

            if ($transferOpenWork) {
                if ($to->hasPermission('hearings.addMinutes')) {
                    $hearings = self::upcomingHearings($locked)->where('lawyer_id', $fromId)->lockForUpdate()->get();
                    foreach ($hearings as $hearing) {
                        $hearing->update(['lawyer_id' => $to->id, 'reminder_sent_at' => null]);
                    }
                }

                $open = Task::query()
                    ->where('case_id', $locked->id)
                    ->where('assigned_to', $fromId)
                    ->where('status', '!=', TaskStatus::Completed->value)
                    ->lockForUpdate()
                    ->get();
                foreach ($open as $task) {
                    $task->update(['assigned_to' => $to->id, 'reminder_sent_at' => null]);
                }
                $tasks = $open->count();
            }

            return ['changed' => true, 'from' => $from, 'to' => $to, 'hearings' => $hearings, 'tasks' => $tasks];
        });

        if ($result['changed']) {
            foreach ($result['hearings'] as $hearing) {
                event(new HearingRescheduled($hearing));
            }

            event(new LawyerAssignedToCase($case, $result['to']));

            if ($result['from']?->is_active) {
                $result['from']->notify(new CaseTransferredNotification(
                    $case,
                    $result['to']->name,
                    $result['hearings']->isNotEmpty() || $result['tasks'] > 0,
                ));
            }
        }

        return $case;
    }
}
