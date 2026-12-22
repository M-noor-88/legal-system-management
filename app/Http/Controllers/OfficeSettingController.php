<?php

namespace App\Http\Controllers;

use App\Models\OfficeSetting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class OfficeSettingController extends Controller
{
    private function getSettings(): OfficeSetting
    {
        return OfficeSetting::currentOrCreate();
    }

    public function index(): Response
    {
        $this->authorize('view', OfficeSetting::class);

        return Inertia::render('Settings/Index', [
            'settings' => $this->getSettings(),
            'canEdit'  => Gate::allows('update', OfficeSetting::class),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $this->authorize('update', OfficeSetting::class);

        $data = $request->validate([
            'office_name' => ['required', 'string', 'max:200'],
            'tax_number'  => ['required', 'regex:/^\d{15}$/'],
            'address'     => ['nullable', 'string', 'max:500'],
            'phone'       => ['nullable', 'string', 'regex:/^\+?\d{9,15}$/'],
            'email'       => ['nullable', 'email', 'max:150'],
            'bank_name'   => ['nullable', 'string', 'max:100'],
            'bank_iban'   => ['nullable', 'regex:/^SA\d{22}$/'],
            'logo'        => ['nullable', 'image', 'mimes:png,jpg,jpeg,svg', 'max:2048'],
        ]);

        $settings = $this->getSettings();

        if ($request->hasFile('logo')) {
            if ($settings->logo_path) {
                Storage::disk('public')->delete($settings->logo_path);
            }
            $data['logo_path'] = $request->file('logo')->store('office', 'public');
        }

        unset($data['logo']);

        $settings->update($data);

        return back()->with('success', 'تم حفظ إعدادات المكتب بنجاح');
    }
}
