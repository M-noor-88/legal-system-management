<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class NotificationPreference extends Model
{
    use HasUuids;

    protected $fillable = [
        'user_id', 'email_enabled', 'whatsapp_enabled', 'sms_enabled',
    ];

    protected function casts(): array
    {
        return [
            'email_enabled'    => 'boolean',
            'whatsapp_enabled' => 'boolean',
            'sms_enabled'      => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
