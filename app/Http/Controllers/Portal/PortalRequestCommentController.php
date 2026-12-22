<?php

namespace App\Http\Controllers\Portal;

use App\Domain\Advisory\Services\RequestCommentService;
use App\Http\Controllers\Controller;
use App\Models\LegalRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

/**
 * The company writing on its own request's timeline.
 */
class PortalRequestCommentController extends Controller
{
    public function __construct(private RequestCommentService $comments) {}

    public function store(Request $request, LegalRequest $legalRequest): RedirectResponse
    {
        $this->ensureOwner($legalRequest);

        abort_if(
            $legalRequest->status->isFinal(),
            422,
            'لا يمكن التعليق على طلب في حالة نهائية',
        );

        $data = $request->validate([
            'body'       => ['required', 'string', 'min:2', 'max:5000'],
            'contact_id' => ['nullable', 'uuid', 'exists:client_contacts,id'],
        ]);

        // NOTE what is NOT read from the request: `is_internal`. It is not in the
        // validated set, so a hand-rolled POST carrying it changes nothing, and
        // RequestCommentService coerces it to false for a Client author anyway.
        // Two independent guards, because this is the one field whose failure is
        // a confidentiality breach rather than a bug.
        $this->comments->post($legalRequest, Auth::guard('client')->user(), [
            'body'       => $data['body'],
            'contact_id' => $data['contact_id'] ?? null,
        ]);

        return back()->with('success', 'أُرسل تعليقكم إلى المكتب');
    }

    private function ensureOwner(LegalRequest $legalRequest): void
    {
        abort_unless($legalRequest->client_id === Auth::guard('client')->id(), 404);
    }
}
