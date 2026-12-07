<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

/**
 * Makes write requests safe to retry.
 *
 * On a weak connection the server can receive and apply a request while the
 * response never reaches the device. The offline-capable admin app then
 * replays the same request with the same `Idempotency-Key` header — this
 * middleware returns the stored response instead of applying it twice
 * (e.g. creating the same product two times).
 */
class Idempotency
{
    private const TTL_HOURS = 72;

    public function handle(Request $request, Closure $next): Response
    {
        if ($request->isMethodSafe()) {
            return $next($request);
        }

        $key = (string) $request->header('Idempotency-Key', '');
        if (!preg_match('/^[A-Za-z0-9\-]{16,100}$/', $key)) {
            return $next($request);
        }

        // Scoped per user so one account can never read another's responses
        $cacheKey = 'idempotency:' . ($request->user()?->id ?? 'guest') . ':' . $key;

        if ($stored = Cache::get($cacheKey)) {
            return response($stored['body'], $stored['status'], [
                'Content-Type'        => 'application/json',
                'Idempotent-Replayed' => 'true',
            ]);
        }

        // Same request arriving twice concurrently (retry while the first is
        // still running) → ask the client to retry shortly.
        $lock = Cache::lock($cacheKey . ':lock', 120);
        if (!$lock->get()) {
            return response()->json(['message' => 'Requête déjà en cours de traitement.'], 409);
        }

        try {
            $response = $next($request);

            if ($response->isSuccessful()) {
                Cache::put($cacheKey, [
                    'status' => $response->getStatusCode(),
                    'body'   => $response->getContent(),
                ], now()->addHours(self::TTL_HOURS));
            }

            return $response;
        } finally {
            $lock->release();
        }
    }
}
