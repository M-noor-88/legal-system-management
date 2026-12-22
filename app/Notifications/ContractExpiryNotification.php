<?php

namespace App\Notifications;

use App\Models\AdvisoryContract;
use App\Notifications\Concerns\ResolvesChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * The advance warning on a client company's contract.
 *
 * ONE class carrying a `$kind` rather than two, because the recipients, the
 * channels and the link are identical and only the sentence differs. They remain
 * two genuinely distinct events all the same — «time to negotiate the renewal»
 * asks for different work from «this is about to lapse» — which is why each has
 * its own idempotency stamp on the contract and each can fire without consuming
 * the other's (ق-3).
 *
 * Office-facing only. The company reads its own dates in the portal but is not
 * pushed a notification about them: a renewal the office has not yet decided
 * anything about would raise a question with no answer behind it.
 */
class ContractExpiryNotification extends Notification implements ShouldQueue
{
    use Queueable, ResolvesChannels;

    public const RENEWAL = 'renewal';

    public const EXPIRY = 'expiry';

    public function __construct(
        public readonly AdvisoryContract $contract,
        public readonly string $kind = self::EXPIRY,
    ) {}

    public function via(object $notifiable): array
    {
        return $this->preferredChannels($notifiable);
    }

    public function toDatabase(object $notifiable): array
    {
        return [
            'type'  => $this->isRenewal() ? 'contract_renewal_due' : 'contract_expiry_due',
            'title' => $this->isRenewal() ? 'اقترب موعد تجديد عقد' : 'اقترب انتهاء عقد',
            'body'  => $this->line(),
            'link'  => "/advisory/contracts/{$this->contract->id}",
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject(($this->isRenewal() ? 'تجديد عقد' : 'انتهاء عقد')." — {$this->contract->contract_number}")
            ->greeting("مرحباً {$notifiable->name}")
            ->line($this->line())
            ->action('عرض العقد', url("/advisory/contracts/{$this->contract->id}"));
    }

    public function toWhatsApp(object $notifiable): string
    {
        return ($this->isRenewal() ? '🔔 ' : '⏳ ').$this->line();
    }

    public function toSms(object $notifiable): string
    {
        return $this->line();
    }

    private function isRenewal(): bool
    {
        return $this->kind === self::RENEWAL;
    }

    private function line(): string
    {
        $company = $this->contract->client?->company_name ?: $this->contract->client?->name;
        $suffix  = $company ? " ({$company})" : '';

        return $this->isRenewal()
            ? "موعد تجديد العقد {$this->contract->contract_number} «{$this->contract->title}» في {$this->date($this->contract->renewal_date)}{$suffix}"
            : "ينتهي العقد {$this->contract->contract_number} «{$this->contract->title}» في {$this->date($this->contract->end_date)}{$suffix}";
    }

    private function date(mixed $value): string
    {
        return $value?->format('Y-m-d') ?? '';
    }
}
