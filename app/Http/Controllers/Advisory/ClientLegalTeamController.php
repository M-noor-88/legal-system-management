<?php

namespace App\Http\Controllers\Advisory;

use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\ClientLegalTeam;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * The firm's standing legal team for a company.
 *
 * This is not decoration: membership here IS the 'own' data scope for
 * `advisory.companies.view` (see Client::scopeVisibleToAdvisory). Adding an
 * adviser to a team grants them the company file; removing them revokes it.
 * Treat every write as a permission change, which is why it needs
 * `advisory.companies.manage` and never the weaker request permissions.
 */
class ClientLegalTeamController extends Controller
{
    public function store(Request $request, Client $company): RedirectResponse
    {
        $this->guard($company);

        $data = $request->validate($this->rules());

        // updateOrCreate, not create: `unique(client_id, user_id)` would throw a
        // raw 23505 on a double submit, and re-adding an existing member with a
        // new role is a rename, not an error.
        $company->legalTeam()->updateOrCreate(
            ['client_id' => $company->id, 'user_id' => $data['user_id']],
            ['role_in_team' => $data['role_in_team'] ?? null],
        );

        $name = User::whereKey($data['user_id'])->value('name');

        $this->forgetScopeMemo($request, $data['user_id']);

        return back()->with('success', "تمت إضافة «{$name}» إلى الفريق القانوني");
    }

    public function update(Request $request, Client $company, ClientLegalTeam $member): RedirectResponse
    {
        $this->guard($company, $member);

        $member->update($request->validate([
            'role_in_team' => ['nullable', 'string', 'max:100'],
        ]));

        return back()->with('success', 'تم تحديث دور العضو');
    }

    public function destroy(Request $request, Client $company, ClientLegalTeam $member): RedirectResponse
    {
        $this->guard($company, $member);

        $userId = $member->user_id;
        $name   = $member->user?->name ?? 'العضو';

        $member->delete();

        $this->forgetScopeMemo($request, $userId);

        return back()->with('success', "تمت إزالة «{$name}» من الفريق القانوني");
    }

    /* ── Internals ─────────────────────────────────────────────────────────── */

    private function guard(Client $company, ?ClientLegalTeam $member = null): void
    {
        abort_unless($company->type === 'company', 404);

        $this->authorize('manageAdvisory', $company);

        if ($member) {
            abort_unless($member->client_id === $company->id, 404);
        }
    }

    /**
     * `legalTeamClientIds()` is a per-request memo. It only goes stale when the
     * acting user edits their OWN membership — which happens: a manager adds
     * themselves to a company and the redirect must already reflect it.
     */
    private function forgetScopeMemo(Request $request, string $affectedUserId): void
    {
        if ($request->user()?->id === $affectedUserId) {
            $request->user()->forgetLegalTeamMemo();
        }
    }

    /** @return array<string, mixed> */
    private function rules(): array
    {
        return [
            'user_id'      => ['required', 'uuid', Rule::exists('users', 'id')->where('is_active', true)],
            'role_in_team' => ['nullable', 'string', 'max:100'],
        ];
    }
}
