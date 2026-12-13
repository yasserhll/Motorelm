# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

MOTORELM is a showroom site for a motorcycle / e-scooter dealer in Ben Guerir, Morocco. It has a public catalogue (products, services, contact form, downloadable PDF quotes) and a staff back-office (products, categories, services, warranties, contact messages, user accounts). It is two separate apps:

- `backend/`: Laravel 12 (PHP 8.2+) JSON API with Sanctum token auth. Uses SQLite by default (`.env.example`), DomPDF for quotes, and Intervention Image.
- `frontend/`: React 19 + TypeScript + Vite 8 SPA with Tailwind v4, react-router v7, react-hook-form, axios and lucide-react.

All user-facing text and API messages are in **French**. Keep new strings in French.

## Commands

Backend (run from `backend/`):
```
composer setup              # first-time: install, copy .env, key:generate, migrate, npm build
php artisan migrate --seed  # seeds admin@motorelm.ma / motorelm2024, categories, products, services
php artisan storage:link    # required so uploaded images are served at /storage
php artisan serve           # API on http://localhost:8000 (the frontend proxy expects this port)
composer test               # config:clear + full PHPUnit suite
php artisan test --filter=SomeTest   # single test
vendor/bin/pint             # PHP formatter
```

Frontend (run from `frontend/`):
```
npm run dev      # Vite dev server on :5173; proxies /api and /storage to localhost:8000
npm run build    # tsc -b && vite build (type errors fail the build)
npm run preview  # serves dist/ with the same proxy — needed to test the PWA / service worker
npm run lint     # oxlint (.oxlintrc.json)
```
The service worker is only registered in production builds; in dev, `main.tsx` unregisters any existing one (it would otherwise serve stale files). Don't run `dev` and `preview` on the same port at once (one can bind IPv4 and the other IPv6 `::1`).
The frontend has no test runner. The backend tests in `tests/` are still only the Laravel example tests.

## Architecture

**API surface** (`backend/routes/api.php`, prefixed with `/api`):
- `/api/v1/*`: public, read-only endpoints. They are rate-limited (60/min overall, with tighter limits on `/contact` and on the `/products/{slug}/devis` PDF route) and handled by `App\Http\Controllers\Api\*`. Every `throttle:` needs its own third argument (a prefix, e.g. `throttle:5,10,contact`): without one, Laravel keys all anonymous limits on the same `domain|ip` counter, so browsing the catalogue would use up the contact/login/order quotas (tested in `tests/Feature/RateLimitTest.php`). Public queries always filter on `is_available` / `is_active`. Slug route params are regex-constrained.
- `/api/admin/*`: handled by `App\Http\Controllers\Admin\*` behind `auth:sanctum` + `active` + `idempotent`. The `/users` resource also requires the `admin` middleware.
- `Middleware\Idempotency`: write requests carrying an `Idempotency-Key` header are applied once; replays return the stored response (cache store, 72h). The offline sync relies on this to retry safely on weak connections.
- The `Api` and `Admin` folders contain controllers with the same names (e.g. two `ProductController`s). `api.php` imports the admin ones with `Admin…Controller` aliases.

**Roles**: `users.role` is `admin` or `employee`. Employees get full operational access. Only admins manage accounts: this is enforced by `EnsureAdmin` on the backend and by `AdminOnlyRoute` in `frontend/src/App.tsx`. `EnsureActive` deletes the current token of a deactivated user on that user's next request.

**Global API middleware** (`bootstrap/app.php`):
- `SecurityHeaders` sets security headers on every API response.
- `SanitizeInput` runs `strip_tags` on every string input except `password`, `password_confirmation` and `specifications`. Any new field that must keep `<`/`>` characters has to be added to its `$except` list. It intentionally does not HTML-encode, because React escapes output.
- In production, JSON exceptions are masked: 5xx errors return a generic French message.

**Auth flow**: the session persists. The token and user live in `localStorage` (`lib/http.ts` → `session`), so the PWA reopens already logged in, even offline. Tokens are per device (up to 10) and expire after 30 days of inactivity: `AuthController::me` extends a token once it is past half its life. `lib/http.ts` holds the axios instance; on a real 401 it clears the session and redirects to `/admin/login?expired=1`. `isNetworkError()` tells "server unreachable" apart from real API errors. Every endpoint goes through `publicApi` / `adminApi` in `lib/api.ts`. Add new endpoints there.

**Offline mode (admin)**, `src/lib/offline/`:
- `engine.ts`: reads go to the network first (9 s timeout). If the server is unreachable, or if any writes are still pending, the result is computed from a local snapshot of all admin data stored in IndexedDB, with the pending ops overlaid. Writes go straight to the server when the queue is empty. On a network failure they are stored in an outbox, files included, and replayed in order when the connection returns (ping every 15 s, `online` event). Records created offline get negative temp ids, remapped through `idmap` (including `product_id`/`category_id` fields). Ops the server rejects are moved to "failed" and shown in `SyncPanel` for retry or discard. User-account writes are `onlineOnly`, so passwords are never stored on the device.
- `queries.ts` re-implements the server's list filters, sorting, pagination and dashboard stats, so the app behaves identically offline. **Any change to a filter in `Admin\*Controller::index` or `DashboardController::stats` must be mirrored there.** The same applies to `LOW_STOCK_THRESHOLD` and `EXPIRING_SOON_DAYS`, which mirror constants on the `Product` and `Warranty` models.
- Pages call `useDataRefresh(fetchFn)` to refetch after a sync, and show `<PendingBadge show={item._pending} />` on records that haven't been sent yet.
- PWA: `public/manifest.webmanifest`, `public/sw.js` and `public/icons/` (generated from `favicon.png`). The SW caches the app shell, `/assets/*`, `/storage/*` images and the public `/api/v1/*` responses. It never caches `/api/admin/*`. Cache lookups use `ignoreVary` (otherwise module scripts never match offline). Bump `VERSION` in `sw.js` to purge old caches.

**Admin list filters live in the URL** (`?stock=low`, `?status=expiring`, `?filter=unread`, `?id=12`, `?new=1`). This is what makes the dashboard cards and the PWA shortcuts deep-link into pre-filtered lists.

**File uploads**: admin product and category images are sent as `FormData`. Updates are sent as `POST` with `?_method=PUT`, because PHP can't parse multipart PUT bodies. Controllers whitelist the extensions jpg/jpeg/png/webp, cap uploads at 2 MB and store files on the `public` disk under random 40-character names. In the admin, photos are resized and compressed in the browser when they are picked (`lib/imageCompress.ts`: max 1920 px, WebP, or JPEG as a fallback), so phone photos stay under the 2 MB API limit. Use it for any new image field. Product galleries are updated by passing `remove_images[]` (stored paths) plus new `images[]`. Models return **relative** `/storage/...` URLs (`image_url`, `image_urls`), never absolute `asset()` URLs, so images still load when the site is opened from another device on the LAN through the Vite proxy.

**Orders (cash on delivery)**:
- The public cart lives in `contexts/CartContext.tsx` and is stored in localStorage. `pages/Cart.tsx` handles the cart, checkout and confirmation steps.
- `POST /api/v1/orders` (`Api\OrderController`) recomputes prices, availability and stock from the DB. It never trusts the client cart. The route is `throttle:10,10,orders` + `idempotent`, and the client sends a stable `Idempotency-Key` per checkout.
- Admin: `Admin\OrderController` and `pages/admin/Orders.tsx`. `Order::changeStatus()` subtracts stock when the order enters `confirmed`/`shipped`/`delivered` and gives it back on `pending`/`cancelled`/delete. `stock_applied` guarantees this happens exactly once.
- The status list lives in `Order::STATUSES` and is mirrored in `src/lib/orders.ts`.
- `order_items` snapshots the name and price, so deleting a product keeps the order history.
- Tests: `tests/Feature/OrderTest.php`.

Product photos are shown with `object-fit: contain` everywhere (product photos must never be cropped). Only the decorative showroom photo uses `cover`.

**Data-safety rules (tested in `tests/Feature/CatalogSafetyTest.php`)**:
- A product that has warranties, or a category that has products, can't be deleted (422 with a French message), because the DB cascades would wipe customer data. Mark it unavailable or inactive instead.
- `remove_images[]` can only delete files from the product's own gallery. `clear_specifications=1` empties the specifications.
- The public catalogue, the quote PDF and checkout only expose products that are `is_available` AND in an active category.
- Validation messages are in French (`APP_LOCALE=fr`, `lang/fr/validation.php`). Give any new field a French name in its `attributes` array.
- Browsers compile HTML `pattern` attributes with the regex `v` flag, so `( ) .` inside `[...]` must be escaped.

**Model conventions worth knowing**:
- `Product` slugs get a random suffix (`Str::slug(name)-random8`). `specifications` is a JSON key→value array. `discount_percent` is computed from `original_price`.
- `Warranty.status` (`active` / `expired` / `voided`) is a computed accessor that compares the end date with the start of today. The void fields are deliberately left out of `$fillable` and change only through the `void` / `restore` endpoints. The relation is named `voidedByUser` rather than `voidedBy` so that it doesn't serialize over the `voided_by` FK column.
- The PDF quote (`Api\ProductController::quote`) renders `resources/views/pdf/devis.blade.php`. The company address, phone and email are hard-coded in that controller.

**Frontend styling**: Tailwind v4 is loaded through `@import "tailwindcss"` in `src/index.css`, but most components rely heavily on inline `style={{...}}` built from the CSS variables defined there (`--deep`, `--surface`, `--lift`, `--border`, `--accent`, `--text`, `--dim`, `--muted`). The theme is dark with a green accent. Follow that token approach rather than hard-coding colors. `@tanstack/react-query` is installed but unused: pages fetch with `useEffect` + `adminApi`. Responsive admin conventions: tables are `hidden md:block`, with a `md:hidden flex flex-col` card list for phones. Never put an inline `display` on an element that uses responsive `hidden` classes, because the inline style wins. Modals use `admin-modal-overlay` / `admin-modal` (bottom sheet on phones), and icon buttons use `icon-btn` (touch-sized).

**Images**: the site uses optimized WebP files (`src/assets/logo.webp`, `store-1536.webp` / `store-800.webp` served via `srcSet`). The heavy originals live in `frontend/assets-src/`, which is not bundled; its README explains how to re-export them. Don't import the originals directly.

**CORS**: `config/cors.php` allows only `localhost:5173` and `localhost:3000`. In development the Vite proxy makes requests same-origin, so CORS only matters if the frontend is served from somewhere else.
