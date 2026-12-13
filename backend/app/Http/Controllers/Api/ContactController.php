<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ContactMessage;
use App\Services\AdminPush;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ContactController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name'    => 'required|string|max:100',
            'email'   => ['required', 'email:rfc', 'max:150'],
            'phone'   => ['nullable', 'string', 'max:20', 'regex:/^[0-9+\s\-().]*$/'],
            'subject' => 'required|string|max:200',
            'message' => 'required|string|min:10|max:2000',
            // Honeypot — bots fill this, humans leave it empty
            'website' => 'prohibited',
        ]);

        // Strip any residual HTML from free-text fields (defence in depth after SanitizeInput)
        $validated['name']    = strip_tags($validated['name']);
        $validated['subject'] = strip_tags($validated['subject']);
        $validated['message'] = strip_tags($validated['message']);

        $message = ContactMessage::create($validated);

        // Instant notification to staff devices, sent after the response
        dispatch(fn () => AdminPush::newMessage($message))->afterResponse();

        // Never return the stored record — prevents data exfiltration confirmation
        return response()->json(['message' => 'Votre message a bien été envoyé. Nous vous répondrons rapidement.'], 201);
    }
}
