<?php

namespace App\Providers;

use App\Models\AdvisoryContract;
use App\Models\Client;
use App\Models\Document;
use App\Models\FeeContract;
use App\Models\Hearing;
use App\Models\Invoice;
use App\Models\LegalCase;
use App\Models\LegalRequest;
use App\Models\Obligation;
use App\Models\OfficeSetting;
use App\Models\Task;
use App\Models\User;
use App\Observers\UserObserver;
use App\Policies\AdvisoryContractPolicy;
use App\Policies\CasePolicy;
use App\Policies\ClientPolicy;
use App\Policies\DocumentPolicy;
use App\Policies\FeeContractPolicy;
use App\Policies\HearingPolicy;
use App\Policies\InvoicePolicy;
use App\Policies\LegalRequestPolicy;
use App\Policies\ObligationPolicy;
use App\Policies\OfficeSettingPolicy;
use App\Policies\TaskPolicy;
use App\Policies\UserPolicy;
use App\Session\MultiGuardDatabaseSessionHandler;
use Illuminate\Auth\Events\Lockout;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\Rules\Password;
use Illuminate\Support\Facades\Session;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void {}

    public function boot(): void
    {
        // Behind cPanel's SSL/proxy, force HTTPS URL + asset generation in prod.
        if ($this->app->environment('production')) {
            URL::forceScheme('https');
        }

        Gate::policy(LegalCase::class,     CasePolicy::class);
        Gate::policy(Client::class,        ClientPolicy::class);
        Gate::policy(User::class,          UserPolicy::class);
        Gate::policy(OfficeSetting::class, OfficeSettingPolicy::class);
        Gate::policy(Hearing::class,       HearingPolicy::class);
        Gate::policy(Task::class,          TaskPolicy::class);
        Gate::policy(Document::class,      DocumentPolicy::class);
        Gate::policy(FeeContract::class,   FeeContractPolicy::class);
        Gate::policy(Invoice::class,       InvoicePolicy::class);
        Gate::policy(\App\Models\Receipt::class, \App\Policies\ReceiptPolicy::class);
        Gate::policy(LegalRequest::class,  LegalRequestPolicy::class);
        Gate::policy(AdvisoryContract::class, AdvisoryContractPolicy::class);
        Gate::policy(Obligation::class,      ObligationPolicy::class);

        // NOTE: a super role (`roles.is_super`) is empowered via its permission
        // map (isSuperAdmin ⇒ hasPermission() is always true), NOT via
        // Gate::before. This deliberately lets policies still run so business
        // guards hold for super too — e.g. "nobody switches themselves off".

        User::observe(UserObserver::class);

        // 🔴 Overrides the BUILT-IN `database` session driver, which is legal:
        // SessionManager checks its custom creators before its own factory
        // methods. Without this the framework stamps `sessions.user_id` from the
        // default guard alone, so every client-portal session was written with a
        // NULL owner — and a session with no owner is one the office cannot see
        // on the client's file and therefore cannot revoke.
        //
        // Registered in boot() so it is in place before StartSession resolves the
        // driver on the first request.
        Session::extend('database', fn ($app) => new MultiGuardDatabaseSessionHandler(
            $app['db']->connection(config('session.connection')),
            config('session.table', 'sessions'),
            config('session.lifetime'),
            $app,
        ));

        $this->configureRateLimiting();
        $this->configurePasswordPolicy();
    }

    /**
     * Named rate limiters (SEC-16, SEC-28) — one bucket per purpose.
     *
     * The bare `throttle:N,1` they replace keyed every request without a user
     * on the DEFAULT guard by «domain|IP», so unrelated routes shared one
     * counter: a portal client polling the bell from an office's shared IP used
     * up the staff login. A named limiter's key is prefixed with its name by
     * the framework, so no two of these can ever share a counter.
     */
    private function configureRateLimiting(): void
    {
        $signIn = function (string $prefix, string $formRoute, string $message = 'محاولات دخول كثيرة. انتظر دقيقة ثم حاول مجدداً.') {
            return function (Request $request) use ($prefix, $formRoute, $message) {
                $input = $request->input('email');
                $email = is_string($input) ? mb_strtolower(trim($input)) : '';

                $refuse = function (Request $request) use ($formRoute, $message) {
                    event(new Lockout($request));

                    // Back to the form with the reason under the e-mail field —
                    // a raw 429 page reads like a crash and says nothing.
                    return redirect()->route($formRoute)
                        ->withErrors(['email' => $message])
                        ->withInput($request->only('email', 'remember'));
                };

                return [
                    // Per account: five tries a minute at one e-mail …
                    Limit::perMinute(5)->by("{$prefix}:{$email}|{$request->ip()}")->response($refuse),
                    // … and a ceiling per address, so cycling e-mails does not
                    // buy unlimited guesses. High enough for an office behind NAT.
                    Limit::perMinute(30)->by("{$prefix}-ip:{$request->ip()}")->response($refuse),
                ];
            };
        };

        RateLimiter::for('login', $signIn('login', 'login'));
        RateLimiter::for('portal-login', $signIn('portal-login', 'portal.login'));

        // «نسيت كلمة المرور» — the same shape in buckets of their own, so asking
        // for a link never spends sign-in attempts, nor the other way round.
        $tooMany = 'طلبات كثيرة. انتظر دقيقة ثم حاول مجدداً.';
        RateLimiter::for('password-reset', $signIn('password-reset', 'password.request', $tooMany));
        RateLimiter::for('portal-password-reset', $signIn('portal-password-reset', 'portal.password.request', $tooMany));

        // Per account, from the area's own guard: two tabs of one client share
        // a bucket, two clients behind one IP do not.
        RateLimiter::for('bell', function (Request $request) {
            $who = $request->routeIs('portal.*')
                ? 'client:'.$request->user('client')?->getAuthIdentifier()
                : 'user:'.$request->user('web')?->getAuthIdentifier();

            return Limit::perMinute(30)->by($who.'|'.$request->ip());
        });

        RateLimiter::for('search', fn (Request $request) => Limit::perMinute(120)
            ->by('user:'.$request->user('web')?->getAuthIdentifier().'|'.$request->ip()));

        RateLimiter::for('guide', fn (Request $request) => Limit::perMinute(60)->by($request->ip()));
    }

    /**
     * One password policy for every form that sets a password (SEC-15).
     * `uncompromised()` asks an outside service, so it is switched on only
     * where the server is known to reach the internet.
     */
    private function configurePasswordPolicy(): void
    {
        Password::defaults(function () {
            $rule = Password::min(10)->letters()->numbers()->max(100);

            return config('auth.password_uncompromised') ? $rule->uncompromised() : $rule;
        });
    }
}
