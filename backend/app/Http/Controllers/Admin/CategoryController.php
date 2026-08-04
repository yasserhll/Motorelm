<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Category;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class CategoryController extends Controller
{
    private const ALLOWED_MIMES = 'jpeg,jpg,png,webp';
    private const MAX_IMAGE_KB  = 2048;

    public function index(): JsonResponse
    {
        $categories = Category::withCount('products')->orderBy('order')->get();

        return response()->json($categories);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name'        => 'required|string|max:100',
            'description' => 'nullable|string|max:2000',
            'type'        => 'required|in:electric_motor,regular_motor,electric_scooter,accessory,spare_part',
            'is_active'   => 'boolean',
            'order'       => 'integer|min:0|max:999',
            'image'       => 'nullable|file|mimes:' . self::ALLOWED_MIMES . '|max:' . self::MAX_IMAGE_KB,
        ]);

        $validated['slug'] = Str::slug($validated['name']);

        if ($request->hasFile('image')) {
            $validated['image'] = $this->storeSecureImage($request, 'categories');
        }

        $category = Category::create($validated);

        return response()->json($category, 201);
    }

    public function show(Category $category): JsonResponse
    {
        return response()->json($category->loadCount('products'));
    }

    public function update(Request $request, Category $category): JsonResponse
    {
        $validated = $request->validate([
            'name'        => 'sometimes|string|max:100',
            'description' => 'nullable|string|max:2000',
            'type'        => 'sometimes|in:electric_motor,regular_motor,electric_scooter,accessory,spare_part',
            'is_active'   => 'boolean',
            'order'       => 'integer|min:0|max:999',
            'image'       => 'nullable|file|mimes:' . self::ALLOWED_MIMES . '|max:' . self::MAX_IMAGE_KB,
        ]);

        if (isset($validated['name'])) {
            $validated['slug'] = Str::slug($validated['name']);
        }

        if ($request->hasFile('image')) {
            if ($category->image) {
                Storage::disk('public')->delete($category->image);
            }
            $validated['image'] = $this->storeSecureImage($request, 'categories');
        }

        $category->update($validated);

        return response()->json($category);
    }

    public function destroy(Category $category): JsonResponse
    {
        if ($category->image) {
            Storage::disk('public')->delete($category->image);
        }

        $category->delete();

        return response()->json(['message' => 'Catégorie supprimée.']);
    }

    private function storeSecureImage(Request $request, string $folder): string
    {
        $file      = $request->file('image');
        $extension = strtolower($file->getClientOriginalExtension());

        if (!in_array($extension, ['jpg', 'jpeg', 'png', 'webp'], true)) {
            abort(422, 'Type de fichier non autorisé.');
        }

        $filename = Str::random(40) . '.' . $extension;
        $file->storeAs($folder, $filename, 'public');

        return $folder . '/' . $filename;
    }
}
