<?php

namespace App\Domain\Auth\Queries;

use App\Domain\Clients\Services\ClientDirectory;
use App\Enums\HearingStatus;
use App\Enums\LegalRequestStatus;
use App\Enums\ObligationStatus;
use App\Enums\TaskStatus;
use App\Models\ClientLegalTeam;
use App\Models\Hearing;
use App\Models\LegalCase;
use App\Models\LegalRequest;
use App\Models\Obligation;
use App\Models\Task;
use App\Models\User;
use App\Support\Features;

/**
 * PLT-16 (a) — what a staff member still holds: the work that would sit
 * unattended if their account were switched off.
 *
 * Counted office-wide, deliberately NOT through the viewer's `visibleTo()`:
 * the question is "what does this person hold", and a manager who cannot see
 * a case must still be told it exists before switching its lawyer off. What
 * the viewer's scope governs is the LINK — a count without a link, never a
 * link to a list the viewer cannot open.
 *
 * The advisory sources exist only while the module is on (App\Support\Features):
 * an office that did not buy it holds none of them.
 *
 * Moving the work to someone else is R7's hand-over tool; this only shows it.
 */
final class OpenCustody
{
    /** The «open» request statuses — the same set the dashboard counts. */
    private const OPEN_REQUESTS = [
        LegalRequestStatus::New, LegalRequestStatus::InProgress,
        LegalRequestStatus::UnderReview, LegalRequestStatus::PendingClient,
    ];

    /**
     * Only the sources that hold something, in the order the office reads them.
     *
     * @return list<array{key: string, label: string, count: int, href: string|null}>
     */
    public static function for(User $user, User $viewer): array
    {
        $id = $user->id;

        $sources = [
            ['cases', 'قضايا مفتوحة هو محاميها', 'cases.viewAny',
                fn () => LegalCase::where('lawyer_id', $id)->whereIn('status', ClientDirectory::OPEN_CASES)->count(),
                "/cases?lawyer_id={$id}"],
            ['hearings', 'جلسات قادمة يحضرها', 'hearings.viewAny',
                fn () => Hearing::where('lawyer_id', $id)->where('status', HearingStatus::Scheduled->value)->where('scheduled_at', '>=', now())->count(),
                "/hearings?lawyer_id={$id}&tab=upcoming&from=".now()->toDateString()],
            ['tasks', 'مهام مفتوحة مسندة إليه', 'tasks.viewAny',
                fn () => Task::where('assigned_to', $id)->where('status', '!=', TaskStatus::Completed->value)->count(),
                "/tasks?assigned_to={$id}&open=1"],
        ];

        if (Features::enabled('advisory')) {
            $sources[] = ['requests', 'طلبات قانونية مفتوحة مسندة إليه', 'advisory.requests.viewAny',
                fn () => LegalRequest::where('assigned_to', $id)->whereIn('status', self::OPEN_REQUESTS)->count(),
                "/advisory/requests?assigned_to={$id}"];
            // No list filters companies by a team member, so no link.
            $sources[] = ['teams', 'عضوية في فرق قانونية لشركات', null,
                fn () => ClientLegalTeam::where('user_id', $id)->count(),
                null];
            $sources[] = ['obligations', 'التزامات حية هو مسؤولها', 'advisory.obligations.viewAny',
                fn () => Obligation::where('responsible_user_id', $id)->whereIn('status', ObligationStatus::liveValues())->count(),
                "/advisory/obligations?responsible={$id}"];
        }

        $held = [];

        foreach ($sources as [$key, $label, $permission, $count, $href]) {
            $n = $count();

            if ($n > 0) {
                $held[] = [
                    'key'   => $key,
                    'label' => $label,
                    'count' => $n,
                    'href'  => $href !== null && $permission !== null && $viewer->hasPermission($permission) ? $href : null,
                ];
            }
        }

        return $held;
    }

    public static function isEmpty(User $user, User $viewer): bool
    {
        return self::for($user, $viewer) === [];
    }
}
