<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;

class AuthController extends Controller
{
    /** Session lifetime without any activity (renewed on use). */
    private const TOKEN_DAYS = 30;

    /** Max simultaneous logged-in devices per account. */
    private const MAX_DEVICES = 10;

    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email'    => 'required|email|max:254',
            'password' => 'required|string|min:6|max:128',
        ]);

        if (!Auth::attempt($credentials)) {
            // Generic message — never reveal whether email exists (OWASP A07)
            Log::warning('Failed admin login attempt', [
                'ip'    => $request->ip(),
                'email' => $credentials['email'],
            ]);

            return response()->json(['message' => 'Identifiants incorrects.'], 401);
        }

        $user = Auth::user();

        if (!$user->is_active) {
            Auth::logout();
            Log::warning('Login attempt on deactivated account', ['user_id' => $user->id, 'ip' => $request->ip()]);

            return response()->json(['message' => 'Ce compte a été désactivé.'], 403);
        }

        // One token per device (PC, phone, tablet…) so logging in on one device
        // doesn't log out the others. Clean up expired tokens and keep only the
        // most recent ones to prevent unbounded token accumulation.
        $user->tokens()->where('expires_at', '<', now())->delete();
        $keep = $user->tokens()->latest('id')->take(self::MAX_DEVICES - 1)->pluck('id');
        $user->tokens()->whereNotIn('id', $keep)->delete();

        // Sliding expiry: the session stays open as long as the app is used at
        // least once every TOKEN_DAYS days (each /me call pushes it forward).
        $token = $user->createToken('admin-token', ['*'], now()->addDays(self::TOKEN_DAYS))
            ->plainTextToken;

        Log::info('Admin login successful', ['user_id' => $user->id, 'ip' => $request->ip()]);

        return response()->json([
            'token' => $token,
            'user'  => ['id' => $user->id, 'name' => $user->name, 'email' => $user->email, 'role' => $user->role],
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'Déconnecté avec succès.']);
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user();

        // Renew the token's expiry when it's past the halfway point, so an
        // active user is never logged out (avoids a DB write on every call).
        $token = $user->currentAccessToken();
        if ($token && $token->expires_at && $token->expires_at->lt(now()->addDays(self::TOKEN_DAYS / 2))) {
            $token->forceFill(['expires_at' => now()->addDays(self::TOKEN_DAYS)])->save();
        }

        // Return only safe fields — never leak password hash or tokens
        return response()->json([
            'id'    => $user->id,
            'name'  => $user->name,
            'email' => $user->email,
            'role'  => $user->role,
        ]);
    }
}
