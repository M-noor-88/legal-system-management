<?php

namespace App\Http\Controllers\Auth;

use App\Domain\Auth\Services\PortalAccountService;
use App\Domain\Auth\Services\UserAccountService;
use App\Enums\ClientStatus;
use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\User;
use App\Support\Auth\EmailAddress;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Contracts\Auth\PasswordBroker;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * «نسيت كلمة المرور» for both areas (PLT-01). One controller, two routes
 * sets: the area is read from the route name, and each area talks to its own
 * broker — whose own token table keeps a staff member and a client with the
 * same address from overwriting each other's link.
 *
 * Three rules hold in both:
 *  · the answer to "send me a link" is the same whether the address exists,
 *    is switched off, or was just asked for — the form tells nobody who has
 *    an account;
 *  · only an account that could sign in gets a link, and only such an
 *    account can use one already issued (the same conditions go to the
 *    broker at both steps);
 *  · the new password goes through the account's service, which ends every
 *    session and lowers the forced-change flag.
 */
class PasswordResetController extends Controller
{
    private const SENT = 'إن كان هذا البريد مسجّلاً لدينا، فستصلك خلال دقائق رسالة فيها رابط لتعيين كلمة مرور جديدة.';

    private const INVALID = 'رابط تعيين كلمة المرور غير صالح أو انتهت صلاحيته. اطلب رابطاً جديداً.';

    public function __construct(
        private readonly UserAccountService $users,
        private readonly PortalAccountService $clients,
    ) {}

    public function request(Request $request): Response
    {
        return Inertia::render($this->portal($request) ? 'Portal/Auth/ForgotPassword' : 'Auth/ForgotPassword');
    }

    public function email(Request $request): RedirectResponse
    {
        EmailAddress::normaliseRequest($request);
        $request->validate(['email' => ['required', 'string', 'email', 'max:150']]);

        // Whatever the broker answers — sent, no such account, throttled —
        // the visitor hears the same sentence.
        $this->broker($request)->sendResetLink($this->credentials($request));

        return back()->with('success', self::SENT);
    }

    public function edit(Request $request, string $token): Response
    {
        return Inertia::render($this->portal($request) ? 'Portal/Auth/ResetPassword' : 'Auth/ResetPassword', [
            'token' => $token,
            'email' => (string) EmailAddress::normalise((string) $request->query('email', '')),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        EmailAddress::normaliseRequest($request);
        $request->validate([
            'token'    => ['required', 'string'],
            'email'    => ['required', 'string', 'email', 'max:150'],
            'password' => ['required', 'string', PasswordRule::defaults(), 'confirmed'],
        ]);

        $status = $this->broker($request)->reset(
            [...$this->credentials($request), ...$request->only('token', 'password', 'password_confirmation')],
            function (User|Client $account, string $password) {
                $account instanceof Client
                    ? $this->clients->resetPassword($account, $password)
                    : $this->users->resetPassword($account, $password);

                event(new PasswordReset($account));
            },
        );

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages(['email' => self::INVALID]);
        }

        return redirect()->route($this->portal($request) ? 'portal.login' : 'login')
            ->with('success', 'تم تعيين كلمة المرور الجديدة. ادخل بها الآن.');
    }

    private function portal(Request $request): bool
    {
        return $request->routeIs('portal.*');
    }

    private function broker(Request $request): PasswordBroker
    {
        return Password::broker($this->portal($request) ? 'clients' : 'users');
    }

    /**
     * The address plus what an account needs to be able to sign in — the
     * same tests the sign-in forms and the area's guard apply. The broker
     * passes closures through to the provider's query.
     *
     * @return array<string, mixed>
     */
    private function credentials(Request $request): array
    {
        $email = $request->input('email');

        if (! $this->portal($request)) {
            return ['email' => $email, 'is_active' => true];
        }

        return [
            'email'         => $email,
            'portal_active' => true,
            // An array becomes whereIn in the provider's query.
            'status'        => array_values(array_map(
                fn (ClientStatus $s) => $s->value,
                array_filter(ClientStatus::cases(), fn (ClientStatus $s) => $s->allowsPortalLogin()),
            )),
        ];
    }
}
