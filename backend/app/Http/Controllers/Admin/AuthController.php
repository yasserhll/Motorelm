<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;

class AuthController extends Controller
{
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

        // Revoke previous tokens to prevent token accumulation (session fixation)
        $user->tokens()->delete();

        // Token expires in 8 hours — limits exposure window if stolen
        $token = $user->createToken('admin-token', ['*'], now()->addHours(8))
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

        // Return only safe fields — never leak password hash or tokens
        return response()->json([
            'id'    => $user->id,
            'name'  => $user->name,
            'email' => $user->email,
            'role'  => $user->role,
        ]);
    }
}
