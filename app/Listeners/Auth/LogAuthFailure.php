<?php

namespace App\Listeners\Auth;

use Illuminate\Auth\Events\Failed;
use Illuminate\Auth\Events\Lockout;

/**
 * SEC-16 — a failed sign-in and a lock-out leave a line in the audit trail
 * (log `auth`): the e-mail that was tried, lower-cased, the guard and the
 * address. Never the password — only the e-mail is read from the credentials.
 *
 * Synchronous on purpose: it is one INSERT, and a queued job would land up to
 * a minute later, after the attempts it is meant to explain.
 *
 * `causedByAnonymous()` because nobody caused it in the trail's sense, and the
 * default resolver would otherwise name whoever is signed in on the OTHER guard
 * of the same browser.
 */
class LogAuthFailure
{
    public function handleFailed(Failed $event): void
    {
        activity('auth')
            ->causedByAnonymous()
            ->event('login_failed')
            ->withProperties([
                'email' => self::email($event->credentials['email'] ?? null),
                'guard' => $event->guard,
                'ip'    => request()->ip(),
            ])
            ->log('محاولة دخول فاشلة');
    }

    public function handleLockout(Lockout $event): void
    {
        activity('auth')
            ->causedByAnonymous()
            ->event('lockout')
            ->withProperties([
                'email' => self::email($event->request->input('email')),
                'guard' => $event->request->routeIs('portal.*') ? 'client' : 'web',
                'ip'    => $event->request->ip(),
            ])
            ->log('إيقاف مؤقت للدخول بعد محاولات متكررة');
    }

    private static function email(mixed $value): ?string
    {
        return is_string($value) ? mb_strtolower(trim($value)) : null;
    }
}
