<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Domain\Dashboard\Services\DashboardService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /**
     * The staff home. Every figure is computed by DashboardService, scoped to
     * what the user may see; `?week=YYYY-MM-DD` pages the court-week strip.
     */
    public function index(Request $request, DashboardService $dashboard): Response
    {
        // A query string can carry an array (`week[]=…`); only a plain string is a date.
        $week = $request->query('week');

        return Inertia::render(
            'Dashboard/Index',
            $dashboard->build($request->user(), is_string($week) ? $week : null),
        );
    }
}
