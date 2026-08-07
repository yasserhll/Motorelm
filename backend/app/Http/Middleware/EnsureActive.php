<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureActive
{
    /**
     * A deactivated employee's existing token must stop working immediately,
     * not just at their next login — revoke it the moment it's used.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && !$user->is_active) {
            $user->currentAccessToken()?->delete();

            return response()->json(['message' => 'Ce compte a été désactivé.'], 403);
        }

        return $next($request);
    }
}
