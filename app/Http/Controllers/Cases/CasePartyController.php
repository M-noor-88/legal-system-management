<?php

namespace App\Http\Controllers\Cases;

use App\Http\Controllers\Controller;
use App\Models\CaseParty;
use App\Models\LegalCase;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CasePartyController extends Controller
{
    /** A closed case's parties are part of its record and no longer change. */
    private const CLOSED = 'القضية مغلقة؛ لا يمكن تعديل أطرافها.';

    public function store(Request $request, LegalCase $case): RedirectResponse
    {
        $this->authorize('addParty', $case);

        $case->assertOpen(self::CLOSED);

        $case->parties()->create($request->validate($this->rules()));

        return back()->with('success', 'تم إضافة الطرف بنجاح');
    }

    /** Correct a party — the same rules as adding one (LIT-14). */
    public function update(Request $request, LegalCase $case, CaseParty $party): RedirectResponse
    {
        $this->authorize('addParty', $case);

        abort_unless($party->case_id === $case->id, 404);

        $case->assertOpen(self::CLOSED);

        $party->update($request->validate($this->rules()));

        return back()->with('success', 'تم تحديث بيانات الطرف');
    }

    public function destroy(LegalCase $case, CaseParty $party): RedirectResponse
    {
        $this->authorize('addParty', $case);

        abort_unless($party->case_id === $case->id, 404);

        $case->assertOpen(self::CLOSED);

        $party->delete();

        return back()->with('success', 'تم حذف الطرف');
    }

    /** @return array<string, mixed> */
    private function rules(): array
    {
        return [
            'name'        => ['required', 'string', 'max:150'],
            'role'        => ['required', Rule::exists('lookups', 'key')->where('group', 'party_role')],
            'type'        => ['required', Rule::exists('lookups', 'key')->where('group', 'party_type')],
            'phone'       => ['nullable', 'string', 'digits:10'],
            'lawyer_name' => ['nullable', 'string', 'max:150'],
            'notes'       => ['nullable', 'string', 'max:1000'],
        ];
    }
}
