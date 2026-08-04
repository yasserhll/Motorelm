<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\ContactMessage;
use App\Models\Product;
use App\Models\Service;
use Illuminate\Http\JsonResponse;

class DashboardController extends Controller
{
    public function stats(): JsonResponse
    {
        return response()->json([
            'products'         => Product::count(),
            'categories'       => Category::count(),
            'services'         => Service::count(),
            'messages'         => ContactMessage::count(),
            'unread_messages'  => ContactMessage::where('is_read', false)->count(),
            'featured_products'=> Product::where('is_featured', true)->count(),
            'recent_messages'  => ContactMessage::latest()->take(5)->get(),
        ]);
    }
}
