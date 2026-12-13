<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use Illuminate\Http\Response;

/**
 * sitemap.xml for search engines: public pages + every product that the
 * public catalogue exposes (available AND in an active category).
 * Served at https://motorelm.com/sitemap.xml (Nginx maps it here).
 */
class SitemapController extends Controller
{
    private const ORIGIN = 'https://motorelm.com';

    public function index(): Response
    {
        $urls = [
            ['/', null, 'daily', '1.0'],
            ['/products', null, 'daily', '0.9'],
            ['/services', null, 'monthly', '0.7'],
            ['/about', null, 'monthly', '0.6'],
            ['/contact', null, 'monthly', '0.7'],
        ];

        Product::query()
            ->where('is_available', true)
            ->whereHas('category', fn ($q) => $q->where('is_active', true))
            ->orderByDesc('updated_at')
            ->limit(5000)
            ->get(['slug', 'updated_at'])
            ->each(function ($p) use (&$urls) {
                $urls[] = ['/products/'.$p->slug, $p->updated_at?->toAtomString(), 'weekly', '0.8'];
            });

        $xml = '<?xml version="1.0" encoding="UTF-8"?>'."\n"
            .'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'."\n";
        foreach ($urls as [$path, $lastmod, $freq, $prio]) {
            $xml .= '  <url><loc>'.htmlspecialchars(self::ORIGIN.$path, ENT_XML1).'</loc>'
                .($lastmod ? "<lastmod>{$lastmod}</lastmod>" : '')
                ."<changefreq>{$freq}</changefreq><priority>{$prio}</priority></url>\n";
        }
        $xml .= "</urlset>\n";

        return response($xml, 200, [
            'Content-Type' => 'application/xml; charset=UTF-8',
            'Cache-Control' => 'public, max-age=3600',
        ]);
    }
}
