<?php

namespace App\Http\Controllers;

use App\Support\Database\Search;
use App\Support\Http\ListFilters;
use App\Models\Document;
use App\Models\LegalCase;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class DocumentController extends Controller
{
    /**
     * Office-wide documents library. Lawyers see only documents attached to
     * their own cases; everyone else (manager, secretary, admin) sees all.
     */
    public function index(Request $request): Response
    {
        $this->authorize('viewAny', Document::class);

        $user = $request->user();

        // The 'own' document scope confines the library to the user's own cases.
        $scoped = fn ($query) => $query->visibleTo($user);

        // Malformed input is ignored, never handed to PostgreSQL (DATA-09): a
        // non-UUID case_id or an array `search[]` used to be a 500.
        $search = ListFilters::text($request->query('search')) ?? '';
        $caseId = ListFilters::uuid($request->query('case_id'));
        $inCase = $caseId !== null;
        $like   = Search::contains($search);

        // Document-level filters shared by the drill-in list and the folder aggregates.
        $applyDocFilters = fn ($q) => $q
            ->when(ListFilters::text($request->query('type'), 10), fn ($qq, $t) => $qq->where('file_type', $t))
            ->when($request->shared === 'shared', fn ($qq) => $qq->where('is_shared_with_client', true))
            ->when($request->shared === 'client', fn ($qq) => $qq->where('is_client_upload', true));

        // ── Drill-in: the selected case's documents (name search applies here) ──
        $documents = $applyDocFilters($scoped(Document::query()))
            // `lawyer_id` because can('delete') reads the case's responsible lawyer.
            ->with(['case:id,case_number,subject,lawyer_id', 'uploader:id,name'])
            ->when($caseId, fn ($q, $id) => $q->where('case_id', $id))
            ->when($inCase && $search !== '', fn ($q) => $q->where('name', 'ilike', $like))
            ->latest()
            ->paginate(15)
            ->withQueryString()
            ->through(fn (Document $doc) => [
                'id'                    => $doc->id,
                'name'                  => $doc->name,
                'file_type'             => $doc->file_type,
                'file_size'             => $doc->file_size,
                'is_client_upload'      => $doc->is_client_upload,
                'is_shared_with_client' => $doc->is_shared_with_client,
                'created_at'            => $doc->created_at,
                'uploader'              => $doc->uploader ? ['id' => $doc->uploader->id, 'name' => $doc->uploader->name] : null,
                'case'                  => $doc->case ? ['id' => $doc->case->id, 'case_number' => $doc->case->case_number, 'subject' => $doc->case->subject] : null,
                'can_delete'            => $user->can('delete', $doc),
            ]);

        // ── Case folders: one aggregate row per case in the filtered document set ──
        $agg = $applyDocFilters($scoped(Document::query()))
            ->whereNotNull('case_id')
            ->groupBy('case_id')
            ->selectRaw(
                'case_id, count(*) as file_count, coalesce(sum(file_size), 0) as total_size, '
                .'max(created_at) as last_upload, count(*) filter (where is_shared_with_client) as shared_count'
            )
            ->get()
            ->keyBy('case_id');

        // At folder level the search matches the CASE (number / subject / client),
        // so users can locate a folder; inside a case the search matched file names.
        $folders = LegalCase::query()
            ->visibleTo($user)
            ->whereIn('id', $agg->keys())
            ->when(! $inCase && $search !== '', fn ($q) => $q->where(fn ($w) => $w
                ->where('case_number', 'ilike', $like)
                ->orWhere('subject', 'ilike', $like)
                ->orWhereHas('client', fn ($c) => Search::any($c, ['name', 'company_name'], $search))))
            ->with('client:id,name')
            ->get(['id', 'case_number', 'subject', 'client_id'])
            ->map(fn (LegalCase $c) => [
                'id'           => $c->id,
                'case_number'  => $c->case_number,
                'subject'      => $c->subject,
                'client_name'  => $c->client?->name,
                'file_count'   => (int) $agg[$c->id]->file_count,
                'total_size'   => (int) $agg[$c->id]->total_size,
                'shared_count' => (int) $agg[$c->id]->shared_count,
                'last_upload'  => Carbon::parse($agg[$c->id]->last_upload)->toIso8601String(),
            ])
            ->sortByDesc('last_upload')
            ->values();

        // The case being browsed — powers the drill-in header (null at folder level).
        $activeCase = null;
        if ($inCase && ($c = LegalCase::query()->visibleTo($user)->with('client:id,name')->find($caseId))) {
            $activeCase = [
                'id'          => $c->id,
                'case_number' => $c->case_number,
                'subject'     => $c->subject,
                'client_name' => $c->client?->name,
            ];
        }

        $stats = [
            'total'          => $scoped(Document::query())->count(),
            'total_size'     => (int) $scoped(Document::query())->sum('file_size'),
            'shared'         => $scoped(Document::query())->where('is_shared_with_client', true)->count(),
            'client_uploads' => $scoped(Document::query())->where('is_client_upload', true)->count(),
        ];

        $types = $scoped(Document::query())
            ->whereNotNull('file_type')
            ->distinct()
            ->orderBy('file_type')
            ->pluck('file_type');

        return Inertia::render('Documents/Index', [
            'documents'  => $documents,
            'folders'    => $folders,
            'activeCase' => $activeCase,
            'stats'      => $stats,
            'types'      => $types,
            'filters'    => $request->only('search', 'case_id', 'type', 'shared'),
            'can'        => [
                'toggleShare' => $user->can('toggleShare', Document::class),
            ],
        ]);
    }

    /**
     * Upload a document to a case. ALLOWED on a closed case, deliberately: the
     * final judgment usually arrives after the file is closed, and it belongs
     * in the file. Deleting from a closed case is refused (destroy()).
     */
    public function store(Request $request, LegalCase $case): RedirectResponse
    {
        $this->authorize('view', $case);
        $this->authorize('create', Document::class);

        $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'file' => ['required', 'file', 'max:20480', 'mimes:pdf,docx,xlsx,jpg,jpeg,png'],
        ]);

        $file = $request->file('file');
        $type = strtolower((string) $file->getClientOriginalExtension());
        $name = self::cleanName($request->string('name')->toString(), $type);

        if ($name === '') {
            throw \Illuminate\Validation\ValidationException::withMessages([
                'name' => 'اسم المستند لا يحتوي على أحرف صالحة.',
            ]);
        }

        $path = $file->store("documents/{$case->id}", 'secure');

        $case->documents()->create([
            'uploaded_by'           => $request->user()->id,
            'name'                  => $name,
            'file_path'             => $path,
            'file_type'             => $type,
            'file_size'             => $file->getSize(),
            'is_client_upload'      => false,
            'is_shared_with_client' => false,
        ]);

        return back()->with('success', 'تم رفع المستند بنجاح');
    }

    /**
     * The name a document is stored — and later downloaded — under. A `/` or
     * `\` in it made Symfony's Content-Disposition throw (a 500 on download),
     * and control characters break the header outright. Also strips a trailing
     * copy of the extension, since download() appends `.{file_type}` itself
     * (no «عقد.pdf.pdf»). Capped at 150 characters.
     */
    public static function cleanName(string $name, string $type = ''): string
    {
        $name = preg_replace('/[\x00-\x1F\x7F\/\\\\]+/u', ' ', $name) ?? '';
        $name = trim(preg_replace('/\s+/u', ' ', $name) ?? '');

        if ($type !== '' && str_ends_with(mb_strtolower($name), '.'.$type)) {
            $name = rtrim(mb_substr($name, 0, mb_strlen($name) - mb_strlen($type) - 1));
        }

        $name = trim($name, " .\t");

        return mb_substr($name, 0, 150);
    }

    /** Download: `documents.view` AND the document's case visible to the user. */
    public function download(Document $document): StreamedResponse
    {
        // A document with no case has no file the office can place — 404, not a 500.
        abort_if($document->case_id === null || $document->case === null, 404);

        $this->authorize('view', $document);

        abort_unless(Storage::disk('secure')->exists($document->file_path), 404);

        $filename = self::cleanName((string) $document->name) ?: 'document';
        $filename .= $document->file_type ? '.'.$document->file_type : '';

        return Storage::disk('secure')->download($document->file_path, $filename);
    }

    /**
     * Share / un-share with the client. ALLOWED on a closed case: the office
     * must still be able to publish the final judgment to the client after
     * closing. Audited (Concerns\Audited on Document): who shared, and when.
     */
    public function toggleShare(Document $document): RedirectResponse
    {
        abort_if($document->case_id === null, 404);

        $this->authorize('toggleShare', $document);

        $document->update(['is_shared_with_client' => ! $document->is_shared_with_client]);

        return back();
    }

    /** Delete — refused on a closed case: what the file holds at closing stays. */
    public function destroy(Document $document): RedirectResponse
    {
        abort_if($document->case_id === null, 404);

        $this->authorize('delete', $document);

        $document->case?->assertOpen('القضية مغلقة؛ لا يمكن حذف مستنداتها.');

        $document->delete();
        Storage::disk('secure')->delete($document->file_path);

        return back()->with('success', 'تم حذف المستند');
    }
}
