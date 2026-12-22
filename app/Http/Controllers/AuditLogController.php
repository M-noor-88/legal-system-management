<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Support\Http\ListFilters;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Activitylog\Models\Activity;

class AuditLogController extends Controller
{
    /** Friendly Arabic labels for the audited model classes. */
    private const SUBJECT_LABELS = [
        \App\Models\LegalCase::class  => 'قضية',
        \App\Models\Hearing::class    => 'جلسة',
        \App\Models\Task::class       => 'مهمة',
        \App\Models\FeeContract::class => 'عقد أتعاب',
        \App\Models\Invoice::class    => 'فاتورة',
        \App\Models\Receipt::class    => 'سند قبض',
        \App\Models\Client::class     => 'عميل',
        \App\Models\User::class       => 'مستخدم',
        \App\Models\OfficeSetting::class => 'إعدادات المكتب',
        \App\Models\Document::class   => 'مستند',
        \App\Models\CaseTeam::class   => 'عضو فريق القضية',
    ];

    public function index(Request $request): Response
    {
        // Route-gated to system_admin.

        $logs = Activity::query()
            ->with('causer:id,name')
            ->when($request->filled('subject_type'), fn ($q) => $q->where('subject_type', $request->query('subject_type')))
            ->when($request->filled('causer_id'), fn ($q) => $q->where('causer_id', $request->query('causer_id')))
            // Only real Y-m-d days reach PostgreSQL; anything else used to be a 500 (DATA-09).
            // Half-open ranges, not whereDate(): a `created_at::date` cast
            // cannot use the created_at index, a plain comparison can.
            ->when(ListFilters::date($request->query('from')), fn ($q, $from) => $q->where('created_at', '>=', $from.' 00:00:00'))
            ->when(ListFilters::date($request->query('to')), fn ($q, $to) => $q->where(
                'created_at', '<', Carbon::createFromFormat('!Y-m-d', $to)->addDay()->format('Y-m-d 00:00:00'),
            ))
            // id breaks ties inside one second, so a page boundary is stable.
            ->orderByDesc('created_at')->orderByDesc('id')
            ->paginate(20)
            ->withQueryString()
            ->through(fn (Activity $a) => [
                'id'            => $a->id,
                'event'         => $a->event,
                'description'   => $a->description,
                'subject_type'  => $a->subject_type,
                'subject_label' => self::SUBJECT_LABELS[$a->subject_type] ?? class_basename((string) $a->subject_type),
                'subject_id'    => $a->subject_id,
                'causer'        => $a->causer?->name,
                'properties'    => $a->properties,
                'created_at'    => $a->created_at->toISOString(),
            ]);

        $subjectTypes = collect(self::SUBJECT_LABELS)
            ->map(fn ($label, $type) => ['value' => $type, 'name' => $label])
            ->values()
            ->all();

        $causers = User::orderBy('name')->get(['id', 'name'])
            ->map(fn ($u) => ['value' => $u->id, 'name' => $u->name])
            ->all();

        return Inertia::render('Settings/AuditLog', [
            'logs'         => $logs,
            'filters'      => $request->only('subject_type', 'causer_id', 'from', 'to'),
            'subjectTypes' => $subjectTypes,
            'causers'      => $causers,
        ]);
    }
}
