<?php

namespace App\Http\Controllers\Advisory;

use App\Domain\Advisory\Services\ClientContactService;
use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\ClientContact;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * Representatives of a client company (D-11) — the people a request can be
 * attributed to. Reference data, never a login.
 *
 * Nested under the company on purpose: every action names the parent in its
 * URL, so the ownership check below is a straight comparison rather than a
 * lookup, and a contact of company A can never be reached through company B.
 */
class ClientContactController extends Controller
{
    public function __construct(private ClientContactService $contacts) {}

    public function store(Request $request, Client $company): RedirectResponse
    {
        $this->guard($company);

        $contact = $this->contacts->create($company, $request->validate($this->rules()));

        return back()->with('success', "تم إضافة الممثل «{$contact->name}»");
    }

    public function update(Request $request, Client $company, ClientContact $contact): RedirectResponse
    {
        $this->guard($company, $contact);

        $this->contacts->update($contact, $request->validate($this->rules()));

        return back()->with('success', "تم تحديث بيانات «{$contact->name}»");
    }

    public function destroy(Request $request, Client $company, ClientContact $contact): RedirectResponse
    {
        $this->guard($company, $contact);

        $name = $contact->name;

        $this->contacts->delete($contact);

        return back()->with('success', "تم حذف الممثل «{$name}»");
    }

    /* ── Internals ─────────────────────────────────────────────────────────── */

    private function guard(Client $company, ?ClientContact $contact = null): void
    {
        abort_unless($company->type === 'company', 404);

        $this->authorize('manageAdvisory', $company);

        // 404, not 403: a contact that does not belong to this company does not
        // exist *at this address*, and saying "forbidden" would confirm it
        // exists somewhere else.
        if ($contact) {
            abort_unless($contact->client_id === $company->id, 404);
        }
    }

    /** @return array<string, mixed> */
    private function rules(): array
    {
        return [
            'name'       => ['required', 'string', 'max:150'],
            'position'   => ['nullable', 'string', 'max:150'],
            'phone'      => ['nullable', 'string', 'regex:/^\+?\d{9,15}$/'],
            // No `unique` rule and no `exists`: a representative's email is
            // descriptive, carries no login meaning, and two people at the same
            // company legitimately share a departmental inbox.
            'email'      => ['nullable', 'email', 'max:150'],
            'is_primary' => ['boolean'],
        ];
    }
}
