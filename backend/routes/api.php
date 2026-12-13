<?php

use App\Http\Controllers\Admin\AuthController;
use App\Http\Controllers\Admin\CategoryController as AdminCategoryController;
use App\Http\Controllers\Admin\ContactController as AdminContactController;
use App\Http\Controllers\Admin\DashboardController;
use App\Http\Controllers\Admin\NotificationController;
use App\Http\Controllers\Admin\PushController;
use App\Http\Controllers\Admin\OrderController as AdminOrderController;
use App\Http\Controllers\Admin\ProductController as AdminProductController;
use App\Http\Controllers\Admin\ServiceController as AdminServiceController;
use App\Http\Controllers\Admin\UserController as AdminUserController;
use App\Http\Controllers\Admin\WarrantyController as AdminWarrantyController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\ContactController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\ServiceController;
use App\Http\Controllers\Api\SitemapController;
use Illuminate\Support\Facades\Route;

// ─── Public API ────────────────────────────────────────────────────────────────
// Rate-limited: 60 requests/minute per IP (protects against scraping/DDoS)
// Browser errors -> storage/logs/errors-*.log (separate, strict limit)
Route::post('/v1/client-errors', [\App\Http\Controllers\Api\ClientErrorController::class, 'store'])
    ->middleware('throttle:20,1,clienterrors');

Route::prefix('v1')->middleware(['throttle:60,1,public'])->group(function () {
    Route::get('/categories', [CategoryController::class, 'index']);
    Route::get('/categories/{slug}', [CategoryController::class, 'show'])
        ->where('slug', '[a-z0-9\-]+');               // prevent path traversal

    Route::get('/products', [ProductController::class, 'index']);
    Route::get('/products/featured', [ProductController::class, 'featured']);
    Route::get('/products/{slug}', [ProductController::class, 'show'])
        ->where('slug', '[a-z0-9\-]+');

    // Quote PDF: stricter limit — generation is heavier than a plain read
    Route::get('/products/{slug}/devis', [ProductController::class, 'quote'])
        ->where('slug', '[a-z0-9\-]+')
        ->middleware('throttle:20,10,devis');

    Route::get('/services', [ServiceController::class, 'index']);

    // Search engines: https://motorelm.com/sitemap.xml is mapped here by Nginx
    Route::get('/sitemap.xml', [SitemapController::class, 'index']);

    // Contact: strict rate limit — 5 messages per 10 minutes per IP (anti-spam)
    Route::post('/contact', [ContactController::class, 'store'])
        ->middleware('throttle:5,10,contact');

    // Checkout (cash on delivery): 10 orders / 10 min per IP. 'idempotent':
    // a double click or a retry on a weak connection never creates 2 orders.
    Route::post('/orders', [OrderController::class, 'store'])
        ->middleware(['throttle:10,10,orders', 'idempotent']);
});

// ─── Admin ─────────────────────────────────────────────────────────────────────
Route::prefix('admin')->group(function () {

    // Login: max 10 attempts per 1 minute per IP (brute-force protection).
    // A short window (vs. a long cumulative one) keeps the same effective
    // rate-limit against scripted attacks while never locking out a real
    // admin for more than ~60s after a burst of typos/retries.
    Route::post('/login', [AuthController::class, 'login'])
        ->middleware('throttle:10,1,login');

    // 'idempotent': write requests replayed by the offline sync (same
    // Idempotency-Key) are applied only once — see Middleware\Idempotency.
    Route::middleware(['auth:sanctum', 'active', 'idempotent'])->group(function () {
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/me', [AuthController::class, 'me']);

        Route::get('/dashboard/stats', [DashboardController::class, 'stats']);
        // Live notifications (polled by the admin panel every few seconds)
        Route::get('/notifications', [NotificationController::class, 'index']);
        // Web Push (instant notifications on phones / computers)
        Route::get('/push/key', [PushController::class, 'key']);
        Route::post('/push/subscribe', [PushController::class, 'subscribe']);
        Route::post('/push/unsubscribe', [PushController::class, 'unsubscribe']);
        Route::post('/push/test', [PushController::class, 'test'])->middleware('throttle:6,1,pushtest');

        Route::apiResource('/products', AdminProductController::class);
        Route::apiResource('/categories', AdminCategoryController::class);
        Route::apiResource('/services', AdminServiceController::class);
        // Before apiResource, or 'export' would be taken for a {warranty} id
        Route::get('/warranties/export', [AdminWarrantyController::class, 'export']);
        Route::apiResource('/warranties', AdminWarrantyController::class);
        Route::post('/warranties/{warranty}/void', [AdminWarrantyController::class, 'void']);
        Route::post('/warranties/{warranty}/restore', [AdminWarrantyController::class, 'restore']);

        Route::get('/orders', [AdminOrderController::class, 'index']);
        Route::get('/orders/{order}', [AdminOrderController::class, 'show']);
        Route::put('/orders/{order}', [AdminOrderController::class, 'update']);
        Route::delete('/orders/{order}', [AdminOrderController::class, 'destroy']);

        Route::get('/messages', [AdminContactController::class, 'index']);
        Route::get('/messages/{contactMessage}', [AdminContactController::class, 'show']);
        Route::delete('/messages/{contactMessage}', [AdminContactController::class, 'destroy']);

        // Account management — admin-only (employees can't create/edit logins)
        Route::middleware('admin')->group(function () {
            Route::apiResource('/users', AdminUserController::class)->except(['show']);
        });
    });
});
