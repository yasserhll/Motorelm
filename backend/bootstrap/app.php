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
        // Every reported server error also goes to storage/logs/errors-*.log (with request context)
        $exceptions->report(function (\Throwable $e) {
            try {
                $req = app()->runningInConsole() ? null : request();
                \Illuminate\Support\Facades\Log::channel('errors')->error('[serveur] '.class_basename($e).': '.$e->getMessage(), [
                    'url' => $req ? $req->method().' '.$req->getRequestUri() : 'console',
                    'user_id' => $req?->user()?->id,
                    'ip' => $req?->ip(),
                    'file' => str_replace(base_path().'/', '', $e->getFile()).':'.$e->getLine(),
                    'trace' => collect($e->getTrace())->take(6)->map(fn ($f) => str_replace(base_path().'/', '', ($f['file'] ?? '?')).':'.($f['line'] ?? '?'))->all(),
                ]);
            } catch (\Throwable) {
                // never let logging break the response
            }
        });

        // Mask all unhandled exceptions in production — never leak stack traces (OWASP A05)
        $exceptions->render(function (\Throwable $e, \Illuminate\Http\Request $request) {
            if ($request->expectsJson() && config('app.env') === 'production') {
                // Exceptions that carry a client-facing status but no getStatusCode():
                // let Laravel render them (401, 403, 404, 422 with field errors).
                if ($e instanceof \Illuminate\Validation\ValidationException
                    || $e instanceof \Illuminate\Auth\AuthenticationException
                    || $e instanceof \Illuminate\Auth\Access\AuthorizationException) {
                    return null;
                }
                if ($e instanceof \Illuminate\Database\Eloquent\ModelNotFoundException
                    || $e->getPrevious() instanceof \Illuminate\Database\Eloquent\ModelNotFoundException) {
                    return response()->json(['message' => 'Ressource introuvable.'], 404);
                }
                $status = method_exists($e, 'getStatusCode') ? $e->getStatusCode() : 500;
                return response()->json(
                    ['message' => $status >= 500 ? 'Une erreur interne est survenue.' : $e->getMessage()],
                    $status
                );
            }
        });
    })->create();
