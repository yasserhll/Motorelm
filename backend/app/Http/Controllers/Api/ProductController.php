<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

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

    public function quote(string $slug): Response
    {
        $product = Product::with('category')
            ->where('slug', $slug)
            ->where('is_available', true)
            ->firstOrFail();

        $validityDays = 15;

        $pdf = Pdf::loadView('pdf.devis', [
            'product'      => $product,
            'logoPath'     => public_path('images/logo.png'),
            'quoteNumber'  => 'DEV-' . now()->format('Ymd') . '-' . str_pad((string) $product->id, 4, '0', STR_PAD_LEFT),
            'date'         => now()->format('d/m/Y'),
            'validUntil'   => now()->addDays($validityDays)->format('d/m/Y'),
            'validityDays' => $validityDays,
            'company'      => [
                'address' => 'N17, Av. Bir Anzarane, Hay Riad 1, Ben Guerir 43150, Maroc',
                'phone'   => '+212 617 001 149',
                'email'   => 'contact@motorelm.ma',
            ],
        ])->setPaper('a4', 'portrait');

        $filename = 'devis-' . $product->slug . '.pdf';

        return $pdf->download($filename);
    }
}
