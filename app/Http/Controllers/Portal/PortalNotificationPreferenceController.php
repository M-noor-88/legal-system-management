<?php

namespace App\Http\Controllers\Portal;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Client self-service notification channel preferences. The client chooses how
 * they are contacted (email / WhatsApp / SMS); the in-portal bell is always on.
 * Scoped to the authenticated client guard.
 */
class PortalNotificationPreferenceController extends Controller
{
    public function edit(): Response
    {
        $client = Auth::guard('client')->user();

        return Inertia::render('Portal/Settings/Notifications', [
            'preferences' => [
                'email_enabled'    => $client->email_enabled,
                'whatsapp_enabled' => $client->whatsapp_enabled,
                'sms_enabled'      => $client->sms_enabled,
            ],
            'contact' => [
                'email' => $client->email,
                'phone' => $client->phone,
            ],
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $request->validate([
            'email_enabled'    => ['boolean'],
            'whatsapp_enabled' => ['boolean'],
            'sms_enabled'      => ['boolean'],
        ]);

        Auth::guard('client')->user()->update([
            'email_enabled'    => $request->boolean('email_enabled'),
            'whatsapp_enabled' => $request->boolean('whatsapp_enabled'),
            'sms_enabled'      => $request->boolean('sms_enabled'),
        ]);

        return back()->with('success', 'تم حفظ تفضيلات الإشعارات');
    }
}
