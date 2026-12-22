<?php

namespace App\Notifications\Cases;

use App\Models\LegalCase;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

/**
 * Tells a user they joined a case's legal team. Since team membership grants
 * real access (scope `own` on the case and its hearings, tasks and documents),
 * being added is a grant the person should hear about — distinct wording from
 * CaseAssignedNotification, which says «تم تعيينك محامياً».
 */
class CaseTeamMemberAddedNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public readonly LegalCase $case,
        public readonly ?string $roleInCase,
    ) {}

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toDatabase(object $notifiable): array
    {
        $role = $this->roleInCase ? " بصفة «{$this->roleInCase}»" : '';

        return [
            'type'  => 'case_team_added',
            'title' => 'أُضفت إلى فريق قضية',
            'body'  => "أُضفت إلى الفريق القانوني للقضية {$this->case->case_number}{$role} — {$this->case->subject}",
            'link'  => "/cases/{$this->case->id}",
        ];
    }
}
