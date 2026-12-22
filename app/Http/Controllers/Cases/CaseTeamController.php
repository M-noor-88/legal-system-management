<?php

namespace App\Http\Controllers\Cases;

use App\Http\Controllers\Controller;
use App\Models\CaseTeam;
use App\Models\LegalCase;
use App\Models\User;
use App\Notifications\Cases\CaseTeamMemberAddedNotification;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * «الفريق القانوني بالقضية». A team member gains real access to the file
 * (scope 'own' on cases.view / addNote and on the case's hearings, tasks and
 * documents reads `case_team`), so adding one is a grant of access:
 *
 *  - only an ACTIVE account holding `cases.view` may be added — anyone else
 *    could not open the file the team gives him;
 *  - the responsible lawyer is not added to his own team (he already holds it);
 *  - a closed case's team no longer changes;
 *  - additions and removals are audited (Concerns\Audited on CaseTeam).
 */
class CaseTeamController extends Controller
{
    public function store(Request $request, LegalCase $case): RedirectResponse
    {
        $this->authorize('manageTeam', $case);

        $case->assertOpen('القضية مغلقة؛ لا يمكن تعديل فريقها.');

        $data = $request->validate([
            'user_id'      => ['required', 'uuid', Rule::exists('users', 'id')],
            'role_in_case' => ['nullable', 'string', 'max:100'],
        ]);

        $eligible = User::query()->withPermission('cases.view', includeSuper: true)
            ->whereKey($data['user_id'])
            ->exists();

        if (! $eligible) {
            throw ValidationException::withMessages([
                'user_id' => 'لا يمكن إضافة هذا المستخدم للفريق: الحساب غير نشط أو لا يملك صلاحية عرض القضايا.',
            ]);
        }

        if ($data['user_id'] === $case->lawyer_id) {
            throw ValidationException::withMessages([
                'user_id' => 'هذا المستخدم هو المحامي المسؤول عن القضية، ولا يُضاف إلى فريقها.',
            ]);
        }

        $member = $case->team()->updateOrCreate(
            ['case_id' => $case->id, 'user_id' => $data['user_id']],
            ['role_in_case' => $data['role_in_case'] ?? null, 'assigned_at' => now()]
        );

        // Joining the team is a grant of access — tell the person, once (a
        // role edit on an existing member is not news). Never the actor himself.
        if ($member->wasRecentlyCreated && $data['user_id'] !== $request->user()->id) {
            User::find($data['user_id'])?->notify(
                new CaseTeamMemberAddedNotification($case, $data['role_in_case'] ?? null)
            );
        }

        return back()->with('success', 'تم إضافة العضو للفريق');
    }

    public function destroy(LegalCase $case, CaseTeam $member): RedirectResponse
    {
        $this->authorize('manageTeam', $case);

        abort_unless($member->case_id === $case->id, 404);

        $case->assertOpen('القضية مغلقة؛ لا يمكن تعديل فريقها.');

        $member->delete();

        return back()->with('success', 'تم إزالة العضو من الفريق');
    }
}
