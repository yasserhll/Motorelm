<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\AdminPush;
use App\Models\Order;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class OrderController extends Controller
{
    /**
     * Public checkout (cash on delivery). Prices and availability always come
     * from the database — never from the client's cart.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'customer_name'    => 'required|string|min:3|max:150',
            'customer_phone'   => ['required', 'string', 'min:8', 'max:20', 'regex:/^[0-9+\s\-().]+$/'],
            'customer_email'   => ['required', 'email:rfc', 'max:150'],
            'customer_address' => 'required|string|min:5|max:500',
            'customer_city'    => 'nullable|string|max:100',
            'notes'            => 'nullable|string|max:1000',
            'items'            => 'required|array|min:1|max:50',
            'items.*.product_id' => 'required|integer|distinct',
            'items.*.quantity'   => 'required|integer|min:1|max:99',
            // Honeypot — bots fill this, humans leave it empty
            'website'          => 'prohibited',
        ], [
            'customer_name.required'    => 'Veuillez indiquer votre nom complet.',
            'customer_phone.required'   => 'Veuillez indiquer votre numéro de téléphone.',
            'customer_phone.regex'      => 'Numéro de téléphone invalide.',
            'customer_phone.min'        => 'Numéro de téléphone trop court.',
            'customer_email.required'   => 'Veuillez indiquer votre adresse email.',
            'customer_email.email'      => 'Adresse email invalide.',
            'customer_address.required' => 'Veuillez indiquer votre adresse de livraison.',
            'items.required'            => 'Votre panier est vide.',
        ]);

        $order = DB::transaction(function () use ($validated) {
            $quantities = collect($validated['items'])->pluck('quantity', 'product_id');
            $products = Product::with('category')->whereIn('id', $quantities->keys())->lockForUpdate()->get()->keyBy('id');

            $errors = [];
            foreach ($quantities as $id => $qty) {
                $product = $products->get($id);
                // Same visibility rule as the public catalogue: available AND in an active category
                if (!$product || !$product->is_available || !$product->category?->is_active) {
                    $errors[] = 'Un produit de votre panier n\'est plus disponible.';
                } elseif ($product->stock < $qty) {
                    $errors[] = $product->stock > 0
                        ? "Stock insuffisant pour « {$product->name} » (disponible : {$product->stock})."
                        : "« {$product->name} » est en rupture de stock.";
                }
            }
            if ($errors) {
                throw ValidationException::withMessages(['items' => array_values(array_unique($errors))]);
            }

            $total = 0;
            $lines = [];
            foreach ($quantities as $id => $qty) {
                $product = $products->get($id);
                $lineTotal = round((float) $product->price * $qty, 2);
                $total += $lineTotal;
                $lines[] = [
                    'product_id'   => $product->id,
                    'product_name' => $product->name,
                    'unit_price'   => $product->price,
                    'quantity'     => $qty,
                    'line_total'   => $lineTotal,
                ];
            }

            $order = Order::create([
                'reference'        => Order::newReference(),
                'customer_name'    => strip_tags($validated['customer_name']),
                'customer_phone'   => $validated['customer_phone'],
                'customer_email'   => $validated['customer_email'],
                'customer_address' => strip_tags($validated['customer_address']),
                'customer_city'    => isset($validated['customer_city']) ? strip_tags($validated['customer_city']) : null,
                'notes'            => isset($validated['notes']) ? strip_tags($validated['notes']) : null,
                'status'           => 'pending',
                'total'            => $total,
            ]);
            $order->items()->createMany($lines);

            return $order;
        });

        // Instant notification to staff devices, sent after the response
        dispatch(fn () => AdminPush::newOrder($order))->afterResponse();

        // Only what the confirmation screen needs (no internal fields)
        return response()->json([
            'message'   => 'Votre commande a bien été enregistrée. Nous vous appellerons pour confirmer la livraison.',
            'reference' => $order->reference,
            'total'     => $order->total,
            'items'     => $order->items()->get(['product_name', 'unit_price', 'quantity', 'line_total']),
        ], 201);
    }
}
