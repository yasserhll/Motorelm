<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Warranty;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WarrantyController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'search' => 'nullable|string|max:100',
            'status'   => 'nullable|in:active,expiring,expired,voided',
            'page'     => 'nullable|integer|min:1|max:1000',
            'per_page' => 'nullable|integer|min:1|max:1000',
        ]);

        $warranties = Warranty::with('product', 'voidedByUser')
            ->when($request->search, function ($q) use ($request) {
                $term = '%' . $request->search . '%';
                $q->where(function ($q) use ($term) {
                    $q->where('client_name', 'like', $term)
                        ->orWhere('reference', 'like', $term)
                        ->orWhere('chassis_number', 'like', $term);
                });
            })
            ->when($request->status === 'active', fn($q) => $q->where('is_voided', false)->where('warranty_end_date', '>=', now()->startOfDay()))
            // "Expire bientôt": still valid, but ends within the next 30 days
            ->when($request->status === 'expiring', fn($q) => $q->where('is_voided', false)
                ->where('warranty_end_date', '>=', now()->startOfDay())
                ->where('warranty_end_date', '<=', now()->startOfDay()->addDays(Warranty::EXPIRING_SOON_DAYS)))
            ->when($request->status === 'expired', fn($q) => $q->where('is_voided', false)->where('warranty_end_date', '<', now()->startOfDay()))
            ->when($request->status === 'voided', fn($q) => $q->where('is_voided', true))
            ->orderByDesc('warranty_end_date')
            ->orderByDesc('id')
            ->paginate($request->integer('per_page', 15));

        return response()->json($warranties);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'product_id'           => 'required|integer|exists:products,id',
            'client_name'          => 'required|string|max:150',
            'client_phone'         => 'nullable|string|max:30',
            'reference'            => 'required|string|max:100',
            'chassis_number'       => 'required|string|max:100',
            'warranty_start_date'  => 'required|date',
            'warranty_end_date'    => 'required|date|after_or_equal:warranty_start_date',
            'notes'                => 'nullable|string|max:2000',
        ]);

        $warranty = Warranty::create($validated);

        return response()->json($warranty->load('product'), 201);
    }

    public function show(Warranty $warranty): JsonResponse
    {
        return response()->json($warranty->load('product.category', 'voidedByUser'));
    }

    public function update(Request $request, Warranty $warranty): JsonResponse
    {
        $validated = $request->validate([
            'product_id'           => 'sometimes|integer|exists:products,id',
            'client_name'          => 'sometimes|string|max:150',
            'client_phone'         => 'nullable|string|max:30',
            'reference'            => 'sometimes|string|max:100',
            'chassis_number'       => 'sometimes|string|max:100',
            'warranty_start_date'  => 'sometimes|date',
            'warranty_end_date'    => 'sometimes|date|after_or_equal:warranty_start_date',
            'notes'                => 'nullable|string|max:2000',
        ]);

        $warranty->update($validated);

        return response()->json($warranty->load('product'));
    }

    public function destroy(Warranty $warranty): JsonResponse
    {
        $warranty->delete();

        return response()->json(['message' => 'Garantie supprimée.']);
    }

    /**
     * Void a warranty — e.g. the client had the product opened/repaired by an
     * unauthorized workshop instead of MOTORELM or its parent company, which
     * invalidates the guarantee regardless of the end date.
     */
    public function void(Request $request, Warranty $warranty): JsonResponse
    {
        $validated = $request->validate([
            'reason' => 'required|string|max:1000',
        ]);

        // forceFill(): these columns are deliberately excluded from $fillable
        // so the generic update() endpoint can't mass-assign them — this is
        // the one controlled path allowed to set them.
        $warranty->forceFill([
            'is_voided'     => true,
            'voided_reason' => $validated['reason'],
            'voided_at'     => now(),
            'voided_by'     => $request->user()->id,
        ])->save();

        return response()->json($warranty->load('product', 'voidedByUser'));
    }

    /** Undo an accidental void — restores the warranty to its date-based status. */
    public function restore(Warranty $warranty): JsonResponse
    {
        $warranty->forceFill([
            'is_voided'     => false,
            'voided_reason' => null,
            'voided_at'     => null,
            'voided_by'     => null,
        ])->save();

        return response()->json($warranty->load('product'));
    }
}
