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
    /** Products visible to the public: available AND in an active category. */
    private function visible()
    {
        return Product::with('category')
            ->where('is_available', true)
            ->whereHas('category', fn($q) => $q->where('is_active', true));
    }

    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'search'        => 'nullable|string|max:100',
            'category'      => 'nullable|integer|min:1',
            'category_id'   => 'nullable|integer|min:1',
            'category_type' => 'nullable|in:electric_motor,regular_motor,electric_scooter,accessory,spare_part',
            'featured'      => 'nullable|boolean',
            'sort'          => 'nullable|in:featured,recent,price_asc,price_desc,name',
            'page'          => 'nullable|integer|min:1|max:1000',
            'per_page'      => 'nullable|integer|min:1|max:48',
        ]);

        $categoryId = $request->integer('category') ?: $request->integer('category_id');

        $query = $this->visible()
            ->when($categoryId, fn($q) => $q->where('category_id', $categoryId))
            ->when($request->filled('category_type'), fn($q) => $q->whereHas('category', fn($c) => $c->where('type', $request->category_type)))
            ->when($request->boolean('featured'), fn($q) => $q->where('is_featured', true))
            ->when($request->filled('search'), function ($q) use ($request) {
                $term = '%' . $request->search . '%';
                $q->where(function ($q) use ($term) {
                    $q->where('name', 'like', $term)
                        ->orWhere('brand', 'like', $term)
                        ->orWhere('model', 'like', $term)
                        ->orWhere('description', 'like', $term);
                });
            });

        match ($request->input('sort', 'featured')) {
            'recent'     => $query->orderByDesc('created_at'),
            'price_asc'  => $query->orderBy('price'),
            'price_desc' => $query->orderByDesc('price'),
            'name'       => $query->orderBy('name'),
            default      => $query->orderByDesc('is_featured')->orderByDesc('created_at'),
        };
        $query->orderByDesc('id');

        return response()->json($query->paginate($request->integer('per_page', 12)));
    }

    public function show(string $slug): JsonResponse
    {
        return response()->json($this->visible()->where('slug', $slug)->firstOrFail());
    }

    public function featured(): JsonResponse
    {
        $products = $this->visible()
            ->where('is_featured', true)
            ->orderByDesc('created_at')
            ->take(8)
            ->get();

        return response()->json($products);
    }

    public function quote(string $slug): Response
    {
        $product = $this->visible()->where('slug', $slug)->firstOrFail();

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
