<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;

/**
 * Receives errors that happen in visitors' / staff browsers (JS crashes,
 * failed requests, failed uploads) and writes them to storage/logs/errors-*.log
 * next to the server errors. Public, throttled, sizes capped.
 */
class ClientErrorController extends Controller
{
    public function store(Request $request): Response
    {
        $data = $request->validate([
            'message' => 'required|string|max:1000',
            'kind'    => 'nullable|string|max:40',
            'url'     => 'nullable|string|max:500',
            'source'  => 'nullable|string|max:300',
            'stack'   => 'nullable|string|max:3000',
            'detail'  => 'nullable|string|max:1000',
            'build'   => 'nullable|string|max:40',
        ]);

        Log::channel('errors')->error('[navigateur] '.($data['kind'] ?? 'erreur').': '.$data['message'], [
            'page' => $data['url'] ?? null,
            'source' => $data['source'] ?? null,
            'detail' => $data['detail'] ?? null,
            'stack' => isset($data['stack']) ? array_slice(explode("\n", $data['stack']), 0, 8) : null,
            'build' => $data['build'] ?? null,
            'user_id' => $request->user('sanctum')?->id,
            'ip' => $request->ip(),
            'user_agent' => substr((string) $request->userAgent(), 0, 200),
        ]);

        return response()->noContent();
    }
}
