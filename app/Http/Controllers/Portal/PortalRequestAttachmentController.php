<?php

namespace App\Http\Controllers\Portal;

use App\Domain\Advisory\Services\RequestAttachmentService;
use App\Http\Controllers\Controller;
use App\Models\LegalRequest;
use App\Models\RequestAttachment;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Files the company uploads to, and downloads from, its own request.
 */
class PortalRequestAttachmentController extends Controller
{
    public function __construct(private RequestAttachmentService $attachments) {}

    public function store(Request $request, LegalRequest $legalRequest): RedirectResponse
    {
        $this->ensureOwner($legalRequest);

        abort_if(
            $legalRequest->status->isFinal(),
            422,
            'لا يمكن إرفاق ملفات بطلب في حالة نهائية',
        );

        $request->validate([
            'file' => [
                'required', 'file',
                'max:'.RequestAttachmentService::MAX_KB,
                'mimes:'.RequestAttachmentService::MIMES,
            ],
        ]);

        $this->attachments->store(
            $legalRequest,
            $request->file('file'),
            null,
            null,
            Auth::guard('client')->user(),
            // Forced, not read from the request: a file the company uploaded must
            // stay visible to the company.
            isInternal: false,
        );

        return back()->with('success', 'تم رفع الملف وإبلاغ المكتب');
    }

    public function download(LegalRequest $legalRequest, RequestAttachment $attachment): StreamedResponse
    {
        $this->ensureOwner($legalRequest);

        // Nested binding resolves the attachment from the whole table, so the
        // parent link is re-checked rather than assumed.
        abort_unless($attachment->legal_request_id === $legalRequest->id, 404);

        // 403, not 404, and the difference is deliberate: the company owns this
        // request, so hiding the file's existence would be a lie. It simply has
        // not been shared with them. (Same split as PortalDocumentController.)
        abort_if($attachment->is_internal, 403);

        abort_unless(Storage::disk(RequestAttachmentService::DISK)->exists($attachment->file_path), 404);

        return Storage::disk(RequestAttachmentService::DISK)->download(
            $attachment->file_path,
            RequestAttachmentService::downloadName($attachment),
        );
    }

    private function ensureOwner(LegalRequest $legalRequest): void
    {
        abort_unless($legalRequest->client_id === Auth::guard('client')->id(), 404);
    }
}
