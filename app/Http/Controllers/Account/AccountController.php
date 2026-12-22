<?php

namespace App\Http\Controllers\Account;

use App\Domain\Auth\Services\UserAccountService;
use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

/**
 * «حسابي» — a staff member's own account (PLT-01, D-29).
 *
 * The name and the mobile number are theirs to keep current. The e-mail, the
 * role and the activation are the office's (UserController, under
 * UserPolicy), so they are shown here and never read from this form. The
 * password is changed here only, against the current one — the users form
 * refuses a password on one's own account for that reason.
 */
class AccountController extends Controller
{
    public function show(Request $request): Response
    {
        $user = $request->user();

        return Inertia::render('Account/Show', [
            'account' => [
                'name'          => $user->name,
                'email'         => $user->email,
                'phone'         => $user->phone,
                'role_label'    => $user->roleLabel(),
                'last_login_at' => $user->last_login_at?->toISOString(),
            ],
            'mustChangePassword' => (bool) $user->must_change_password,
        ]);
    }

    public function update(Request $request, UserAccountService $accounts): RedirectResponse
    {
        $data = $request->validate([
            'name'  => ['required', 'string', 'max:150'],
            // The client form's rule and message (lang: custom.phone.regex).
            'phone' => ['nullable', 'string', 'max:20', 'regex:/^\+?\d{9,15}$/'],
        ]);

        $user = $request->user();

        $accounts->update($user, ['name' => $data['name'], 'phone' => $data['phone'] ?? null], $user);

        return back()->with('success', 'تم حفظ بياناتك');
    }

    public function updatePassword(Request $request, UserAccountService $accounts): RedirectResponse
    {
        $data = $request->validate([
            'current_password' => ['required', 'string', 'current_password:web'],
            'password'         => ['required', 'string', Password::defaults(), 'confirmed', 'different:current_password'],
        ]);

        // A new session id for the device that made the change, then every
        // OTHER session ends — the old id included.
        $request->session()->regenerate();

        $accounts->changeOwnPassword($request->user(), $data['password'], $request->session()->getId());

        return redirect()->route('account.show')
            ->with('success', 'تم تغيير كلمة المرور. أُنهيت جلساتك على الأجهزة الأخرى.');
    }
}
