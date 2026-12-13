<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ContactMessage;
use App\Models\Order;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Live admin notifications. The admin panel polls this every few seconds:
 * it is cheap (indexed id lookups + two counts) and returns only the orders
 * and messages created after the ids the client already knows.
 */
class NotificationController extends Controller
{
    private const MAX_ITEMS = 10;

    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'after_order'   => 'nullable|integer|min:0',
            'after_message' => 'nullable|integer|min:0',
        ]);

        $afterOrder = $request->integer('after_order');
        $afterMessage = $request->integer('after_message');

        return response()->json([
            'latest_order_id'   => (int) Order::max('id'),
            'latest_message_id' => (int) ContactMessage::max('id'),
            'orders_pending'    => Order::where('status', 'pending')->count(),
            'unread_messages'   => ContactMessage::where('is_read', false)->count(),
            // Only when the client sends a baseline: the first call just sets it.
            'new_orders' => $request->has('after_order')
                ? Order::where('id', '>', $afterOrder)->orderBy('id')->take(self::MAX_ITEMS)
                    ->get(['id', 'reference', 'customer_name', 'customer_city', 'total', 'created_at'])
                : [],
            'new_messages' => $request->has('after_message')
                ? ContactMessage::where('id', '>', $afterMessage)->orderBy('id')->take(self::MAX_ITEMS)
                    ->get(['id', 'name', 'subject', 'created_at'])
                : [],
        ])->header('Cache-Control', 'no-store');
    }
}
