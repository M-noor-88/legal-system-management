<?php

namespace App\Http\Controllers\Portal;

use App\Http\Controllers\Controller;
use App\Models\Hearing;
use App\Support\Portal\PortalShapes;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class PortalHearingController extends Controller
{
    /**
     * The client's hearing schedule. Cancelled sittings are listed too (marked
     * «ملغاة») so the client knows a date will not happen; a sitting's notes,
     * reminder settings and the lawyer's id are never read (PortalShapes).
     */
    public function index(): Response
    {
        $client = Auth::guard('client')->user();
        $shapes = new PortalShapes;

        $hearings = Hearing::query()
            ->select(PortalShapes::HEARING_COLUMNS)
            ->whereIn('case_id', $client->cases()->select('id'))
            ->with(['legalCase:id,case_number,subject', 'court:id,name', 'minutes:id,hearing_id,result'])
            ->orderByDesc('scheduled_at')
            ->get()
            ->map(fn (Hearing $h) => $shapes->hearingRow($h))
            ->all();

        return Inertia::render('Portal/Hearings/Index', [
            'hearings' => $hearings,
        ]);
    }
}
