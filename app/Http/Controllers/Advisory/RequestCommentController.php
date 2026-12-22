<?php

namespace App\Http\Controllers\Advisory;

use App\Domain\Advisory\Services\RequestCommentService;
use App\Http\Controllers\Controller;
use App\Models\LegalRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * Office-side comments on a legal request (D-12).
 *
 * Thin by design, like CasePartyController: authorize, validate, hand to the
 * service, come back with an Arabic flash. The service owns the two rules that
 * matter (who may be internal, whose contact may be named).
 */
class RequestCommentController extends Controller
{
    public function __construct(private RequestCommentService $comments) {}

    public function store(Request $request, LegalRequest $legalRequest): RedirectResponse
    {
        $this->authorize('comment', $legalRequest);

        $data = $request->validate([
            'body'        => ['required', 'string', 'min:2', 'max:5000'],
            'is_internal' => ['boolean'],
        ]);

        $this->comments->post($legalRequest, $request->user(), $data);

        return back()->with(
            'success',
            ($data['is_internal'] ?? false)
                ? 'أُضيف تعليق داخلي — لا تراه الشركة'
                : 'أُضيف التعليق وأُبلغت الشركة',
        );
    }
}
