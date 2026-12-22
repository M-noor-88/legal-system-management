<?php

namespace App\Notifications;

use App\Models\Client;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * «نسيت كلمة المرور» — the link to set a new password (PLT-01).
 *
 * Mail only: a reset link is not something to leave sitting in the bell, and
 * the person asking is by definition not signed in to see it. The link goes
 * to the form of the account's own area — a client's to the portal, a staff
 * member's to the staff form — because each form talks to its own broker.
 *
 * Queued like every other notification here; the scheduler-driven worker
 * delivers within about a minute, which is accepted for a reset as well.
 */
class ResetPasswordNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(#[\SensitiveParameter] public readonly string $token) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $route = $notifiable instanceof Client ? 'portal.password.reset' : 'password.reset';
        $url   = route($route, ['token' => $this->token, 'email' => $notifiable->getEmailForPasswordReset()]);

        $minutes = (int) config('auth.passwords.'.($notifiable instanceof Client ? 'clients' : 'users').'.expire', 60);

        return (new MailMessage)
            ->subject('تعيين كلمة مرور جديدة')
            ->greeting("مرحباً {$notifiable->name}")
            ->line('وصلنا طلب لتعيين كلمة مرور جديدة لحسابك.')
            ->action('تعيين كلمة المرور', $url)
            ->line("الرابط صالح لمدة {$minutes} دقيقة، ولمرة واحدة.")
            ->line('إن لم تطلب ذلك فتجاهل هذه الرسالة؛ كلمة مرورك الحالية تبقى كما هي.');
    }
}
