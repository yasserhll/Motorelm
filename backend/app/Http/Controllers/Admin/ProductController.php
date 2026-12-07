<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ProductController extends Controller
{
    /** Allowed MIME types for uploaded images — whitelist approach */
    private const ALLOWED_MIMES = 'jpeg,jpg,png,webp';
    private const MAX_IMAGE_KB   = 2048;

    public function index(Request $request): JsonResponse
    {
        // Validate query params to prevent injection via search.
        // NOTE: the offline mode re-implements these exact filters client-side
        // (frontend/src/lib/offline/queries.ts) — keep both in sync.
        $request->validate([
            'search'      => 'nullable|string|max:100',
            'category_id' => 'nullable|integer',
            'status'      => 'nullable|in:available,unavailable',
            'featured'    => 'nullable|boolean',
            'electric'    => 'nullable|boolean',
            'stock'       => 'nullable|in:out,low,in',
            'price_min'   => 'nullable|numeric|min:0',
            'price_max'   => 'nullable|numeric|min:0',
            'sort'        => 'nullable|in:recent,oldest,price_asc,price_desc,name,stock_asc,stock_desc',
            'page'        => 'nullable|integer|min:1|max:1000',
            'per_page'    => 'nullable|integer|min:1|max:1000',
        ]);

        $query = Product::with('category')
            ->when($request->filled('search'), function ($q) use ($request) {
                $term = '%' . $request->search . '%';
                $q->where(function ($q) use ($term) {
                    $q->where('name', 'like', $term)
                        ->orWhere('brand', 'like', $term)
                        ->orWhere('model', 'like', $term);
                });
            })
            ->when($request->filled('category_id'), fn($q) => $q->where('category_id', $request->integer('category_id')))
            ->when($request->status === 'available', fn($q) => $q->where('is_available', true))
            ->when($request->status === 'unavailable', fn($q) => $q->where('is_available', false))
            ->when($request->filled('featured'), fn($q) => $q->where('is_featured', $request->boolean('featured')))
            ->when($request->filled('electric'), fn($q) => $q->where('is_electric', $request->boolean('electric')))
            ->when($request->stock === 'out', fn($q) => $q->where('stock', '<=', 0))
            ->when($request->stock === 'low', fn($q) => $q->whereBetween('stock', [1, Product::LOW_STOCK_THRESHOLD]))
            ->when($request->stock === 'in', fn($q) => $q->where('stock', '>', 0))
            ->when($request->filled('price_min'), fn($q) => $q->where('price', '>=', $request->price_min))
            ->when($request->filled('price_max'), fn($q) => $q->where('price', '<=', $request->price_max));

        match ($request->input('sort', 'recent')) {
            'oldest'     => $query->orderBy('created_at')->orderBy('id'),
            'price_asc'  => $query->orderBy('price')->orderByDesc('id'),
            'price_desc' => $query->orderByDesc('price')->orderByDesc('id'),
            'name'       => $query->orderBy('name')->orderByDesc('id'),
            'stock_asc'  => $query->orderBy('stock')->orderByDesc('id'),
            'stock_desc' => $query->orderByDesc('stock')->orderByDesc('id'),
            default      => $query->orderByDesc('created_at')->orderByDesc('id'),
        };

        return response()->json($query->paginate($request->integer('per_page', 15)));
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'category_id'    => 'required|integer|exists:categories,id',
            'name'           => 'required|string|max:200',
            'description'    => 'nullable|string|max:5000',
            'price'          => 'required|numeric|min:0|max:9999999',
            'original_price' => 'nullable|numeric|min:0|max:9999999',
            'brand'          => 'nullable|string|max:100',
            'model'          => 'nullable|string|max:100',
            'year'           => 'nullable|integer|min:1990|max:2030',
            'is_electric'    => 'boolean',
            'is_featured'    => 'boolean',
            'is_available'   => 'boolean',
            'stock'          => 'integer|min:0|max:99999',
            'specifications' => 'nullable|array|max:20',
            'specifications.*' => 'nullable|string|max:200',
            'image'          => 'nullable|file|mimes:' . self::ALLOWED_MIMES . '|max:' . self::MAX_IMAGE_KB,
            'images'         => 'nullable|array|max:10',
            'images.*'       => 'file|mimes:' . self::ALLOWED_MIMES . '|max:' . self::MAX_IMAGE_KB,
        ]);

        $validated['slug'] = Str::slug($validated['name']) . '-' . Str::lower(Str::random(8));

        if ($request->hasFile('image')) {
            $validated['image'] = $this->storeSecureImage($request->file('image'), 'products');
        }

        if ($request->hasFile('images')) {
            $validated['images'] = collect($request->file('images'))
                ->map(fn($file) => $this->storeSecureImage($file, 'products'))
                ->all();
        }

        $product = Product::create($validated);

        return response()->json($product->load('category'), 201);
    }

    public function show(Product $product): JsonResponse
    {
        return response()->json($product->load('category'));
    }

    public function update(Request $request, Product $product): JsonResponse
    {
        $validated = $request->validate([
            'category_id'    => 'sometimes|integer|exists:categories,id',
            'name'           => 'sometimes|string|max:200',
            'description'    => 'nullable|string|max:5000',
            'price'          => 'sometimes|numeric|min:0|max:9999999',
            'original_price' => 'nullable|numeric|min:0|max:9999999',
            'brand'          => 'nullable|string|max:100',
            'model'          => 'nullable|string|max:100',
            'year'           => 'nullable|integer|min:1990|max:2030',
            'is_electric'    => 'boolean',
            'is_featured'    => 'boolean',
            'is_available'   => 'boolean',
            'stock'          => 'integer|min:0|max:99999',
            'specifications' => 'nullable|array|max:20',
            'specifications.*' => 'nullable|string|max:200',
            'image'          => 'nullable|file|mimes:' . self::ALLOWED_MIMES . '|max:' . self::MAX_IMAGE_KB,
            'images'         => 'nullable|array|max:10',
            'images.*'       => 'file|mimes:' . self::ALLOWED_MIMES . '|max:' . self::MAX_IMAGE_KB,
            'remove_images'  => 'nullable|array',
            'remove_images.*' => 'string',
            // Sent when every specification was removed in the form (an empty
            // list can't be expressed in multipart/form-data)
            'clear_specifications' => 'nullable|boolean',
        ]);

        if ($request->boolean('clear_specifications') && !isset($validated['specifications'])) {
            $validated['specifications'] = null;
        }
        unset($validated['clear_specifications']);

        if ($request->hasFile('image')) {
            if ($product->image) {
                Storage::disk('public')->delete($product->image);
            }
            $validated['image'] = $this->storeSecureImage($request->file('image'), 'products');
        }

        // Gallery: start from current set, drop any the admin asked to remove,
        // then append newly uploaded files.
        $gallery = collect($product->images ?? []);

        if ($request->filled('remove_images')) {
            // Only files that really belong to this product's gallery can be
            // deleted — never an arbitrary path sent by the client.
            $toRemove = collect($request->input('remove_images'))->intersect($gallery);
            $toRemove->each(fn($path) => Storage::disk('public')->delete($path));
            $gallery = $gallery->reject(fn($path) => $toRemove->contains($path));
        }
        unset($validated['remove_images']);

        if ($request->hasFile('images')) {
            $gallery = $gallery->concat(
                collect($request->file('images'))->map(fn($file) => $this->storeSecureImage($file, 'products'))
            );
        }

        $validated['images'] = $gallery->values()->all();

        $product->update($validated);

        return response()->json($product->load('category'));
    }

    public function destroy(Product $product): JsonResponse
    {
        // Deleting a product would cascade-delete its customers' warranties:
        // refuse, and suggest hiding it instead.
        $warranties = $product->warranties()->count();
        if ($warranties > 0) {
            return response()->json([
                'message' => "Impossible de supprimer « {$product->name} » : {$warranties} garantie(s) client y sont liées. "
                    . 'Rendez-le plutôt « Indisponible » pour le masquer du site.',
            ], 422);
        }

        if ($product->image) {
            Storage::disk('public')->delete($product->image);
        }

        foreach ($product->images ?? [] as $path) {
            Storage::disk('public')->delete($path);
        }

        $product->delete();

        return response()->json(['message' => 'Produit supprimé.']);
    }

    /**
     * Store an uploaded image with a randomised filename to prevent
     * path traversal and filename-based attacks.
     */
    private function storeSecureImage(\Illuminate\Http\UploadedFile $file, string $folder): string
    {
        $extension = strtolower($file->getClientOriginalExtension());

        // Double-check extension against whitelist (defence in depth)
        if (!in_array($extension, ['jpg', 'jpeg', 'png', 'webp'], true)) {
            abort(422, 'Type de fichier non autorisé.');
        }

        // Random filename — prevents enumeration and path traversal
        $filename = Str::random(40) . '.' . $extension;

        $file->storeAs($folder, $filename, 'public');

        return $folder . '/' . $filename;
    }
}
