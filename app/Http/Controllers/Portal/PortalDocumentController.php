<?php

namespace App\Http\Controllers\Portal;

use App\Http\Controllers\Controller;
use App\Http\Controllers\DocumentController;
use App\Models\Document;
use App\Models\LegalCase;
use App\Support\Portal\PortalShapes;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class PortalDocumentController extends Controller
{
    public function index(): Response
    {
        $client = Auth::guard('client')->user();
        $shapes = new PortalShapes;

        $documents = Document::query()
            ->select(PortalShapes::DOCUMENT_COLUMNS)
            ->whereIn('case_id', $client->cases()->select('id'))
            ->where(fn ($q) => $q
                ->where('is_shared_with_client', true)
                ->orWhere('is_client_upload', true))
            ->with('case:id,case_number,subject')
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (Document $d) => $shapes->documentRow($d))
            ->all();

        return Inertia::render('Portal/Documents/Index', [
            'documents' => $documents,
            // The upload picker offers open cases only — a closed case refuses
            // new documents (store()), so offering it would only lead to an error.
            'cases'     => $client->cases()
                ->select('id', 'case_number', 'subject', 'status')
                ->orderByDesc('created_at')
                ->get()
                ->filter(fn (LegalCase $c) => $c->isOpen())
                ->map(fn (LegalCase $c) => ['id' => $c->id, 'case_number' => $c->case_number, 'subject' => $c->subject])
                ->values()
                ->all(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $client = Auth::guard('client')->user();

        $data = $request->validate([
            'case_id' => ['required', 'uuid'],
            'name'    => ['required', 'string', 'max:255'],
            'file'    => ['required', 'file', 'max:20480', 'mimes:pdf,docx,xlsx,jpg,jpeg,png'],
        ]);

        // The target case must belong to the authenticated client…
        $case = $client->cases()->findOrFail($data['case_id']);

        // …and still be open: a closed file accepts nothing new, from the
        // office or from the client. Checked before the file touches the disk.
        $case->assertOpen('القضية مغلقة؛ تواصل مع المكتب لإرسال مستندات جديدة.');

        $file = $request->file('file');
        $type = mb_strtolower($file->getClientOriginalExtension());

        // No `/`, `\` or control characters (they break the download header),
        // and no doubled extension — download() appends `.{file_type}` itself.
        $name = DocumentController::cleanName($request->string('name')->trim()->toString(), $type) ?: 'مستند';

        $path = $file->store("documents/{$case->id}", 'secure');
        abort_if($path === false, 500, 'تعذّر حفظ الملف، حاول مرة أخرى.');

        try {
            $case->documents()->create([
                'uploaded_by'           => null,
                'name'                  => $name,
                'file_path'             => $path,
                'file_type'             => $type,
                'file_size'             => $file->getSize(),
                'is_client_upload'      => true,
                'is_shared_with_client' => true,
            ]);
        } catch (Throwable $e) {
            Storage::disk('secure')->delete($path);

            throw $e;
        }

        return back()->with('success', 'تم رفع المستند بنجاح');
    }

    public function download(Document $document): StreamedResponse
    {
        $clientId = Auth::guard('client')->id();

        // Must belong to one of the client's own cases…
        abort_unless($document->case && $document->case->client_id === $clientId, 404);
        // …and be shared by the office or uploaded by the client.
        abort_unless($document->is_shared_with_client || $document->is_client_upload, 403);
        abort_unless(Storage::disk('secure')->exists($document->file_path), 404);

        $filename = $document->name . ($document->file_type ? '.' . $document->file_type : '');

        return Storage::disk('secure')->download($document->file_path, $filename);
    }
}
