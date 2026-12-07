<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class UserController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'search' => 'nullable|string|max:100',
            'page'     => 'nullable|integer|min:1|max:1000',
            'per_page' => 'nullable|integer|min:1|max:1000',
        ]);

        $users = User::query()
            ->when($request->search, function ($q) use ($request) {
                $term = '%' . $request->search . '%';
                $q->where(function ($q) use ($term) {
                    $q->where('name', 'like', $term)->orWhere('email', 'like', $term);
                });
            })
            ->orderBy('name')
            ->orderBy('id')
            ->paginate($request->integer('per_page', 15));

        return response()->json($users);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name'     => 'required|string|max:150',
            'email'    => 'required|email|max:254|unique:users,email',
            'password' => 'required|string|min:8|max:128',
            'role'     => ['required', Rule::in(['admin', 'employee'])],
        ]);

        $user = User::create([
            'name'     => $validated['name'],
            'email'    => $validated['email'],
            'password' => Hash::make($validated['password']),
            'role'     => $validated['role'],
        ]);

        return response()->json($user, 201);
    }

    public function update(Request $request, User $user): JsonResponse
    {
        $validated = $request->validate([
            'name'     => 'sometimes|string|max:150',
            'email'    => ['sometimes', 'email', 'max:254', Rule::unique('users', 'email')->ignore($user->id)],
            'password' => 'nullable|string|min:8|max:128',
            'role'     => ['sometimes', Rule::in(['admin', 'employee'])],
            'is_active'=> 'sometimes|boolean',
        ]);

        // Prevent the last admin from being demoted or locked out of their own store
        if ($user->isAdmin() && $user->id === $request->user()->id) {
            if (isset($validated['role']) && $validated['role'] !== 'admin') {
                return response()->json(['message' => 'Vous ne pouvez pas retirer votre propre rôle administrateur.'], 422);
            }
            if (array_key_exists('is_active', $validated) && !$validated['is_active']) {
                return response()->json(['message' => 'Vous ne pouvez pas désactiver votre propre compte.'], 422);
            }
        }

        if (isset($validated['role']) && $validated['role'] !== 'admin' && $this->isLastAdmin($user)) {
            return response()->json(['message' => 'Impossible de retirer le dernier administrateur.'], 422);
        }

        if (array_key_exists('is_active', $validated) && !$validated['is_active'] && $user->isAdmin() && $this->isLastAdmin($user)) {
            return response()->json(['message' => 'Impossible de désactiver le dernier administrateur.'], 422);
        }

        $passwordChanged = !empty($validated['password']);
        if ($passwordChanged) {
            $validated['password'] = Hash::make($validated['password']);
        } else {
            unset($validated['password']);
        }

        $user->update($validated);

        // New password → log the account out everywhere (except the device
        // making the change, when users edit their own account).
        if ($passwordChanged) {
            $current = $request->user()->currentAccessToken();
            $user->tokens()
                ->when($user->id === $request->user()->id && $current, fn($q) => $q->where('id', '!=', $current->id))
                ->delete();
        }

        return response()->json($user);
    }

    public function destroy(Request $request, User $user): JsonResponse
    {
        if ($user->id === $request->user()->id) {
            return response()->json(['message' => 'Vous ne pouvez pas supprimer votre propre compte.'], 422);
        }

        if ($user->isAdmin() && $this->isLastAdmin($user)) {
            return response()->json(['message' => 'Impossible de supprimer le dernier administrateur.'], 422);
        }

        $user->tokens()->delete();
        $user->delete();

        return response()->json(['message' => 'Compte supprimé.']);
    }

    private function isLastAdmin(User $user): bool
    {
        // Only *active* admins count: a deactivated admin can't log in to manage accounts
        return User::where('role', 'admin')->where('is_active', true)->where('id', '!=', $user->id)->doesntExist();
    }
}
