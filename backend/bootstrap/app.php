<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Apply security headers to every API response
        $middleware->appendToGroup('api', \App\Http\Middleware\SecurityHeaders::class);

        // Strip dangerous HTML from all non-password string inputs (Stored XSS prevention)
        $middleware->appendToGroup('api', \App\Http\Middleware\SanitizeInput::class);

        $middleware->alias([
            'admin' => \App\Http\Middleware\EnsureAdmin::class,
            'active' => \App\Http\Middleware\EnsureActive::class,
            'idempotent' => \App\Http\Middleware\Idempotency::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Mask all unhandled exceptions in production — never leak stack traces (OWASP A05)
        $exceptions->render(function (\Throwable $e, \Illuminate\Http\Request $request) {
            if ($request->expectsJson() && config('app.env') === 'production') {
                $status = method_exists($e, 'getStatusCode') ? $e->getStatusCode() : 500;
                return response()->json(
                    ['message' => $status >= 500 ? 'Une erreur interne est survenue.' : $e->getMessage()],
                    $status
                );
            }
        });
    })->create();
