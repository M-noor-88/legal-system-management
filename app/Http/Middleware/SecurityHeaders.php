<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Baseline browser-hardening headers on every web response.
 *
 * Deliberately NO script/style Content-Security-Policy: Vite's dev server and
 * Inertia's inline page bootstrap would need nonces threaded through every
 * view first. The one CSP directive set is `frame-ancestors 'self'` — the
 * modern twin of X-Frame-Options, which blocks click-jacking and touches
 * nothing the page itself loads.
 *
 * HSTS is sent only on a secure request: sent over plain HTTP it is ignored by
 * browsers anyway, and on a local http:// install it would be noise.
 */
class SecurityHeaders
{
    public function handle(Request $request, Closure $next): Response
    {
        /** @var Response $response */
        $response = $next($request);

        $headers = $response->headers;

        $headers->set('X-Frame-Options', 'SAMEORIGIN');
        $headers->set('X-Content-Type-Options', 'nosniff');
        $headers->set('Referrer-Policy', 'strict-origin-when-cross-origin');
        $headers->set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');

        if (! $headers->has('Content-Security-Policy')) {
            $headers->set('Content-Security-Policy', "frame-ancestors 'self'");
        }

        if ($request->isSecure()) {
            $headers->set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
        }

        return $response;
    }
}
