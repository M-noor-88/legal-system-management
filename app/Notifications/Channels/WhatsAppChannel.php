<?php

namespace App\Notifications\Channels;

use Illuminate\Notifications\Notification;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * WhatsApp delivery via Twilio. Degrades gracefully: if the Twilio
 * credentials are not configured, or the recipient has no phone, the
 * channel simply does nothing (no error, the database/email channels
 * still deliver).
 */
class WhatsAppChannel
{
    public function send(object $notifiable, Notification $notification): void
    {
        $sid   = config('services.twilio.sid');
        $token = config('services.twilio.token');
        $from  = config('services.twilio.whatsapp_from');

        if (empty($sid) || empty($token) || empty($from)) {
            return; // not configured — skip silently
        }

        if (! method_exists($notification, 'toWhatsApp')) {
            return;
        }

        $to = $notifiable->routeNotificationFor('whatsapp', $notification)
            ?? ($notifiable->phone ?? null);

        if (empty($to)) {
            return;
        }

        $message = (string) $notification->toWhatsApp($notifiable);

        if ($message === '') {
            return;
        }

        try {
            Http::asForm()
                ->withBasicAuth($sid, $token)
                ->post("https://api.twilio.com/2010-04-01/Accounts/{$sid}/Messages.json", [
                    'From' => "whatsapp:{$from}",
                    'To'   => 'whatsapp:' . $this->toE164($to),
                    'Body' => $message,
                ]);
        } catch (\Throwable $e) {
            Log::warning('WhatsApp notification failed', ['error' => $e->getMessage()]);
        }
    }

    /** Saudi local `05XXXXXXXX` → E.164 `+9665XXXXXXXX`. */
    private function toE164(string $phone): string
    {
        $digits = preg_replace('/\D/', '', $phone);

        if (str_starts_with($digits, '0')) {
            return '+966' . substr($digits, 1);
        }
        if (str_starts_with($digits, '966')) {
            return '+' . $digits;
        }
        if (str_starts_with($phone, '+')) {
            return $phone;
        }

        return '+' . $digits;
    }
}
