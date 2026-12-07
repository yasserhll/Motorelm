<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\ContactMessage;
use App\Models\Order;
use App\Models\Product;
use App\Models\Service;
use App\Models\User;
use App\Models\Warranty;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    // NOTE: the offline mode computes these same figures from its local copy
    // (frontend/src/lib/offline/queries.ts → computeStats) — keep both in sync.
    public function stats(Request $request): JsonResponse
    {
        $today = now()->startOfDay();

        return response()->json([
            'products'             => Product::count(),
            'featured_products'    => Product::where('is_featured', true)->count(),
            'unavailable_products' => Product::where('is_available', false)->count(),
            'out_of_stock'         => Product::where('stock', '<=', 0)->count(),
            'low_stock'            => Product::whereBetween('stock', [1, Product::LOW_STOCK_THRESHOLD])->count(),
            'categories'           => Category::count(),
            'services'             => Service::count(),
            'warranties'           => Warranty::count(),
            'warranties_active'    => Warranty::where('is_voided', false)->where('warranty_end_date', '>=', $today)->count(),
            'warranties_expiring'  => Warranty::where('is_voided', false)
                ->where('warranty_end_date', '>=', $today)
                ->where('warranty_end_date', '<=', $today->copy()->addDays(Warranty::EXPIRING_SOON_DAYS))
                ->count(),
            'orders'               => Order::count(),
            'orders_pending'       => Order::where('status', 'pending')->count(),
            'orders_in_progress'   => Order::whereIn('status', ['confirmed', 'shipped'])->count(),
            'messages'             => ContactMessage::count(),
            'unread_messages'      => ContactMessage::where('is_read', false)->count(),
            'users'                => $request->user()->isAdmin() ? User::count() : null,
            'recent_messages'      => ContactMessage::latest()->latest('id')->take(5)->get(),
            'recent_orders'        => Order::latest()->latest('id')->take(5)->get(),
        ]);
    }
}
