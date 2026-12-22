<?php

namespace App\Policies;

use App\Models\User;

class OfficeSettingPolicy
{
    /** All staff can view office settings. */
    public function view(User $user): bool
    {
        return true;
    }

    public function update(User $user): bool
    {
        return $user->hasPermission('settings.office');
    }
}
