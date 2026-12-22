<?php

namespace App\Domain\Advisory\Services;

use App\Domain\Cases\Services\NumberGenerator;
use App\Enums\AdvisoryContractStage;
use App\Enums\LegalRequestStatus;
use App\Enums\ObligationType;
use App\Models\AdvisoryContract;
use App\Models\LegalRequest;
use App\Models\Obligation;
use App\Support\Concurrency\Locks;
use App\Support\Integrity\Ownership;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

/**
 * Business logic for the client company's own contracts (D-08).
 *
 * The governing principle, restated because everything here follows from it:
 * **the request is the movement, the contract is the record.** A request says
 * who is working on the review and when it is due; a contract says what the
 * document is, when it expires and whether it was ever signed. Neither owns the
 * other's facts.
 */
class AdvisoryContractService
{
    /** Same ceiling and same list as request attachments — one rule system-wide. */
    public const MAX_KB = RequestAttachmentService::MAX_KB;

    public const MIMES = RequestAttachmentService::MIMES;

    public const DISK = RequestAttachmentService::DISK;

    /**
     * The `legal_request_type` lookup key that obliges a contract record (D-08).
     *
     * A literal, not LegalRequestType::ContractReview->value: request types are
     * admin-managed master data and the enum is only their seed source, so the
     * key is what actually exists in the database and in every stored row.
     */
    public const REVIEW_TYPE = 'contract_review';

    /**
     * Request statuses that mean a review is still in flight.
     *
     * `new` counts. A registered review nobody has picked up yet is still an
     * open review of that contract — the office HAS been asked to look at it,
     * and leaving the contract on «مسوّدة» until somebody assigns the work would
     * understate what is actually happening to the document.
     */
    // Public so the integrity check (App\Support\Integrity) re-derives stages from
    // the SAME list instead of a copy that could drift from this one.
    public const OPEN_REVIEW_STATUSES = [
        LegalRequestStatus::New,
        LegalRequestStatus::InProgress,
        LegalRequestStatus::UnderReview,
        LegalRequestStatus::PendingClient,
    ];

    /**
     * Register a contract. The number is allocated inside the transaction that
     * inserts the row, and the retry wraps the transaction rather than sitting
     * inside it — a failed statement aborts a PostgreSQL transaction outright
     * (25P02), so an in-transaction retry would fail every attempt.
     *
     * @param  array<string,mixed>  $data  already validated by the caller
     */
    public function create(array $data): AdvisoryContract
    {
        return NumberGenerator::retryOnDuplicate(fn () => DB::transaction(fn () => $this->insert($data)));
    }

    /**
     * Allocate a number and insert — the transaction-internal primitive behind
     * both create() and ensureForRequest().
     *
     * It exists so a caller that already owns a transaction (registering a
     * review request, which must produce the request AND its contract or
     * neither) can reuse the allocation without nesting a second retry loop
     * inside an outer transaction that a duplicate would already have aborted.
     * NumberGenerator::nextAdvisoryContract() enforces the transaction
     * requirement itself, so calling this outside one fails loudly.
     *
     * @param  array<string,mixed>  $data
     */
    private function insert(array $data): AdvisoryContract
    {
        $data['stage']         ??= AdvisoryContractStage::Draft->value;
        $data['contract_number'] = NumberGenerator::nextAdvisoryContract();

        return AdvisoryContract::create($data);
    }

    /**
     * Apply an edit.
     *
     * ⭐ Moving a reminder date drops the stamp that belongs to it. Without this,
     * an officer who pushes a renewal out by a year on a contract that has
     * already been chased mutes that reminder permanently — the stamp is set,
     * the new date arrives, and nothing fires. Same failure, same fix as
     * ResetHearingReminderOnReschedule, but expressed here rather than through
     * an event because there is exactly one writer.
     *
     * The two stamps are cleared independently: changing the renewal date says
     * nothing about the expiry notice.
     *
     * ⭐ The stage is NOT a plain field here. Editing the title of a contract
     * under review used to post «مسوّدة» back (the form could not show a
     * computed stage) and silently erase what the linked requests had derived.
     * Now:
     *   • a missing stage, the stored stage, or ANY computed stage means
     *     "unchanged" — a computed value in the payload is only the form
     *     echoing what it was shown, possibly moments stale;
     *   • a different manual stage must be one manualTargets() allows from the
     *     stage on the LOCKED row, and `archived` passes the same open-review
     *     guard as archive();
     *   • the derivation runs after the save, so a contract put back on
     *     «مسوّدة» while a review is open lands on «قيد المراجعة» again.
     *
     * The company is fixed for life: a contract is that company's document, and
     * moving it would carry its review history into another company's file.
     *
     * Returns the saved (locked) copy; the passed instance is refreshed too.
     *
     * @param  array<string,mixed>  $data
     */
    public function update(AdvisoryContract $contract, array $data): AdvisoryContract
    {
        $saved = DB::transaction(function () use ($contract, $data) {
            /** @var AdvisoryContract $locked */
            $locked = Locks::fresh($contract);

            if (array_key_exists('client_id', $data)) {
                if (! blank($data['client_id']) && (string) $data['client_id'] !== (string) $locked->client_id) {
                    throw ValidationException::withMessages([
                        'client_id' => 'لا يُنقل العقد إلى شركة أخرى — سجّل عقداً جديداً للشركة الأخرى.',
                    ]);
                }
                unset($data['client_id']);
            }

            $target = $this->manualStageChange($locked, $data['stage'] ?? null);
            unset($data['stage'], $data['contract_number']);

            $locked->fill($data);

            if ($target !== null) {
                if ($target === AdvisoryContractStage::Archived) {
                    $this->assertNoOpenReview($locked, 'stage');
                }
                $locked->stage = $target;
            }

            if ($locked->isDirty('renewal_date')) {
                $locked->renewal_reminder_sent_at = null;
            }

            if ($locked->isDirty('end_date')) {
                $locked->expiry_reminder_sent_at = null;
            }

            $locked->save();

            // No-op outside draft/under_review/reviewed (acceptsReviewDerivation).
            return $this->deriveStage($locked);
        });

        $contract->setRawAttributes($saved->getAttributes(), true);

        return $saved;
    }

    /**
     * The manual stages the edit form may move a contract to from $from.
     *
     *   • from a manual stage — any manual stage (the enum's docblock explains
     *     why every such pair is legitimate);
     *   • from `under_review` — none: work is in flight, signing would
     *     contradict it, archiving is refused while it runs, and «مسوّدة» would
     *     be re-derived straight back;
     *   • from `reviewed` — sign it, or archive it (draft would be re-derived);
     *   • from `expired` — re-sign after the dates were extended, or archive.
     *
     * @return list<AdvisoryContractStage>
     */
    public static function manualTargets(AdvisoryContractStage $from): array
    {
        return match ($from) {
            AdvisoryContractStage::UnderReview => [],
            AdvisoryContractStage::Reviewed,
            AdvisoryContractStage::Expired     => [AdvisoryContractStage::Signed, AdvisoryContractStage::Archived],
            default                            => array_values(array_filter(
                AdvisoryContractStage::cases(),
                fn (AdvisoryContractStage $s) => ! $s->isDerived(),
            )),
        };
    }

    /**
     * The edit form's stage options for a contract on $from — the targets above,
     * shaped like AdvisoryContractStage::manualOptions().
     *
     * @return list<array{value:string, name:string}>
     */
    public static function manualTargetOptions(AdvisoryContractStage $from): array
    {
        return array_map(
            fn (AdvisoryContractStage $s) => ['value' => $s->value, 'name' => $s->label()],
            self::manualTargets($from),
        );
    }

    /** The stage the edit asks for, or null when it asks for no change. */
    private function manualStageChange(AdvisoryContract $locked, mixed $posted): ?AdvisoryContractStage
    {
        if (blank($posted)) {
            return null;
        }

        $stage = AdvisoryContractStage::tryFrom((string) $posted);

        if ($stage === null) {
            throw ValidationException::withMessages(['stage' => 'حقل المرحلة غير صالح.']);
        }

        if ($stage === $locked->stage || $stage->isDerived()) {
            return null;
        }

        if (! in_array($stage, self::manualTargets($locked->stage), true)) {
            throw ValidationException::withMessages([
                'stage' => 'لا يُنقل العقد من مرحلة «'.$locked->stage->label().'» إلى «'.$stage->label().'» من نموذج التعديل.',
            ]);
        }

        return $stage;
    }

    /**
     * ⭐ ق-2 — recompute the review-driven stage from the contract's requests.
     *
     * Two decisions are doing the work here.
     *
     * FIRST, it recomputes from scratch instead of reacting to the transition
     * that triggered it. A differential rule ("the request completed, so mark
     * the contract reviewed") is simply wrong as soon as a contract carries more
     * than one request — which is the normal shape, not the exotic one: D-08
     * shows a supply contract with an initial review, an addendum review and a
     * renewal review across three years. Completing the second while the third
     * is running would have announced «reviewed» on a contract genuinely under
     * review. Counting cannot get that wrong whatever order events arrive in.
     *
     * SECOND, and load-bearing: it refuses to touch a contract the office has
     * already pronounced on. Reviewing an addendum to a signed contract does not
     * make the contract unsigned, and an archived contract is out of service
     * whatever anyone opens against it. `acceptsReviewDerivation()` names that
     * set; `expired` is excluded even though it is itself derived.
     */
    public function deriveStage(AdvisoryContract $contract): AdvisoryContract
    {
        if (! $contract->stage->acceptsReviewDerivation()) {
            return $contract;
        }

        $open = array_map(fn (LegalRequestStatus $s) => $s->value, self::OPEN_REVIEW_STATUSES);

        // One query, two correlated filters — not two count() calls.
        $row = LegalRequest::query()
            ->where('advisory_contract_id', $contract->id)
            ->selectRaw(
                'count(*) filter (where status in (?, ?, ?, ?)) as open_reviews,'
                .' count(*) filter (where status = ?) as done_reviews',
                [...$open, LegalRequestStatus::Completed->value],
            )
            ->first();

        $derived = match (true) {
            (int) $row->open_reviews > 0 => AdvisoryContractStage::UnderReview,
            (int) $row->done_reviews > 0 => AdvisoryContractStage::Reviewed,
            default                      => AdvisoryContractStage::Draft,
        };

        if ($contract->stage !== $derived) {
            $contract->update(['stage' => $derived->value]);
        }

        return $contract;
    }

    /**
     * ⭐ ق-5 — guarantee that a `contract_review` request has something to review.
     *
     * D-08 makes the link mandatory for this request type. The invariant is held
     * by CONSTRUCTION rather than by rejection: refusing the request with a 422
     * would mean the first thing a company meets in the portal is a validation
     * error about a field whose necessity it has no way to understand. Instead
     * the record is created from what the requester does know.
     *
     * `title` and `counterparty` are asked of the company because they are facts
     * only the company holds — the office learns them by telephoning otherwise.
     * The type, the dates and the renewal terms are NOT asked: those are the
     * office's to establish while it reads the contract, so the record is born
     * unclassified and completed during the review.
     *
     * Returns the contract id to store on the request, or null when the request
     * is not a review at all.
     *
     * MUST run inside the caller's transaction, so that a request and the record
     * it reviews are created together or not at all — a contract left behind by
     * a failed request insert is an archive entry for a review nobody asked for.
     *
     * @param  array<string,mixed>  $data  the request's validated payload
     */
    public function ensureForRequest(array $data, string $reviewTypeKey = self::REVIEW_TYPE): ?string
    {
        if (($data['type'] ?? null) !== $reviewTypeKey) {
            return null;
        }

        // An existing contract was chosen — a second or third review of a
        // document already in the archive, which is the whole point of D-08.
        //
        // ⭐ The chosen contract must be THIS company's. A posted id is only a
        // claim: without the check a request (and every review it drives,
        // deriveStage included) could hang off another company's archive. The
        // form carries BelongsToClient too; this is the guard for every other
        // way a write arrives.
        if (! blank($data['advisory_contract_id'] ?? null)) {
            $chosen = AdvisoryContract::query()->find($data['advisory_contract_id']);

            if ($chosen === null) {
                throw ValidationException::withMessages([
                    'advisory_contract_id' => 'العقد المختار غير موجود.',
                ]);
            }

            Ownership::assertSameClient(
                isset($data['client_id']) ? (string) $data['client_id'] : null,
                ['advisory_contract_id' => $chosen],
            );

            return $chosen->id;
        }

        $title = trim((string) ($data['contract_title'] ?? '')) !== ''
            ? trim((string) $data['contract_title'])
            : (string) ($data['subject'] ?? 'عقد قيد المراجعة');

        return $this->insert([
            'client_id'    => $data['client_id'],
            'title'        => mb_substr($title, 0, 300),
            'type'         => null,
            'counterparty' => blank($data['contract_counterparty'] ?? null)
                ? null
                : trim((string) $data['contract_counterparty']),
            'stage'        => AdvisoryContractStage::Draft->value,
        ])->id;
    }

    /**
     * Attach (or replace) the office's copy of the contract.
     *
     * Old file off the disk BEFORE the row points somewhere else — the reverse
     * order orphans a file on a private disk that nothing will ever clean up.
     */
    public function storeFile(AdvisoryContract $contract, UploadedFile $file): AdvisoryContract
    {
        if ($contract->file_path !== null) {
            Storage::disk(self::DISK)->delete($contract->file_path);
        }

        $contract->update([
            'file_path' => $file->store("advisory-contracts/{$contract->id}", self::DISK),
            'file_name' => $file->getClientOriginalName(),
            'file_size' => $file->getSize(),
        ]);

        return $contract;
    }

    public function deleteFile(AdvisoryContract $contract): AdvisoryContract
    {
        if ($contract->file_path !== null) {
            Storage::disk(self::DISK)->delete($contract->file_path);
        }

        $contract->update(['file_path' => null, 'file_name' => null, 'file_size' => null]);

        return $contract;
    }

    /**
     * Mark an unsigned contract as signed — the one-click half of what the edit
     * form already allows, for the stage change the office makes most often.
     *
     * Bounded by `acceptsSignature()`: a draft, or a contract the office has
     * finished reviewing. Refused elsewhere rather than quietly re-stamping —
     * this is a shortcut for one specific step, not a general stage setter.
     * Every other move goes through the edit form, which validates against
     * `manualValues()` and so cannot be talked into a derived stage.
     *
     * ⭐ Signing takes the contract OUT of `acceptsReviewDerivation()`, and that
     * is the point rather than a side effect: reviewing an addendum to a signed
     * contract must never drag the contract back to «قيد المراجعة» (D-08).
     */
    public function sign(AdvisoryContract $contract): AdvisoryContract
    {
        $saved = DB::transaction(function () use ($contract) {
            /** @var AdvisoryContract $locked */
            $locked = Locks::fresh($contract);

            // Checked on the LOCKED copy: a review opened (or a second click
            // landed) since the page was drawn is seen here, not missed.
            abort_unless(
                $locked->stage->acceptsSignature(),
                422,
                'لا يُوقَّع عقد في مرحلة «'.$locked->stage->label().'» — استخدم تعديل العقد لتغيير مرحلته.',
            );

            $locked->update(['stage' => AdvisoryContractStage::Signed->value]);

            return $locked;
        });

        $contract->setRawAttributes($saved->getAttributes(), true);

        return $saved;
    }

    /**
     * Take a contract out of service.
     *
     * Refused while a review is running, because archiving would strand that
     * work: the request stays open pointing at a contract the office has
     * declared finished with. The edit form's «مؤرشف» goes through the same
     * guard (assertNoOpenReview), so there is no second door around it.
     */
    public function archive(AdvisoryContract $contract): AdvisoryContract
    {
        $saved = DB::transaction(function () use ($contract) {
            /** @var AdvisoryContract $locked */
            $locked = Locks::fresh($contract);

            abort_if($locked->stage->isClosed(), 422, 'هذا العقد مؤرشف أصلاً');

            $this->assertNoOpenReview($locked);

            $locked->update(['stage' => AdvisoryContractStage::Archived->value]);

            return $locked;
        });

        $contract->setRawAttributes($saved->getAttributes(), true);

        return $saved;
    }

    /**
     * @param  string|null  $field  from a form: report on this field (a 422 the
     *                              form renders under the select) instead of aborting
     */
    private function assertNoOpenReview(AdvisoryContract $contract, ?string $field = null): void
    {
        $openReviews = LegalRequest::query()
            ->where('advisory_contract_id', $contract->id)
            ->whereIn('status', array_map(fn (LegalRequestStatus $s) => $s->value, self::OPEN_REVIEW_STATUSES))
            ->count();

        if ($openReviews === 0) {
            return;
        }

        $message = 'لا يمكن أرشفة عقد عليه مراجعة جارية — أنهِ الطلب المرتبط أو ألغِه أولاً';

        if ($field !== null) {
            throw ValidationException::withMessages([$field => $message]);
        }

        abort(422, $message);
    }

    /**
     * The renewal deadline a contract implies (D-08 §5), created only when the
     * officer accepts the suggestion on the form.
     *
     * Idempotent by design: an obligation of this type already standing against
     * this contract means the deadline is tracked, and a second one would just
     * produce two reminders about one date.
     */
    public function ensureRenewalObligation(AdvisoryContract $contract, ?string $responsibleUserId): ?Obligation
    {
        if ($contract->renewal_date === null) {
            return null;
        }

        $existing = Obligation::query()
            ->where('advisory_contract_id', $contract->id)
            ->where('type', ObligationType::ContractRenewal->value)
            ->whereIn('status', \App\Enums\ObligationStatus::liveValues())
            ->first();

        if ($existing !== null) {
            return $existing;
        }

        return Obligation::create([
            'client_id'            => $contract->client_id,
            'advisory_contract_id' => $contract->id,
            'responsible_user_id'  => $responsibleUserId,
            'title'                => "تجديد العقد {$contract->contract_number} — {$contract->title}",
            'type'                 => ObligationType::ContractRenewal->value,
            'due_date'             => $contract->renewal_date->toDateString(),
            'reminder_days'        => $contract->reminder_days,
        ]);
    }

    /**
     * The wire shape. `file_path` never crosses it — shipping a storage path
     * invites somebody to build a URL out of it, and this disk has none.
     *
     * @return array<string, mixed>
     */
    public static function filePayload(AdvisoryContract $contract, string $downloadUrl): ?array
    {
        if ($contract->file_path === null) {
            return null;
        }

        return [
            'name'         => $contract->file_name,
            'size'         => $contract->file_size,
            'download_url' => $downloadUrl,
        ];
    }
}
