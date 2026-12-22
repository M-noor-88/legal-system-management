<?php

namespace App\Http\Controllers\Portal;

use App\Http\Controllers\Controller;
use App\Models\Document;
use App\Models\Hearing;
use App\Models\LegalCase;
use App\Support\Portal\PortalShapes;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The client's own cases — read only.
 *
 * Every row is read with an explicit column list and shipped hand-shaped
 * (PortalShapes): the case's description, closing note, internal Najiz link,
 * a hearing's notes and reminder settings never leave the database on this
 * route. Internal case_notes, parties and the staff team are not loaded at all.
 */
class PortalCaseController extends Controller
{
    public function index(): Response
    {
        $client = Auth::guard('client')->user();
        $shapes = new PortalShapes;

        $cases = $client->cases()
            ->select(PortalShapes::CASE_COLUMNS)
            ->with(['lawyer:id,name', 'court:id,name'])
            ->withCount([
                'hearings',
                'documents as shared_documents_count' => fn ($q) => $q->where('is_shared_with_client', true),
            ])
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (LegalCase $case) => [
                ...$shapes->caseRow($case),
                'hearings_count'         => (int) $case->hearings_count,
                'shared_documents_count' => (int) $case->shared_documents_count,
            ])
            ->all();

        return Inertia::render('Portal/Cases/Index', [
            'cases' => $cases,
        ]);
    }

    public function show(LegalCase $case): Response
    {
        // Route binding validates the UUID (a malformed id is a 404, not a
        // 500); the row itself is never shipped — only caseRow() is.
        abort_unless($case->client_id === Auth::guard('client')->id(), 404);

        $model  = $case;
        $shapes = new PortalShapes;

        $model->load([
            'lawyer:id,name',
            'court:id,name',
            'hearings' => fn ($q) => $q->select(PortalShapes::HEARING_COLUMNS)
                ->with(['court:id,name', 'minutes:id,hearing_id,result'])
                ->orderByDesc('scheduled_at'),
            'documents' => fn ($q) => $q->select(PortalShapes::DOCUMENT_COLUMNS)
                ->where('is_shared_with_client', true)
                ->orderByDesc('created_at'),
        ]);

        return Inertia::render('Portal/Cases/Show', [
            'case' => [
                ...$shapes->caseRow($model),
                'hearings'  => $model->hearings->map(fn (Hearing $h) => $shapes->hearingRow($h))->all(),
                'documents' => $model->documents->map(fn (Document $d) => $shapes->documentRow($d))->all(),
            ],
        ]);
    }
}
