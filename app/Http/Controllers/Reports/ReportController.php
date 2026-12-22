<?php

declare(strict_types=1);

namespace App\Http\Controllers\Reports;

use App\Domain\Reports\ReportService;
use App\Http\Controllers\Controller;
use App\Models\Client;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportController extends Controller
{
    public function __construct(private readonly ReportService $reports)
    {
    }

    public function index(Request $request): Response
    {
        $user = $request->user();

        return Inertia::render('Reports/Index', [
            'can' => [
                'financial' => $user->hasPermission('reports.financial'),
                'cases'     => $user->hasPermission('reports.management'),
                'hearings'  => $user->hasPermission('reports.management'),
                'tasks'     => $user->hasPermission('reports.management'),
                'lawyers'   => $user->hasPermission('reports.management'),
                // Its own key, not reports.management: the advisory unit is
                // composed as a separate role in several firms (D-15).
                'advisory'  => $user->hasPermission('advisory.reports'),
            ],
        ]);
    }

    public function financial(Request $request): Response|StreamedResponse
    {
        [$from, $to] = $this->range($request);
        $data = $this->reports->financial($from, $to);

        if ($this->wantsCsv($request)) {
            $rows = array_map(fn ($m) => [$m['label'], $m['invoiced'], $m['collected']], $data['byMonth']);

            return $this->csv('financial-report', ['الشهر', 'إجمالي الفواتير', 'إجمالي التحصيل'], $rows);
        }

        return Inertia::render('Reports/Financial', [
            'report'  => $data,
            'filters' => $this->filters($from, $to),
        ]);
    }

    public function cases(Request $request): Response|StreamedResponse
    {
        [$from, $to] = $this->range($request);
        $data = $this->reports->cases($from, $to);

        if ($this->wantsCsv($request)) {
            $rows = array_map(fn ($t) => [$t['label'], $t['count']], $data['byType']);

            return $this->csv('cases-report', ['نوع القضية', 'العدد'], $rows);
        }

        return Inertia::render('Reports/Cases', [
            'report'  => $data,
            'filters' => $this->filters($from, $to),
        ]);
    }

    public function hearings(Request $request): Response|StreamedResponse
    {
        [$from, $to] = $this->range($request);
        $data = $this->reports->hearings($from, $to);

        if ($this->wantsCsv($request)) {
            $rows = array_map(fn ($l) => [$l['lawyer'], $l['count']], $data['byLawyer']);

            return $this->csv('hearings-report', ['المحامي', 'عدد الجلسات'], $rows);
        }

        return Inertia::render('Reports/Hearings', [
            'report'  => $data,
            'filters' => $this->filters($from, $to),
        ]);
    }

    public function tasks(Request $request): Response|StreamedResponse
    {
        [$from, $to] = $this->range($request);
        $data = $this->reports->tasks($from, $to);

        if ($this->wantsCsv($request)) {
            $rows = array_map(fn ($a) => [$a['assignee'], $a['count']], $data['byAssignee']);

            return $this->csv('tasks-report', ['الموظف', 'عدد المهام'], $rows);
        }

        return Inertia::render('Reports/Tasks', [
            'report'  => $data,
            'filters' => $this->filters($from, $to),
        ]);
    }

    public function lawyers(Request $request): Response|StreamedResponse
    {
        [$from, $to] = $this->range($request);
        $rows = $this->reports->lawyers($from, $to);

        if ($this->wantsCsv($request)) {
            $csv = array_map(fn ($l) => [
                $l['name'], $l['activeCases'], $l['hearings'], $l['tasks'], $l['completedTasks'], $l['revenue'],
            ], $rows);

            return $this->csv('lawyer-performance', ['المحامي', 'قضايا نشطة', 'الجلسات', 'المهام', 'المهام المكتملة', 'الإيراد'], $csv);
        }

        return Inertia::render('Reports/Lawyers', [
            'lawyers' => $rows,
            'filters' => $this->filters($from, $to),
        ]);
    }

    /**
     * The advisory unit's periodic report (requirement 10, D-15).
     *
     * Registered under /advisory rather than beside its siblings: /reports is
     * itself gated on `reports.financial`, so a role holding only
     * `advisory.reports` could never reach a page under it. The action and the
     * page still live here, with the other reports and their shared helpers.
     */
    public function advisory(Request $request): Response|StreamedResponse
    {
        [$from, $to] = $this->range($request);

        $client = $this->clientFilter($request);
        $data   = $this->reports->advisory($client, $from, $to);

        if ($this->wantsCsv($request)) {
            // Team performance, not the type breakdown: it is the table a
            // manager actually takes into a meeting.
            $rows = array_map(fn ($m) => [
                $m['name'], $m['total'], $m['completed'], $m['overdue'], $m['avgDays'] ?? '—',
            ], $data['team']);

            return $this->csv(
                'advisory-report',
                ['المستشار', 'إجمالي الطلبات', 'المنجزة', 'المتأخرة', 'متوسط الإنجاز (يوم)'],
                $rows,
            );
        }

        return Inertia::render('Reports/Advisory', [
            'report'  => $data,
            'filters' => $this->filters($from, $to) + ['client' => $client?->id],
            // Only the clients that HAVE advisory work — the full client list
            // would offer dozens of choices that all render an empty report.
            'clients' => Client::whereHas('legalRequests')
                ->orderBy('name')
                ->get(['id', 'name', 'company_name']),
        ]);
    }

    /* ── Helpers ───────────────────────────────────────────────────────────── */

    /**
     * The `?client=` filter, or null.
     *
     * Checked for UUID shape before it reaches a query: PostgreSQL raises a
     * syntax error rather than returning nothing when a non-UUID is compared
     * against a uuid column, so a stale bookmark would be a 500. An id that is
     * well-formed but unknown degrades to the firm-wide report, which is the
     * report the reader asked for minus a filter — not an error page.
     */
    private function clientFilter(Request $request): ?Client
    {
        $id = $request->query('client');

        return is_string($id) && Str::isUuid($id) ? Client::find($id) : null;
    }

    /**
     * Resolve an inclusive [from, to] window from the request (defaults to YTD).
     *
     * `rescue()` because Carbon::parse throws on rubbish: `?from=xyz` is a stale
     * bookmark or a truncated share link, and answering it with a 500 helps
     * nobody. An unparseable bound falls back to its default, which is the same
     * report over a wider window rather than no report at all.
     */
    private function range(Request $request): array
    {
        $from = $request->filled('from')
            ? rescue(fn () => Carbon::parse($request->query('from'))->startOfDay(), null, false)
            : null;

        $to = $request->filled('to')
            ? rescue(fn () => Carbon::parse($request->query('to'))->endOfDay(), null, false)
            : null;

        $from ??= now()->startOfYear()->startOfDay();
        $to   ??= now()->endOfDay();

        // A backwards window silently returns nothing from every whereBetween.
        // Swap rather than reject: the reader typed two dates and meant the span
        // between them.
        return $from->lessThanOrEqualTo($to) ? [$from, $to] : [$to->copy()->startOfDay(), $from->copy()->endOfDay()];
    }

    private function filters(Carbon $from, Carbon $to): array
    {
        return ['from' => $from->toDateString(), 'to' => $to->toDateString()];
    }

    private function wantsCsv(Request $request): bool
    {
        return $request->query('export') === 'csv';
    }

    /** Stream an array of rows as a UTF-8 (BOM) CSV download. */
    private function csv(string $name, array $header, array $rows): StreamedResponse
    {
        $filename = $name.'-'.now()->format('Y-m-d').'.csv';

        return response()->streamDownload(function () use ($header, $rows) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF"); // BOM so Excel reads Arabic correctly
            fputcsv($out, array_map([self::class, 'csvCell'], $header));
            foreach ($rows as $row) {
                fputcsv($out, array_map([self::class, 'csvCell'], $row));
            }
            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /**
     * CSV formula injection: a cell that opens with = + - @ TAB or CR is run
     * as a formula by Excel/LibreOffice. Names (a client's, a staff member's)
     * reach these files, so such a cell is prefixed with a single quote and
     * read as text. A real number is left alone — "-1500.00" stays a number.
     */
    public static function csvCell(mixed $value): mixed
    {
        if (! is_string($value) || $value === '' || is_numeric($value)) {
            return $value;
        }

        return in_array($value[0], ['=', '+', '-', '@', "\t", "\r"], true) ? "'".$value : $value;
    }
}
