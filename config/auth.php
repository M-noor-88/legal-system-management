<?php

use App\Models\Client;
use App\Models\User;

return [

    'defaults' => [
        'guard' => env('AUTH_GUARD', 'web'),
        'passwords' => env('AUTH_PASSWORD_BROKER', 'users'),
    ],

    'guards' => [
        'web' => [
            'driver' => 'session',
            'provider' => 'users',
        ],
        'client' => [
            'driver' => 'session',
            'provider' => 'clients',
        ],
    ],

    'providers' => [
        'users' => [
            'driver' => 'eloquent',
            'model' => User::class,
        ],
        'clients' => [
            'driver' => 'eloquent',
            'model' => Client::class,
        ],
    ],

    'passwords' => [
        'users' => [
            'provider' => 'users',
            'table' => env('AUTH_PASSWORD_RESET_TOKEN_TABLE', 'password_reset_tokens'),
            'expire' => 60,
            'throttle' => 60,
        ],
        // Its own table (PLT-01): the token table is keyed by e-mail alone, so
        // sharing one let a staff member and a client with the same address
        // overwrite each other's reset link.
        'clients' => [
            'provider' => 'clients',
            'table' => 'client_password_reset_tokens',
            'expire' => 60,
            'throttle' => 60,
        ],
    ],

    'password_timeout' => env('AUTH_PASSWORD_TIMEOUT', 10800),

    /*
    | Ask an outside service whether a new password has appeared in a known
    | breach (Password::uncompromised). Off by default: a server that cannot
    | reach the internet would otherwise refuse every password (SEC-15).
    */
    'password_uncompromised' => (bool) env('AUTH_PASSWORD_UNCOMPROMISED', false),

    /*
    | The first account `db:seed` creates (SEC-05). Required in production —
    | the seeder refuses to run without both. Elsewhere a missing password is
    | generated and printed once. Read through config, never env(), so a
    | cached configuration still reaches the seeder.
    */
    'seed_admin' => [
        'email'    => env('ADMIN_EMAIL'),
        'password' => env('ADMIN_PASSWORD'),
    ],

];
