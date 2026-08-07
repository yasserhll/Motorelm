<?php

use App\Http\Controllers\Admin\AuthController;
use App\Http\Controllers\Admin\CategoryController as AdminCategoryController;
use App\Http\Controllers\Admin\ContactController as AdminContactController;
use App\Http\Controllers\Admin\DashboardController;
use App\Http\Controllers\Admin\ProductController as AdminProductController;
use App\Http\Controllers\Admin\ServiceController as AdminServiceController;
use App\Http\Controllers\Admin\UserController as AdminUserController;
use App\Http\Controllers\Admin\WarrantyController as AdminWarrantyController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\ContactController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\ServiceController;
use Illuminate\Support\Facades\Route;

// ─── Public API ────────────────────────────────────────────────────────────────
// Rate-limited: 60 requests/minute per IP (protects against scraping/DDoS)
Route::prefix('v1')->middleware(['throttle:60,1'])->group(function () {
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
        ->middleware('throttle:20,10');

    Route::get('/services', [ServiceController::class, 'index']);

    // Contact: strict rate limit — 5 messages per 10 minutes per IP (anti-spam)
    Route::post('/contact', [ContactController::class, 'store'])
        ->middleware('throttle:5,10');
});

// ─── Admin ─────────────────────────────────────────────────────────────────────
Route::prefix('admin')->group(function () {

    // Login: max 10 attempts per 1 minute per IP (brute-force protection).
    // A short window (vs. a long cumulative one) keeps the same effective
    // rate-limit against scripted attacks while never locking out a real
    // admin for more than ~60s after a burst of typos/retries.
    Route::post('/login', [AuthController::class, 'login'])
        ->middleware('throttle:10,1');

    Route::middleware(['auth:sanctum', 'active'])->group(function () {
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/me', [AuthController::class, 'me']);

        Route::get('/dashboard/stats', [DashboardController::class, 'stats']);

        Route::apiResource('/products', AdminProductController::class);
        Route::apiResource('/categories', AdminCategoryController::class);
        Route::apiResource('/services', AdminServiceController::class);
        Route::apiResource('/warranties', AdminWarrantyController::class);
        Route::post('/warranties/{warranty}/void', [AdminWarrantyController::class, 'void']);
        Route::post('/warranties/{warranty}/restore', [AdminWarrantyController::class, 'restore']);

        Route::get('/messages', [AdminContactController::class, 'index']);
        Route::get('/messages/{contactMessage}', [AdminContactController::class, 'show']);
        Route::delete('/messages/{contactMessage}', [AdminContactController::class, 'destroy']);

        // Account management — admin-only (employees can't create/edit logins)
        Route::middleware('admin')->group(function () {
            Route::apiResource('/users', AdminUserController::class)->except(['show']);
        });
    });
});
