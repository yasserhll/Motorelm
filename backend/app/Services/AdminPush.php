<?php

namespace App\Services;

use App\Models\ContactMessage;
use App\Models\Order;
use App\Models\PushSubscription;
use Illuminate\Support\Facades\Log;
use Minishlink\WebPush\Subscription;
use Minishlink\WebPush\WebPush;
use Throwable;

/**
 * Sends Web Push notifications to every device of every active staff account
 * (admin + employee) when a customer places an order or sends a message.
 * Called with dispatch(...)->afterResponse(): the customer never waits for it.
 */
class AdminPush
{
    public static function newOrder(Order $order): void
    {
        $total = number_format((float) $order->total, 0, ',', ' ').' MAD';
        $city = $order->customer_city ? " ({$order->customer_city})" : '';
        self::send([
            'title' => 'Nouvelle commande',
            'body' => "{$order->reference} · {$order->customer_name}{$city} · {$total}",
            'url' => "/admin/orders?id={$order->id}",
            'tag' => "order-{$order->id}",
        ]);
    }

    public static function newMessage(ContactMessage $message): void
    {
        self::send([
            'title' => 'Nouveau message',
            'body' => "{$message->name} · {$message->subject}",
            'url' => "/admin/messages?id={$message->id}",
            'tag' => "message-{$message->id}",
        ]);
    }

    /** @return array{sent:int, removed:int, failed:int} */
    public static function send(array $payload, ?int $onlyUserId = null): array
    {
        $result = ['sent' => 0, 'removed' => 0, 'failed' => 0];
        $config = config('services.webpush');
        if (empty($config['public_key']) || empty($config['private_key'])) {
            return $result;
        }

        $subs = PushSubscription::query()
            ->whereHas('user', fn ($q) => $q->where('is_active', true))
            ->when($onlyUserId, fn ($q) => $q->where('user_id', $onlyUserId))
            ->get();
        if ($subs->isEmpty()) {
            return $result;
        }

        try {
            $webPush = new WebPush(
                ['VAPID' => [
                    'subject' => $config['subject'],
                    'publicKey' => $config['public_key'],
                    'privateKey' => $config['private_key'],
                ]],
                // high urgency = delivered immediately, even to phones in power saving
                ['TTL' => 86400, 'urgency' => 'high', 'topic' => substr(preg_replace('/[^A-Za-z0-9_-]/', '', $payload['tag'] ?? 'motorelm'), 0, 32)],
                10,
            );
            $byEndpoint = [];
            $json = json_encode($payload, JSON_UNESCAPED_UNICODE);
            foreach ($subs as $sub) {
                $byEndpoint[$sub->endpoint] = $sub;
                $webPush->queueNotification(Subscription::create([
                    'endpoint' => $sub->endpoint,
                    'publicKey' => $sub->public_key,
                    'authToken' => $sub->auth_token,
                    'contentEncoding' => 'aes128gcm',
                ]), $json);
            }

            foreach ($webPush->flush() as $report) {
                $sub = $byEndpoint[$report->getEndpoint()] ?? null;
                if ($report->isSuccess()) {
                    $result['sent']++;
                    $sub?->forceFill(['last_success_at' => now()])->save();
                } elseif ($report->isSubscriptionExpired()) {
                    // 404/410: app uninstalled or permission revoked on that device
                    $result['removed']++;
                    $sub?->delete();
                } else {
                    $result['failed']++;
                    Log::warning('Web Push failed', ['reason' => $report->getReason()]);
                }
            }
        } catch (Throwable $e) {
            Log::error('Web Push error: '.$e->getMessage());
        }

        return $result;
    }
}
