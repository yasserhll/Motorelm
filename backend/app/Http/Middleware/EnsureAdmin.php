<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureAdmin
{
    /**
     * Only 'admin' role accounts may manage other accounts — employees get
     * full operational access but can't create, edit, or delete logins.
     */
    public function handle(Request $request, Closure $next): Response
    {
        if (!$request->user()?->isAdmin()) {
            return response()->json(['message' => "Action réservée aux administrateurs."], 403);
        }

        return $next($request);
    }
}
