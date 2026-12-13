<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Each throttle must have its own counter: without a prefix, Laravel keys every
 * anonymous limit on "domain|ip", so browsing the catalogue used up the
 * contact / login / order / quote quotas.
 */
class RateLimitTest extends TestCase
{
    use RefreshDatabase;

    public function test_browsing_does_not_consume_the_stricter_limits(): void
    {
        for ($i = 0; $i < 25; $i++) {
            $this->getJson('/api/v1/products')->assertOk();
        }

        // Invalid payloads: a 422/401 proves the request got past the throttle.
        $this->postJson('/api/v1/contact', [])->assertStatus(422);
        $this->postJson('/api/v1/orders', [])->assertStatus(422);
        $this->postJson('/api/admin/login', ['email' => 'x@x.ma', 'password' => 'faux'])
            ->assertStatus(422);
        $this->getJson('/api/v1/products/inexistant/devis')->assertNotFound();
    }

    public function test_contact_limit_still_applies(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/v1/contact', [])->assertStatus(422);
        }

        $this->postJson('/api/v1/contact', [])->assertStatus(429);
    }
}
