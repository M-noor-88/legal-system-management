<?php

use App\Http\Controllers\Auth\PasswordResetController;
use App\Http\Controllers\Auth\PortalLoginController;
use App\Http\Controllers\Portal\PortalAccountController;
use App\Http\Controllers\Portal\PortalCaseController;
use App\Http\Controllers\Portal\PortalCompanyContractController;
use App\Http\Controllers\Portal\PortalContractController;
use App\Http\Controllers\Portal\PortalDashboardController;
use App\Http\Controllers\Portal\PortalDocumentController;
use App\Http\Controllers\Portal\PortalHearingController;
use App\Http\Controllers\Portal\PortalInvoiceController;
use App\Http\Controllers\Portal\PortalLegalRequestController;
use App\Http\Controllers\Portal\PortalNotificationController;
use App\Http\Controllers\Portal\PortalNotificationPreferenceController;
use App\Http\Controllers\Portal\PortalObligationController;
use App\Http\Controllers\Portal\PortalRequestAttachmentController;
use App\Http\Controllers\Portal\PortalRequestCommentController;
use Illuminate\Support\Facades\Route;

// ─── Client Portal Auth ────────────────────────────────────────────────────
Route::prefix('portal')->name('portal.')->group(function () {
    Route::middleware('guest:client')->group(function () {
        Route::get('/login', [PortalLoginController::class, 'showLogin'])->name('login');
        Route::post('/login', [PortalLoginController::class, 'login'])
            ->middleware('throttle:portal-login')   // its own bucket — never the staff login's
            ->name('login.post');

        // «نسيت كلمة المرور» (PLT-01) — the `clients` broker and its own token
        // table; PasswordResetController tells the area from the route name.
        Route::get('/forgot-password', [PasswordResetController::class, 'request'])->name('password.request');
        Route::post('/forgot-password', [PasswordResetController::class, 'email'])
            ->middleware('throttle:portal-password-reset')
            ->name('password.email');
        Route::get('/reset-password/{token}', [PasswordResetController::class, 'edit'])->name('password.reset');
        Route::post('/reset-password', [PasswordResetController::class, 'update'])
            ->middleware('throttle:portal-password-reset')
            ->name('password.update');
    });

    Route::post('/logout', [PortalLoginController::class, 'logout'])
        ->middleware('auth:client')
        ->name('logout');

    // ─── Portal Protected Routes ─────────────────────────────────────────
    // `password.fresh` after the guard: a portal password the office set is
    // replaced at the client's first sign-in (EnsurePasswordIsFresh).
    Route::middleware(['portal.guard', 'password.fresh:client'])->group(function () {
        Route::get('/dashboard', [PortalDashboardController::class, 'index'])->name('dashboard');

        // «حسابي» — name and e-mail shown, the password changed (PLT-01).
        Route::get('/account',          [PortalAccountController::class, 'show'])->name('account.show');
        Route::put('/account/password', [PortalAccountController::class, 'updatePassword'])->name('account.password');

        // Cases (read-only; internal notes/parties/team never exposed)
        Route::get('/cases',         [PortalCaseController::class, 'index'])->name('cases.index');
        Route::get('/cases/{case}',  [PortalCaseController::class, 'show'])->name('cases.show');

        // Hearings (schedule view)
        Route::get('/hearings', [PortalHearingController::class, 'index'])->name('hearings.index');

        // Invoices — pdf registered before show so it isn't shadowed
        Route::get('/invoices',                 [PortalInvoiceController::class, 'index'])->name('invoices.index');
        Route::get('/invoices/{invoice}/pdf',   [PortalInvoiceController::class, 'pdf'])->name('invoices.pdf');
        // Payment proofs (client uploads bank-transfer receipt / screenshot)
        Route::post('/invoices/{invoice}/proofs',                  [PortalInvoiceController::class, 'storeProof'])->name('invoices.proofs.store');
        Route::get('/invoices/{invoice}/proofs/{proof}/download',  [PortalInvoiceController::class, 'downloadProof'])->name('invoices.proofs.download');
        Route::get('/invoices/{invoice}',       [PortalInvoiceController::class, 'show'])->name('invoices.show');

        // Contracts — approve / reject (Gaps #1 & #4)
        Route::get('/contracts',                    [PortalContractController::class, 'index'])->name('contracts.index');
        Route::get('/contracts/{contract}',         [PortalContractController::class, 'show'])->name('contracts.show');
        Route::post('/contracts/{contract}/approve', [PortalContractController::class, 'approve'])->name('contracts.approve');
        Route::post('/contracts/{contract}/reject',  [PortalContractController::class, 'reject'])->name('contracts.reject');

        // ── The advisory module's portal surface ─────────────────────────────
        // One nested group, because these three blocks stand or fall together:
        // an office that did not buy the module has no requests, no company
        // contracts and no obligations to show. 404 when it is off — the portal
        // nav reads the same flag from `features` (see lib/features.ts), so the
        // client is never shown a link that leads here.
        Route::middleware('feature:advisory')->group(function () {

            // Legal requests (S5) — submit, follow, approve, comment, attach.
            // `create` is registered before `{legalRequest}` so it is not swallowed
            // by the wildcard. The parameter is `{legalRequest}`, not `{request}`:
            // the latter would collide with the injected Illuminate\Http\Request.
            Route::get('/requests',                [PortalLegalRequestController::class, 'index'])->name('requests.index');
            Route::get('/requests/create',         [PortalLegalRequestController::class, 'create'])->name('requests.create');
            Route::post('/requests',               [PortalLegalRequestController::class, 'store'])->name('requests.store');
            Route::get('/requests/{legalRequest}', [PortalLegalRequestController::class, 'show'])->name('requests.show');

            Route::post('/requests/{legalRequest}/approve',  [PortalLegalRequestController::class, 'approve'])->name('requests.approve');
            Route::post('/requests/{legalRequest}/reject',   [PortalLegalRequestController::class, 'reject'])->name('requests.reject');
            Route::post('/requests/{legalRequest}/withdraw', [PortalLegalRequestController::class, 'withdraw'])->name('requests.withdraw');

            Route::post('/requests/{legalRequest}/comments',    [PortalRequestCommentController::class, 'store'])->name('requests.comments.store');
            Route::post('/requests/{legalRequest}/attachments', [PortalRequestAttachmentController::class, 'store'])->name('requests.attachments.store');
            Route::get('/requests/{legalRequest}/attachments/{attachment}/download', [PortalRequestAttachmentController::class, 'download'])
                ->name('requests.attachments.download');

            // Company contracts (S6) — read only, and deliberately NOT under
            // /portal/contracts, which already means the firm's fee agreement.
            // Portal nav highlights by `startsWith`, so sharing the prefix would
            // light up both items at once.
            Route::get('/company-contracts', [PortalCompanyContractController::class, 'index'])
                ->name('company-contracts.index');
            Route::get('/company-contracts/{contract}/download', [PortalCompanyContractController::class, 'download'])
                ->name('company-contracts.download');

            // Obligations (S6) — read only, and shaped in the controller's `select`
            // so internal notes and the responsible officer never reach the wire.
            Route::get('/obligations', [PortalObligationController::class, 'index'])->name('obligations.index');
        });

        // Documents — shared + client upload
        Route::get('/documents',                       [PortalDocumentController::class, 'index'])->name('documents.index');
        Route::post('/documents',                      [PortalDocumentController::class, 'store'])->name('documents.store');
        Route::get('/documents/{document}/download',   [PortalDocumentController::class, 'download'])->name('documents.download');

        // Notifications (bell) — unread-count before {id}/read to avoid slug clash.
        // `throttle:bell` is keyed per client (SEC-28); see routes/web.php for the cap.
        Route::get('/notifications/unread-count', [PortalNotificationController::class, 'unreadCount'])
            ->middleware('throttle:bell')->name('notifications.unread-count');
        // The dropdown's contents. Added with the polling rework — the list used to
        // ride along on every page as a shared Inertia prop.
        Route::get('/notifications',              [PortalNotificationController::class, 'index'])->name('notifications.index');
        Route::post('/notifications/read-all',    [PortalNotificationController::class, 'readAll'])->name('notifications.read-all');
        Route::post('/notifications/{id}/read',   [PortalNotificationController::class, 'readOne'])->name('notifications.read-one');

        // Notification channel preferences (client self-service)
        Route::get('/settings/notifications', [PortalNotificationPreferenceController::class, 'edit'])->name('settings.notifications');
        Route::put('/settings/notifications', [PortalNotificationPreferenceController::class, 'update'])->name('settings.notifications.update');
    });
});
