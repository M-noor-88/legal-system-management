<?php

namespace App\Http\Controllers;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class NotificationPreferenceController extends Controller
{
    public function show(Request $request): Response
    {
        $user = $request->user();

        $preferences = $user->notificationPreferences
            ?? $user->notificationPreferences()->create([
                'email_enabled'    => true,
                'whatsapp_enabled' => false,
                'sms_enabled'      => false,
            ]);

        return Inertia::render('Settings/Notifications', [
            'preferences' => $preferences,
            // SMS and WhatsApp deliver nowhere without a number (D-29): the page
            // disables their switches and points to «حسابي».
            'hasPhone'    => filled($user->phone),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $request->validate([
            'email_enabled'    => ['boolean'],
            'whatsapp_enabled' => ['boolean'],
            'sms_enabled'      => ['boolean'],
        ]);

        $request->user()->notificationPreferences()->updateOrCreate(
            ['user_id' => $request->user()->id],
            [
                'email_enabled'    => $request->boolean('email_enabled'),
                'whatsapp_enabled' => $request->boolean('whatsapp_enabled'),
                'sms_enabled'      => $request->boolean('sms_enabled'),
            ]
        );

        return back()->with('success', 'تم حفظ إعدادات الإشعارات');
    }
}
