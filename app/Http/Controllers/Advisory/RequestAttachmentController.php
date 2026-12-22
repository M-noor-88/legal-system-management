<?php

namespace App\Http\Controllers\Advisory;

use App\Domain\Advisory\Services\RequestAttachmentService;
use App\Http\Controllers\Controller;
use App\Models\LegalRequest;
use App\Models\RequestAttachment;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Office-side files on a legal request (D-10).
 *
 * A new file is INTERNAL. Publishing it to the company is a second, deliberate
 * act — the same shape as `documents.is_shared_with_client` + toggleShare().
 */
class RequestAttachmentController extends Controller
{
    public function __construct(private RequestAttachmentService $attachments) {}

    public function store(Request $request, LegalRequest $legalRequest): RedirectResponse
    {
        $this->authorize('attach', $legalRequest);

        $data = $request->validate([
            'file' => [
                'required', 'file',
                'max:'.RequestAttachmentService::MAX_KB,
                'mimes:'.RequestAttachmentService::MIMES,
            ],
            'name'      => ['nullable', 'string', 'max:255'],
            'is_shared' => ['boolean'],
        ]);

        // Sharing on upload is offered as a convenience, but only to somebody who
        // could toggle it afterwards anyway — otherwise the upload form would be
        // a way around the permission.
        //
        // Never on a converted/cancelled request: the company's thread is closed,
        // so a file uploaded now is the office's own record (internal).
        $share = ($data['is_shared'] ?? false)
            && $request->user()->can('shareAttachment', $legalRequest)
            && ! $legalRequest->isClosedToCompany();

        $attachment = $this->attachments->store(
            $legalRequest,
            $request->file('file'),
            $data['name'] ?? null,
            $request->user(),
            null,
            isInternal: ! $share,
        );

        return back()->with(
            'success',
            $attachment->is_internal
                ? 'رُفع المرفق — داخلي، ولا تراه الشركة'
                : 'رُفع المرفق وأصبح متاحاً للشركة',
        );
    }

    public function toggleShare(Request $request, LegalRequest $legalRequest, RequestAttachment $attachment): RedirectResponse
    {
        $this->authorize('shareAttachment', $legalRequest);
        $this->ensureBelongs($legalRequest, $attachment);

        // Publishing to a closed thread is refused; withdrawing a file from the
        // company is not — it only ever narrows what they see.
        abort_if(
            $attachment->is_internal && $legalRequest->isClosedToCompany(),
            422,
            'الطلب في حالة نهائية ('.$legalRequest->status->label().') — لا يمكن مشاركة ملفات جديدة مع الشركة',
        );

        $attachment->update(['is_internal' => ! $attachment->is_internal]);

        return back()->with(
            'success',
            $attachment->is_internal
                ? "أصبح «{$attachment->name}» داخلياً — لم تعد الشركة تراه"
                : "أصبح «{$attachment->name}» متاحاً للشركة",
        );
    }

    public function destroy(Request $request, LegalRequest $legalRequest, RequestAttachment $attachment): RedirectResponse
    {
        $this->ensureBelongs($legalRequest, $attachment);

        // The uploader may always take back their own file — see the policy.
        abort_unless(
            $request->user()->can('deleteAttachment', [$legalRequest, $attachment->uploaded_by_user_id]),
            403,
        );

        $name = $attachment->name;

        $this->attachments->delete($attachment);

        return back()->with('success', "حُذف المرفق «{$name}»");
    }

    public function download(LegalRequest $legalRequest, RequestAttachment $attachment): StreamedResponse
    {
        $this->authorize('view', $legalRequest);
        $this->ensureBelongs($legalRequest, $attachment);

        // The disk has 'throw' => false, so a missing file would otherwise stream
        // an empty 200 that looks like a corrupt download.
        abort_unless(Storage::disk(RequestAttachmentService::DISK)->exists($attachment->file_path), 404);

        return Storage::disk(RequestAttachmentService::DISK)->download(
            $attachment->file_path,
            RequestAttachmentService::downloadName($attachment),
        );
    }

    /**
     * Nested binding is not a guarantee: /requests/A/attachments/{B} resolves B
     * from the whole table. Without this, one request's URL edits another's file.
     */
    private function ensureBelongs(LegalRequest $legalRequest, RequestAttachment $attachment): void
    {
        abort_unless($attachment->legal_request_id === $legalRequest->id, 404);
    }
}
