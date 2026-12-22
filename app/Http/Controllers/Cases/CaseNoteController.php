<?php

namespace App\Http\Controllers\Cases;

use App\Http\Controllers\Controller;
use App\Models\CaseNote;
use App\Models\LegalCase;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class CaseNoteController extends Controller
{
    public function store(Request $request, LegalCase $case): RedirectResponse
    {
        $this->authorize('addNote', $case);

        $request->validate([
            'content' => ['required', 'string', 'max:5000'],
        ]);

        $case->notes()->create([
            'user_id' => $request->user()->id,
            'content' => $request->input('content'),
        ]);

        return back()->with('success', 'تمت إضافة الملاحظة');
    }

    public function destroy(LegalCase $case, CaseNote $note): RedirectResponse
    {
        abort_unless($note->case_id === $case->id, 404);

        // The author only (SEC-19): holding `cases.addNote` is not a licence to
        // erase what a colleague wrote on the file.
        $this->authorize('deleteNote', [$case, $note]);

        $note->delete();

        return back()->with('success', 'تم حذف الملاحظة');
    }
}
