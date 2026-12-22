<?php

namespace App\Notifications\Channels;

use Illuminate\Notifications\Notification;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * SMS delivery via Unifonic (preferred) or Msegat. Degrades gracefully:
 * if neither provider is configured, or the recipient has no phone, the
 * channel does nothing.
 */
class SmsChannel
{
    public function send(object $notifiable, Notification $notification): void
    {
        $unifonic = config('services.unifonic.app_sid');
        $msegat   = config('services.msegat.api_key');

        if (empty($unifonic) && empty($msegat)) {
            return; // not configured — skip silently
        }

        if (! method_exists($notification, 'toSms')) {
            return;
        }

        $to = $notifiable->routeNotificationFor('sms', $notification)
            ?? ($notifiable->phone ?? null);

        if (empty($to)) {
            return;
        }

        $message = (string) $notification->toSms($notifiable);

        if ($message === '') {
            return;
        }

        try {
            if (! empty($unifonic)) {
                Http::asForm()->post('https://el.cloud.unifonic.com/rest/SMS/messages', [
                    'AppSid'    => $unifonic,
                    'SenderID'  => config('services.unifonic.sender'),
                    'Body'      => $message,
                    'Recipient' => $this->toE164($to),
                ]);
            } else {
                Http::asForm()->post('https://www.msegat.com/gw/sendsms.php', [
                    'apiKey'     => $msegat,
                    'userSender' => config('services.msegat.sender'),
                    'msg'        => $message,
                    'numbers'    => $this->toLocal($to),
                ]);
            }
        } catch (\Throwable $e) {
            Log::warning('SMS notification failed', ['error' => $e->getMessage()]);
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

        return '+' . $digits;
    }

    /** Msegat expects `9665XXXXXXXX` (no plus). */
    private function toLocal(string $phone): string
    {
        return ltrim($this->toE164($phone), '+');
    }
}
