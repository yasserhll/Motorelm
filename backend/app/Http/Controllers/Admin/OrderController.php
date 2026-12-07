<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Order;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class OrderController extends Controller
{
    // NOTE: the offline mode re-implements these filters client-side
    // (frontend/src/lib/offline/queries.ts → queryOrders) — keep both in sync.
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'search'   => 'nullable|string|max:100',
            'status'   => ['nullable', Rule::in(Order::STATUSES)],
            'page'     => 'nullable|integer|min:1|max:1000',
            'per_page' => 'nullable|integer|min:1|max:1000',
        ]);

        $orders = Order::with('items')
            ->when($request->filled('search'), function ($q) use ($request) {
                $term = '%' . $request->search . '%';
                $q->where(function ($q) use ($term) {
                    $q->where('reference', 'like', $term)
                        ->orWhere('customer_name', 'like', $term)
                        ->orWhere('customer_phone', 'like', $term)
                        ->orWhere('customer_email', 'like', $term);
                });
            })
            ->when($request->filled('status'), fn($q) => $q->where('status', $request->status))
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate($request->integer('per_page', 15));

        return response()->json($orders);
    }

    public function show(Order $order): JsonResponse
    {
        return response()->json($order->load('items'));
    }

    /** Status change (adjusts stock, see Order::changeStatus) and internal notes. */
    public function update(Request $request, Order $order): JsonResponse
    {
        $validated = $request->validate([
            'status'      => ['sometimes', Rule::in(Order::STATUSES)],
            'admin_notes' => 'nullable|string|max:2000',
        ]);

        if (array_key_exists('admin_notes', $validated)) {
            $order->admin_notes = $validated['admin_notes'];
            $order->save();
        }
        if (isset($validated['status']) && $validated['status'] !== $order->status) {
            $order->changeStatus($validated['status']);
        }

        return response()->json($order->fresh('items'));
    }

    public function destroy(Order $order): JsonResponse
    {
        // Give stock back if the order had taken it
        if ($order->stock_applied) {
            $order->changeStatus('cancelled');
        }
        $order->delete();

        return response()->json(['message' => 'Commande supprimée.']);
    }
}
