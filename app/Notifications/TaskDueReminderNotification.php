<?php

namespace App\Notifications;

use App\Models\Task;
use App\Notifications\Concerns\ResolvesChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Due-date reminder sent to the task's assignee, `reminder_days` before the
 * deadline. Channels follow the assignee's notification preferences.
 */
class TaskDueReminderNotification extends Notification implements ShouldQueue
{
    use Queueable, ResolvesChannels;

    public function __construct(public readonly Task $task) {}

    public function via(object $notifiable): array
    {
        return $this->preferredChannels($notifiable);
    }

    public function toDatabase(object $notifiable): array
    {
        return [
            'type'  => 'task_due_reminder',
            'title' => 'تذكير بمهمة قرب موعدها',
            'body'  => "تذكير: المهمة «{$this->task->title}» يحين موعدها في {$this->due()}{$this->caseSuffix()}",
            'link'  => "/tasks/{$this->task->id}",
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("تذكير بمهمة — {$this->task->title}")
            ->greeting("مرحباً {$notifiable->name}")
            ->line("نذكّرك بأن لديك مهمة «{$this->task->title}» يحين موعدها في {$this->due()}{$this->caseSuffix()}.")
            ->action('عرض المهمة', url("/tasks/{$this->task->id}"));
    }

    public function toWhatsApp(object $notifiable): string
    {
        return "📝 تذكير: المهمة «{$this->task->title}» يحين موعدها في {$this->due()}";
    }

    public function toSms(object $notifiable): string
    {
        return "تذكير: المهمة «{$this->task->title}» يحين موعدها في {$this->due()}";
    }

    private function due(): string
    {
        return $this->task->due_date?->format('Y-m-d') ?? '';
    }

    private function caseSuffix(): string
    {
        $number = $this->task->case?->case_number;

        return $number ? " (القضية {$number})" : '';
    }
}
