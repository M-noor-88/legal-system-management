<?php

use App\Http\Controllers\Advisory\AdvisoryCompanyController;
use App\Http\Controllers\Advisory\AdvisoryContractController;
use App\Http\Controllers\Advisory\ClientContactController;
use App\Http\Controllers\Advisory\ClientLegalTeamController;
use App\Http\Controllers\Advisory\LegalRequestController;
use App\Http\Controllers\Advisory\ObligationController;
use App\Http\Controllers\Advisory\RequestAttachmentController;
use App\Http\Controllers\Advisory\RequestCommentController;
use App\Http\Controllers\Account\AccountController;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\Auth\LogoutController;
use App\Http\Controllers\Auth\PasswordResetController;
use App\Http\Controllers\Cases\CaseController;
use App\Http\Controllers\Cases\CaseNoteController;
use App\Http\Controllers\Cases\CasePartyController;
use App\Http\Controllers\Cases\CaseTeamController;
use App\Http\Controllers\ClientController;
use App\Http\Controllers\ClientSessionController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DocumentController;
use App\Http\Controllers\Finance\ContractInstallmentController;
use App\Http\Controllers\Finance\FeeContractController;
use App\Http\Controllers\Finance\InvoiceController;
use App\Http\Controllers\Finance\ReceiptController;
use App\Http\Controllers\GuideController;
use App\Http\Controllers\HearingController;
use App\Http\Controllers\HearingMinutesController;
use App\Http\Controllers\AuditLogController;
use App\Http\Controllers\LookupController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\NotificationPreferenceController;
use App\Http\Controllers\OfficeSettingController;
use App\Http\Controllers\OptionsController;
use App\Http\Controllers\Reports\ReportController;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\SearchController;
use App\Http\Controllers\TaskController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\UserSessionController;
use Illuminate\Support\Facades\Route;

// Redirect root to login or dashboard
Route::get('/', fn () => redirect()->route('dashboard'));

// ─── Staff Authentication ───────────────────────────────────────────────────
Route::middleware('guest')->group(function () {
    Route::get('/login', [LoginController::class, 'showStaffLogin'])->name('login');
    Route::post('/login', [LoginController::class, 'staffLogin'])
        ->middleware('throttle:login')   // per e-mail + a ceiling per IP (AppServiceProvider)
        ->name('login.post');

    // «نسيت كلمة المرور» (PLT-01) — the `users` broker. Delivery needs the mail
    // settings of R2; the flow itself is complete without them.
    Route::get('/forgot-password', [PasswordResetController::class, 'request'])->name('password.request');
    Route::post('/forgot-password', [PasswordResetController::class, 'email'])
        ->middleware('throttle:password-reset')
        ->name('password.email');
    Route::get('/reset-password/{token}', [PasswordResetController::class, 'edit'])->name('password.reset');
    Route::post('/reset-password', [PasswordResetController::class, 'update'])
        ->middleware('throttle:password-reset')
        ->name('password.update');
});

Route::post('/logout', [LogoutController::class, 'staffLogout'])
    ->middleware('auth')
    ->name('logout');

// ─── Public system guide ────────────────────────────────────────────────────
// Deliberately outside `auth`: it is opened for a firm before anyone there has
// an account. It prints demo credentials, figures and examples ONLY when the
// demo dataset is loaded (see GuideController), and DEMO_GUIDE=false removes
// it altogether. The throttle is a cap on a page that runs a few dozen queries.
Route::get('/guide', GuideController::class)
    ->middleware('throttle:guide')
    ->name('guide');

// ─── Staff Application ──────────────────────────────────────────────────────
// `password.fresh`: an account whose password somebody else set reaches only
// «حسابي» until it picks its own (EnsurePasswordIsFresh).
Route::middleware(['auth', 'password.fresh:web'])->group(function () {

    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');

    // ── «حسابي» (PLT-01) — the signed-in user's own account ──────────────────
    Route::get('/account',          [AccountController::class, 'show'])->name('account.show');
    Route::put('/account',          [AccountController::class, 'update'])->name('account.update');
    Route::put('/account/password', [AccountController::class, 'updatePassword'])->name('account.password');

    // ── Global search (Ctrl+K) ────────────────────────────────────────────────
    // Records only; pages and actions are matched in the browser. Each group is
    // gated and scoped exactly like its list screen (see SearchController). The
    // palette debounces keystrokes, so the throttle only stops a runaway client.
    Route::get('/search', SearchController::class)
        ->middleware('throttle:search')
        ->name('search');

    // ── Picker options searched on the server (R0, PERF-02) ──────────────────
    // One search at a time, ≤ 20 rows, through the list screen's own scope —
    // instead of a form shipping every client / case / request it might offer.
    Route::get('/options/{type}', OptionsController::class)
        ->whereIn('type', ['clients', 'cases', 'requests'])
        ->middleware('throttle:search')
        ->name('options');

    // ── Clients ──────────────────────────────────────────────────────────────
    Route::resource('clients', ClientController::class)->except(['destroy']);

    // Client portal sessions/devices — permission-gated
    Route::middleware('permission:clients.manageSessions')->group(function () {
        Route::delete('/clients/{client}/sessions/{session}', [ClientSessionController::class, 'destroy'])
            ->name('clients.sessions.destroy');
        Route::delete('/clients/{client}/sessions', [ClientSessionController::class, 'destroyAll'])
            ->name('clients.sessions.destroy-all');
    });

    // ── Users ─────────────────────────────────────────────────────────────────
    Route::resource('users', UserController::class)->except(['destroy']);
    Route::post('/users/{user}/toggle-active', [UserController::class, 'toggleActive'])
        ->name('users.toggle-active');

    // Staff user sessions/devices — permission-gated, and UserPolicy::manageSessions
    Route::middleware('permission:users.manageSessions')->group(function () {
        Route::delete('/users/{user}/sessions/{session}', [UserSessionController::class, 'destroy'])
            ->name('users.sessions.destroy');
        Route::delete('/users/{user}/sessions', [UserSessionController::class, 'destroyAll'])
            ->name('users.sessions.destroy-all');
    });

    // ── Roles & Permissions (admin) ───────────────────────────────────────────
    Route::middleware('permission:roles.manage')->group(function () {
        Route::resource('roles', RoleController::class)->except(['show']);
    });

    // ── Master Data / Lookups (admin) ─────────────────────────────────────────
    Route::middleware('permission:lookups.manage')->group(function () {
        Route::get('/master-data',              [LookupController::class, 'index'])->name('lookups.index');
        Route::post('/master-data',             [LookupController::class, 'store'])->name('lookups.store');
        Route::put('/master-data/{lookup}',     [LookupController::class, 'update'])->name('lookups.update');
        Route::delete('/master-data/{lookup}',  [LookupController::class, 'destroy'])->name('lookups.destroy');
    });

    // ── Office Settings ───────────────────────────────────────────────────────
    Route::get('/settings',  [OfficeSettingController::class, 'index'])->name('settings.index');
    Route::put('/settings',  [OfficeSettingController::class, 'update'])->name('settings.update');

    // ── Notification Preferences ──────────────────────────────────────────────
    Route::get('/settings/notifications', [NotificationPreferenceController::class, 'show'])->name('settings.notifications');
    Route::put('/settings/notifications', [NotificationPreferenceController::class, 'update'])->name('settings.notifications.update');

    // ── Audit Log (system_admin only) ─────────────────────────────────────────
    Route::get('/settings/audit', [AuditLogController::class, 'index'])
        ->middleware('permission:settings.audit')->name('settings.audit');

    // ── Reports ───────────────────────────────────────────────────────────────
    // Financial is also visible to the accountant; the rest are management-only.
    Route::prefix('reports')->name('reports.')->group(function () {
        Route::middleware('permission:reports.financial')->group(function () {
            Route::get('/',          [ReportController::class, 'index'])->name('index');
            Route::get('/financial', [ReportController::class, 'financial'])->name('financial');
        });
        Route::middleware('permission:reports.management')->group(function () {
            Route::get('/cases',    [ReportController::class, 'cases'])->name('cases');
            Route::get('/hearings', [ReportController::class, 'hearings'])->name('hearings');
            Route::get('/tasks',    [ReportController::class, 'tasks'])->name('tasks');
            Route::get('/lawyers',  [ReportController::class, 'lawyers'])->name('lawyers');
        });
    });

    // ── Notifications ─────────────────────────────────────────────────────────
    // unread-count registered before {id}/read to avoid slug conflict
    //
    // `throttle:bell` is a safety cap, not a design constraint: the bell polls at
    // most twice a minute and backs off to once every five (lib/useUnreadCount.ts),
    // so 30 is far above any legitimate client. What it stops is a broken loop or
    // a tab pinned open by a script — the one case that can flood a shared host.
    Route::get('/notifications/unread-count', [NotificationController::class, 'unreadCount'])
        ->middleware('throttle:bell')->name('notifications.unread-count');
    Route::get('/notifications',              [NotificationController::class, 'index'])->name('notifications.index');
    Route::post('/notifications/read-all',    [NotificationController::class, 'readAll'])->name('notifications.read-all');
    Route::post('/notifications/{id}/read',   [NotificationController::class, 'readOne'])->name('notifications.read-one');

    // ── Cases ─────────────────────────────────────────────────────────────────
    Route::resource('cases', CaseController::class)->except(['destroy']);
    Route::post('/cases/{case}/close', [CaseController::class, 'close'])->name('cases.close');

    // ── Hearings ──────────────────────────────────────────────────────────────
    // Calendar must come before resource() to avoid clash with hearings.show
    Route::get('/hearings/calendar', [HearingController::class, 'calendar'])->name('hearings.calendar');
    Route::resource('hearings', HearingController::class)->except(['destroy']);
    Route::post('/hearings/{hearing}/cancel', [HearingController::class, 'cancel'])->name('hearings.cancel');

    // Hearing Minutes (nested under hearing)
    Route::get('/hearings/{hearing}/minutes',  [HearingMinutesController::class, 'create'])->name('hearings.minutes.create');
    Route::post('/hearings/{hearing}/minutes', [HearingMinutesController::class, 'store'])->name('hearings.minutes.store');
    Route::put('/hearings/{hearing}/minutes',  [HearingMinutesController::class, 'update'])->name('hearings.minutes.update');

    // ── Tasks ─────────────────────────────────────────────────────────────────
    Route::resource('tasks', TaskController::class);
    Route::post('/tasks/{task}/start',    [TaskController::class, 'start'])->name('tasks.start');
    Route::post('/tasks/{task}/complete', [TaskController::class, 'complete'])->name('tasks.complete');

    // ── Advisory: Legal Requests ──────────────────────────────────────────────
    // No `permission:` middleware on the group, deliberately: roles are
    // admin-composed, so a viewAny gate here would lock out a role that holds
    // `create` without `viewAny`. LegalRequestPolicy checks each ability with
    // its own data scope, which is both narrower and correct.
    //
    // `feature:advisory` is a different question and belongs on the group: not
    // "may this user?" but "did this office buy the module?". It answers 404,
    // and the routes stay registered so route() and route:cache are identical
    // on every deployment (see App\Http\Middleware\EnsureFeature).
    Route::prefix('advisory')->name('advisory.')->middleware('feature:advisory')->group(function () {
        // `parameters()` is required, not cosmetic: the default binding would
        // name the route parameter `$request` and collide with the injected
        // Illuminate\Http\Request in every action signature.
        Route::resource('requests', LegalRequestController::class)
            ->except(['destroy'])
            ->parameters(['requests' => 'legalRequest']);

        Route::post('/requests/{legalRequest}/assign', [LegalRequestController::class, 'assign'])
            ->name('requests.assign');
        Route::post('/requests/{legalRequest}/transition', [LegalRequestController::class, 'transition'])
            ->name('requests.transition');

        // ── Conversion to a case (S7, D-07) ───────────────────────────────
        // Its own screen, not a transition target: a case needs a lawyer, a
        // court and two classifications that the request does not carry.
        Route::get('/requests/{legalRequest}/convert', [LegalRequestController::class, 'convertForm'])
            ->name('requests.convert.form');
        Route::post('/requests/{legalRequest}/convert', [LegalRequestController::class, 'convert'])
            ->name('requests.convert');

        // ── Request timeline and files (S5) ───────────────────────────────
        // Registered after resource(), same as assign/transition: these paths
        // carry more segments than `requests/{legalRequest}`, so nothing is
        // shadowed either way, and keeping the order makes the group readable.
        Route::post('/requests/{legalRequest}/comments', [RequestCommentController::class, 'store'])
            ->name('requests.comments.store');

        Route::post('/requests/{legalRequest}/attachments', [RequestAttachmentController::class, 'store'])
            ->name('requests.attachments.store');
        Route::get('/requests/{legalRequest}/attachments/{attachment}/download', [RequestAttachmentController::class, 'download'])
            ->name('requests.attachments.download');
        Route::patch('/requests/{legalRequest}/attachments/{attachment}/share', [RequestAttachmentController::class, 'toggleShare'])
            ->name('requests.attachments.share');
        Route::delete('/requests/{legalRequest}/attachments/{attachment}', [RequestAttachmentController::class, 'destroy'])
            ->name('requests.attachments.destroy');

        // ── Company contracts (S6, D-08) ──────────────────────────────────
        // No destroy(): a contract anchors the history of every review run
        // against it, so it is archived rather than erased.
        Route::resource('contracts', AdvisoryContractController::class)->except(['destroy']);
        Route::post('/contracts/{contract}/archive', [AdvisoryContractController::class, 'archive'])
            ->name('contracts.archive');
        // Draft ⟶ signed in one click. A shortcut for the commonest stage change
        // there is, NOT a general stage setter: the edit form owns that and
        // validates against manualValues(), and this refuses anything but a draft.
        Route::post('/contracts/{contract}/sign', [AdvisoryContractController::class, 'sign'])
            ->name('contracts.sign');
        Route::post('/contracts/{contract}/file', [AdvisoryContractController::class, 'storeFile'])
            ->name('contracts.file.store');
        Route::delete('/contracts/{contract}/file', [AdvisoryContractController::class, 'destroyFile'])
            ->name('contracts.file.destroy');
        Route::get('/contracts/{contract}/file/download', [AdvisoryContractController::class, 'downloadFile'])
            ->name('contracts.file.download');

        // ── Obligations (S6, D-13) ────────────────────────────────────────
        // No destroy(): an obligation that turned out not to apply is cancelled,
        // so the record of having tracked it survives (ق-8).
        Route::resource('obligations', ObligationController::class)->except(['destroy']);
        Route::post('/obligations/{obligation}/complete', [ObligationController::class, 'complete'])
            ->name('obligations.complete');
        Route::post('/obligations/{obligation}/cancel', [ObligationController::class, 'cancel'])
            ->name('obligations.cancel');

        // ── Company legal file ────────────────────────────────────────────
        // A company IS a `clients` row (D-11), so {company} binds to Client and
        // the controller 404s on an individual. No resource() here: there is no
        // create/edit — a company is registered from /clients/create.
        Route::get('/companies',           [AdvisoryCompanyController::class, 'index'])->name('companies.index');
        Route::get('/companies/{company}', [AdvisoryCompanyController::class, 'show'])->name('companies.show');

        Route::prefix('companies/{company}')->name('companies.')->group(function () {
            Route::post('/contacts',             [ClientContactController::class, 'store'])->name('contacts.store');
            Route::put('/contacts/{contact}',    [ClientContactController::class, 'update'])->name('contacts.update');
            Route::delete('/contacts/{contact}', [ClientContactController::class, 'destroy'])->name('contacts.destroy');

            Route::post('/team',              [ClientLegalTeamController::class, 'store'])->name('team.store');
            Route::put('/team/{member}',      [ClientLegalTeamController::class, 'update'])->name('team.update');
            Route::delete('/team/{member}',   [ClientLegalTeamController::class, 'destroy'])->name('team.destroy');
        });

        // ── Advisory report (S7, D-15/D-16) ───────────────────────────────
        // Under /advisory, not /reports, although the action and the page live
        // with the other reports: `/reports` itself is gated on
        // `reports.financial`, so a role holding only `advisory.reports` could
        // never reach a sibling of it. This is also the one advisory route with
        // its own middleware — the rest are gated per row by the policy.
        Route::get('/reports', [ReportController::class, 'advisory'])
            ->middleware('permission:advisory.reports')
            ->name('reports');
    });

    // ── Finance: Fee Contracts ────────────────────────────────────────────────
    Route::prefix('finance')->name('finance.')->group(function () {
        Route::resource('contracts', FeeContractController::class)->except(['destroy']);
        Route::post('/contracts/{contract}/approve', [FeeContractController::class, 'approve'])->name('contracts.approve');
        Route::post('/contracts/{contract}/reject',  [FeeContractController::class, 'reject'])->name('contracts.reject');
        Route::post('/contracts/{contract}/cancel',  [FeeContractController::class, 'cancel'])->name('contracts.cancel');

        Route::patch('/contracts/{contract}/installments/{installment}', [ContractInstallmentController::class, 'update'])
            ->name('contracts.installments.update');

        // ── Invoices (ZATCA) ──────────────────────────────────────────────────
        // PDF route registered before resource() so it isn't shadowed by show.
        Route::get('/invoices/{invoice}/pdf', [InvoiceController::class, 'pdf'])->name('invoices.pdf');
        Route::get('/invoices/{invoice}/proofs/{proof}/download', [InvoiceController::class, 'downloadProof'])->name('invoices.proofs.download');
        Route::resource('invoices', InvoiceController::class)->except(['edit', 'update']);

        // ── Receipts ──────────────────────────────────────────────────────────
        Route::resource('receipts', ReceiptController::class)->only(['index', 'create', 'store', 'show']);
    });

    // ── Documents ─────────────────────────────────────────────────────────────
    Route::get('/documents',                           [DocumentController::class, 'index'])->name('documents.index');
    Route::get('/documents/{document}/download',       [DocumentController::class, 'download'])->name('documents.download');
    Route::patch('/documents/{document}/toggle-share', [DocumentController::class, 'toggleShare'])->name('documents.toggle-share');
    Route::delete('/documents/{document}',             [DocumentController::class, 'destroy'])->name('documents.destroy');

    // Nested: Parties, Notes, Team, Documents (under a case)
    Route::prefix('cases/{case}')->name('cases.')->group(function () {
        Route::post('/parties',           [CasePartyController::class, 'store'])->name('parties.store');
        Route::put('/parties/{party}',    [CasePartyController::class, 'update'])->name('parties.update');
        Route::delete('/parties/{party}', [CasePartyController::class, 'destroy'])->name('parties.destroy');

        Route::post('/notes',           [CaseNoteController::class, 'store'])->name('notes.store');
        Route::delete('/notes/{note}',  [CaseNoteController::class, 'destroy'])->name('notes.destroy');

        Route::post('/team',            [CaseTeamController::class, 'store'])->name('team.store');
        Route::delete('/team/{member}', [CaseTeamController::class, 'destroy'])->name('team.destroy');

        Route::post('/documents', [DocumentController::class, 'store'])->name('documents.store');
    });
});

// ─── Client Portal ──────────────────────────────────────────────────────────
require __DIR__.'/portal.php';
