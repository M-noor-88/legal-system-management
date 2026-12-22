<?php

namespace App\Http\Controllers\Portal;

use App\Domain\Auth\Services\PortalAccountService;
use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

/**
 * «حسابي» in the portal (PLT-01). The client's name and e-mail are part of
 * the office's file on them — what an invoice is issued to — so they are
 * shown, and only the password is changed here.
 *
 * The client is read from the `client` guard by name, as every portal
 * controller does; ClientPortalGuard has already checked it.
 */
class PortalAccountController extends Controller
{
    public function show(Request $request): Response
    {
        $client = $request->user('client');

        return Inertia::render('Portal/Account/Show', [
            // An allow-list, never the model: notes and flags stay office-side.
            'account' => [
                'name'         => $client->name,
                'company_name' => $client->company_name,
                'email'        => $client->email,
                'phone'        => $client->phone,
            ],
            'mustChangePassword' => (bool) $client->must_change_password,
        ]);
    }

    public function updatePassword(Request $request, PortalAccountService $accounts): RedirectResponse
    {
        $data = $request->validate([
            'current_password' => ['required', 'string', 'current_password:client'],
            'password'         => ['required', 'string', Password::defaults(), 'confirmed', 'different:current_password'],
        ]);

        $request->session()->regenerate();

        $accounts->changeOwnPassword($request->user('client'), $data['password'], $request->session()->getId());

        return redirect()->route('portal.account.show')
            ->with('success', 'تم تغيير كلمة المرور. أُنهيت جلساتك على الأجهزة الأخرى.');
    }
}
