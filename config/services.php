<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | External Notification Channels (Sprint 7)
    |--------------------------------------------------------------------------
    | WhatsApp (Twilio) and SMS (Unifonic / Msegat). All optional — the
    | custom channels degrade gracefully (skip silently) when unconfigured.
    */

    'twilio' => [
        'sid'           => env('TWILIO_SID'),
        'token'         => env('TWILIO_TOKEN'),
        'whatsapp_from' => env('TWILIO_WHATSAPP_FROM'),
    ],

    'unifonic' => [
        'app_sid' => env('UNIFONIC_APP_SID'),
        'sender'  => env('UNIFONIC_SENDER', 'LegalOffice'),
    ],

    'msegat' => [
        'api_key' => env('MSEGAT_API_KEY'),
        'sender'  => env('MSEGAT_SENDER'),
    ],

];
