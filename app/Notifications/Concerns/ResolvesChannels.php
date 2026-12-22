<?php

namespace App\Notifications\Concerns;

use App\Models\Client;
use App\Models\User;
use App\Notifications\Channels\SmsChannel;
use App\Notifications\Channels\WhatsAppChannel;

/**
 * Resolves a notification's delivery channels from the recipient's
 * preferences. The `database` channel (the in-app bell) is always included.
 * Staff (`User`) channels follow their `notification_preferences` row — SMS
 * and WhatsApp only once they have a phone on «حسابي» — while
 * clients follow the channel flags on their own record, which they manage from
 * the portal (email defaults on, WhatsApp/SMS opt-in).
 */
trait ResolvesChannels
{
    protected function preferredChannels(object $notifiable): array
    {
        $channels = ['database'];

        if ($notifiable instanceof User) {
            $prefs = $notifiable->notificationPreferences;

            if ($prefs?->email_enabled && ! empty($notifiable->email)) {
                $channels[] = 'mail';
            }
            // A switch with no number behind it would queue a message that
            // fails for want of a recipient — skipped, as for a client (D-29).
            if ($prefs?->whatsapp_enabled && ! empty($notifiable->phone)) {
                $channels[] = WhatsAppChannel::class;
            }
            if ($prefs?->sms_enabled && ! empty($notifiable->phone)) {
                $channels[] = SmsChannel::class;
            }
        } elseif ($notifiable instanceof Client) {
            if ($notifiable->email_enabled && ! empty($notifiable->email)) {
                $channels[] = 'mail';
            }
            if ($notifiable->whatsapp_enabled && ! empty($notifiable->phone)) {
                $channels[] = WhatsAppChannel::class;
            }
            if ($notifiable->sms_enabled && ! empty($notifiable->phone)) {
                $channels[] = SmsChannel::class;
            }
        } elseif (! empty($notifiable->email)) {
            // Any other notifiable — default to database + email.
            $channels[] = 'mail';
        }

        return array_values(array_unique($channels));
    }
}
