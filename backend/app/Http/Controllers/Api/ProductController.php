<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProductController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Product::with('category')->where('is_available', true);

        if ($request->category_id) {
            $query->where('category_id', $request->category_id);
        }

        if ($request->category_type) {
            $query->whereHas('category', fn($q) => $q->where('type', $request->category_type));
        }

        if ($request->featured) {
            $query->where('is_featured', true);
        }

        if ($request->search) {
            $query->where(function ($q) use ($request) {
                $q->where('name', 'like', "%{$request->search}%")
                  ->orWhere('brand', 'like', "%{$request->search}%")
                  ->orWhere('description', 'like', "%{$request->search}%");
            });
        }

        $products = $query->orderByDesc('is_featured')->orderByDesc('created_at')
            ->paginate($request->per_page ?? 12);

        return response()->json($products);
    }

    public function show(string $slug): JsonResponse
    {
        $product = Product::with('category')
            ->where('slug', $slug)
            ->where('is_available', true)
            ->firstOrFail();

        return response()->json($product);
    }

    public function featured(): JsonResponse
    {
        $products = Product::with('category')
            ->where('is_featured', true)
            ->where('is_available', true)
            ->take(8)
            ->get();

        return response()->json($products);
    }
}
