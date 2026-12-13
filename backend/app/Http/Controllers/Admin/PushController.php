<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\PushSubscription;
use App\Services\AdminPush;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Web Push subscriptions of the logged-in staff member's devices. */
class PushController extends Controller
{
    public function key(): JsonResponse
    {
        return response()->json(['public_key' => config('services.webpush.public_key')]);
    }

    public function subscribe(Request $request): JsonResponse
    {
        $data = $request->validate([
            'endpoint' => 'required|url:https|max:2000',
            'keys.p256dh' => 'required|string|max:255',
            'keys.auth' => 'required|string|max:255',
        ]);

        // One row per device; re-subscribing from another account moves it.
        PushSubscription::updateOrCreate(
            ['endpoint_hash' => PushSubscription::hashEndpoint($data['endpoint'])],
            [
                'user_id' => $request->user()->id,
                'endpoint' => $data['endpoint'],
                'public_key' => $data['keys']['p256dh'],
                'auth_token' => $data['keys']['auth'],
                'user_agent' => substr((string) $request->userAgent(), 0, 255),
            ],
        );

        return response()->json(['message' => 'Notifications activées sur cet appareil.'], 201);
    }

    public function unsubscribe(Request $request): JsonResponse
    {
        $data = $request->validate(['endpoint' => 'required|string|max:2000']);
        PushSubscription::where('endpoint_hash', PushSubscription::hashEndpoint($data['endpoint']))
            ->where('user_id', $request->user()->id)
            ->delete();

        return response()->json(['message' => 'Notifications désactivées sur cet appareil.']);
    }

    /** Sends a test notification to all of the current user's devices. */
    public function test(Request $request): JsonResponse
    {
        $r = AdminPush::send([
            'title' => 'MOTORELM — test',
            'body' => 'Les notifications fonctionnent sur cet appareil.',
            'url' => '/admin/dashboard',
            'tag' => 'test',
        ], $request->user()->id);

        return response()->json(['message' => "Notification envoyée à {$r['sent']} appareil(s).", ...$r]);
    }
}
