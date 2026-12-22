<?php

namespace App\Observers;

use App\Models\NotificationPreference;
use App\Models\User;

class UserObserver
{
    public function created(User $user): void
    {
        NotificationPreference::create([
            'user_id'          => $user->id,
            'email_enabled'    => true,
            'whatsapp_enabled' => false,
            'sms_enabled'      => false,
        ]);
    }
}
