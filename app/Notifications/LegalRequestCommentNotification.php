<?php

namespace App\Notifications;

use App\Models\Client;
use App\Models\RequestComment;
use App\Notifications\Concerns\ResolvesChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Str;

/**
 * A new comment on a request, sent to the other side of the conversation.
 *
 * It is only ever constructed for an EXTERNAL comment — the listener refuses
 * internal ones outright — but the guard is repeated here because a notification
 * class outlives the listener that first dispatched it.
 */
class LegalRequestCommentNotification extends Notification implements ShouldQueue
{
    use Queueable, ResolvesChannels;

    public function __construct(public readonly RequestComment $comment) {}

    public function via(object $notifiable): array
    {
        return $this->comment->is_internal ? [] : $this->preferredChannels($notifiable);
    }

    public function toDatabase(object $notifiable): array
    {
        return [
            'type'  => 'legal_request_comment',
            'title' => 'تعليق جديد على طلب قانوني',
            'body'  => "{$this->author()} على الطلب {$this->number()}: «{$this->excerpt()}»",
            'link'  => $this->link($notifiable),
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("تعليق جديد على الطلب {$this->number()}")
            ->greeting("مرحباً {$notifiable->name}")
            ->line("{$this->author()} على الطلب {$this->number()}:")
            ->line("«{$this->excerpt()}»")
            ->action('فتح الطلب', url($this->link($notifiable)));
    }

    public function toWhatsApp(object $notifiable): string
    {
        return "💬 {$this->author()} على الطلب {$this->number()}: «{$this->excerpt()}»";
    }

    public function toSms(object $notifiable): string
    {
        return "تعليق جديد على الطلب {$this->number()}";
    }

    private function number(): string
    {
        return $this->comment->legalRequest?->request_number ?? '';
    }

    private function author(): string
    {
        if ($this->comment->author_type === Client::class) {
            return $this->comment->contact?->name
                ? "علّق {$this->comment->contact->name} من الشركة"
                : 'علّقت الشركة';
        }

        return $this->comment->author?->name
            ? "علّق {$this->comment->author->name}"
            : 'علّق المكتب';
    }

    /** Enough to decide whether to open it now; never the whole comment. */
    private function excerpt(): string
    {
        return Str::limit($this->comment->body, 120);
    }

    private function link(object $notifiable): string
    {
        return $notifiable instanceof Client
            ? "/portal/requests/{$this->comment->legal_request_id}"
            : "/advisory/requests/{$this->comment->legal_request_id}";
    }
}
