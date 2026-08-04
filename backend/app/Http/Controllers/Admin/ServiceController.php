<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Service;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ServiceController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(Service::orderBy('order')->get());
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title'       => 'required|string|max:150',
            'description' => 'required|string',
            'icon'        => 'nullable|string|max:50',
            'is_active'   => 'boolean',
            'order'       => 'integer|min:0',
        ]);

        $service = Service::create($validated);

        return response()->json($service, 201);
    }

    public function show(Service $service): JsonResponse
    {
        return response()->json($service);
    }

    public function update(Request $request, Service $service): JsonResponse
    {
        $validated = $request->validate([
            'title'       => 'sometimes|string|max:150',
            'description' => 'sometimes|string',
            'icon'        => 'nullable|string|max:50',
            'is_active'   => 'boolean',
            'order'       => 'integer|min:0',
        ]);

        $service->update($validated);

        return response()->json($service);
    }

    public function destroy(Service $service): JsonResponse
    {
        $service->delete();

        return response()->json(['message' => 'Service supprimé.']);
    }
}
