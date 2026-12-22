<?php

use App\Http\Middleware\ClientPortalGuard;
use App\Http\Middleware\EnsureFeature;
use App\Http\Middleware\EnsurePasswordIsFresh;
use App\Http\Middleware\EnsurePermission;
use App\Http\Middleware\EnsureUserIsActive;
use App\Http\Middleware\SetLocale;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->web(append: [
            // Click-jacking / sniffing / referrer hardening on every page.
            \App\Http\Middleware\SecurityHeaders::class,
            // Before anything reads the user: a switched-off account is out
            // before a page is built for it (SEC-03).
            EnsureUserIsActive::class,
            \App\Http\Middleware\HandleInertiaRequests::class,
            \Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets::class,
            SetLocale::class,
        ]);

        $middleware->alias([
            'permission'    => EnsurePermission::class,
            'portal.guard'  => ClientPortalGuard::class,
            'feature'       => EnsureFeature::class,
            'password.fresh' => EnsurePasswordIsFresh::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Replace the framework's bare error screens with a branded Inertia page.
        // The HTTP status is preserved, so API semantics (and tests) are unchanged.
        // A 500 stays raw outside production so its stack trace remains visible in dev.
        $exceptions->respond(function (Response $response, \Throwable $e, Request $request) {
            $status = $response->getStatusCode();

            if ($status === 500 && ! app()->environment('production')) {
                return $response;
            }

            // A business rule refused the action — abort(422, 'رسالة') from a
            // service guard or a controller. The MESSAGE is the whole point of
            // these: «لا يمكن أرشفة عقد عليه مراجعة جارية — أنهِ الطلب المرتبط
            // أو ألغِه أولاً» names the obstacle and the way past it, and a bare
            // error screen throws that away and reads like a crash.
            //
            // Both conditions are load-bearing:
            //
            //  · HttpExceptionInterface — abort() implements it, and
            //    ValidationException deliberately does NOT. Without this test the
            //    branch would swallow every failed form validation in the entire
            //    application: the 422 that carries the field errors would become
            //    a redirect, and no form would ever show an error under a field
            //    again. That is a far worse bug than the one being fixed.
            //
            //  · X-Inertia — anything else (tests, a direct call) keeps the plain
            //    422 status it asked for, so the API contract is unchanged.
            //
            // 303 rather than 302: it obliges the follow-up request to be a GET.
            // A guard that fires on a PUT/PATCH/DELETE would otherwise have the
            // original verb replayed against the redirect target.
            if ($status === 422
                && $e instanceof HttpExceptionInterface
                && $request->header('X-Inertia')
            ) {
                return back(303)->with('error', $e->getMessage() ?: 'تعذّر تنفيذ العملية');
            }

            if (in_array($status, [403, 404, 419, 500, 503], true)) {
                return Inertia::render('Error', ['status' => $status])
                    ->toResponse($request)
                    ->setStatusCode($status);
            }

            return $response;
        });
    })->create();
