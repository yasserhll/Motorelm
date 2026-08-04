<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Strips dangerous HTML/JS from string inputs before they reach controllers.
 * Protects against: Stored XSS, HTML injection.
 * Files and arrays are left untouched.
 */
class SanitizeInput
{
    /** Fields that must never be stripped (contain intentional special chars) */
    private array $except = ['password', 'password_confirmation', 'specifications'];

    public function handle(Request $request, Closure $next): Response
    {
        $input = $request->except($this->except);
        $clean = $this->sanitize($input);

        // Merge cleaned data back, keeping excepted fields untouched
        $request->merge($clean);

        return $next($request);
    }

    private function sanitize(mixed $value): mixed
    {
        if (is_string($value)) {
            // Strip HTML/script tags — the React frontend never uses
            // dangerouslySetInnerHTML, so its default text-escaping is the
            // only rendering path and already neutralises any output XSS.
            // (We intentionally do NOT htmlspecialchars-encode here: doing
            // so would double-encode entities, since React would render the
            // literal "&#039;" instead of decoding it back to an apostrophe.)
            $value = strip_tags($value);
            // Remove null bytes (path traversal / injection vector)
            $value = str_replace("\0", '', $value);
            // Trim excessive whitespace
            return trim($value);
        }

        if (is_array($value)) {
            return array_map([$this, 'sanitize'], $value);
        }

        return $value;
    }
}
