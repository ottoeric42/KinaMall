# KINAMALL — FINAL TECHNICAL MIGRATION & ARCHITECTURE REPORT

**Subtitle:** React/Vite SPA to Next.js Architecture Migration  
**Project Name:** KinaMall  
**Repository:** `https://github.com/ottoeric42/KinaMall`  
**Main Branch:** `main`  
**Report Date:** 16 December 2026  
**Document Version:** 1.0  

---

## Table of Contents

1. Executive Summary  
2. Complete Migration History (Phases 1–9)  
3. Final System Architecture  
4. Routing Documentation  
5. SEO Implementation Audit  
6. Security Documentation & Verification  
7. Performance & Progressive Web App (PWA)  
8. Deployment Documentation  
9. Final Audit, Launch Readiness & Recommendations  

---

## 1. Executive Summary

### 1.1 Migration Rationale
KinaMall originally operated as a client-rendered React + Vite Single-Page Application (`src/App.tsx`) backed by an Express API server (`server.ts`) and optional Supabase PostgreSQL storage. In that SPA architecture, public navigation relied on query-parameter and hash-based state (`?store=`, `?product=`, `?page=`), initial HTML responses returned an empty `<div id="root"></div>` shell prior to JavaScript hydration, and metadata for individual products, categories, and independent seller storefronts could not be dynamically server-rendered for search engine crawlers or social link previews.

### 1.2 Why Next.js Was Selected
Next.js (16.5.1, App Router with Turbopack) was chosen because it provides:
- **Path-based SSR routes** (`/`, `/products`, `/product/[slug]`, `/categories`, `/category/[slug]`, `/stores`, `/store/[slug]`) while preserving React 19 UI components (`src/components/*`).
- **Dynamic Server-Side Metadata, Sitemap & Robots** (`generateMetadata`, `app/sitemap.ts`, `app/robots.ts`, `app/manifest.ts`) tied directly to live store and catalog records.
- **Incremental Backend Compatibility**: Next.js fallback rewrites and Vercel serverless routing keep the existing Express `/api/*` surface (`server.ts`, `api/index.ts`) operational without a full API rewrite.
- **Role-Isolated Protection Boundaries**: Server-side session verification in `(dashboard)` layouts/pages evaluates HMAC cookies and Supabase profiles before shipping dashboard HTML.

### 1.3 Intended Improvements vs. Verified Outcome

| Dimension | Intended Improvement | Current Verified Status |
|---|---|---|
| **SEO & Crawlability** | Unique titles, canonicals, JSON-LD, dynamic sitemap, robots directives | **Implemented & Verified** on local `next start` (45 dynamic sitemap URLs; 7 public route types verified with valid JSON-LD and `index, follow`) |
| **Server Rendering** | Full initial HTML for homepage, catalog, category, product, and store pages | **Implemented & Verified** across all public routes and guarded SSR dashboards |
| **Routing & Canonical URLs** | Clean path URLs replacing SPA query params + `www` → apex `308` redirect | **Implemented & Verified** (`/s/:slug` → `/store/:slug`, `www.kinamall.com` → `https://kinamall.com`, 404s on missing slugs) |
| **Security & RBAC** | Server auth gates, ownership checks, CSRF validation, noindex headers on private views | **Implemented & Verified** against Express + Next proxy (local fallback mode); live Supabase RLS JWT enforcement **Not Verified** in sandbox |
| **Performance & PWA** | Font/image optimization, chunk splitting, single Next SW, manifest, offline fallback | **Partially Verified**: build chunks (`1548.6 KB`), local headless Chromium TTFB/LCP/CLS & SW activation verified; live HTTPS Vercel CDN CWV & INP **Not Verified** |

---

## 2. Complete Migration History (Phases 1–9)

> **Accuracy Note on Git History:** The execution container does not include `.git` repository metadata, so branch merge history between `ssr-migration` and `main` on `https://github.com/ottoeric42/KinaMall` is recorded as reported by the project owner and cannot be independently verified via local `git log`. All file paths, routes, builds, and runtime verification statements below reflect the current files on disk.

### Phase 1 — Next.js Foundation
- **Objective:** Establish Next.js App Router side-by-side with Vite/Express without disrupting existing SPA features.
- **Implementation:** Configured `tsconfig.next.json`, `next.config.ts`, `app/layout.tsx`, `app/globals.css`, `app/api/next-health/route.ts`, and npm scripts (`next:dev`, `next:build`, `next:start`, `typecheck:next`).
- **Key Files:** `next.config.ts`, `tsconfig.next.json`, `app/layout.tsx`, `app/globals.css`, `app/api/next-health/route.ts`, `package.json`.
- **Architecture Decision:** Keep `package.json` `"build": "vite build"` intact for local Vite tooling compatibility while using `"next:build"` for Next.js production builds.
- **Verification & Status:** Verified via `next:build` and `GET /api/next-health` (`HTTP 200`); `src/App.tsx` preserved for compatibility.

### Phase 2 — Public Homepage & Shared Website Layout
- **Objective:** Migrate `/` and shared marketplace chrome (header, cart drawer, mobile nav, footer) into Next.js App Router while preserving existing visual design and interactivity.
- **Implementation:** Built `(public)/(marketplace)/layout.tsx`, `PublicMarketplaceShell.tsx`, `MarketplaceContext.tsx`, `MarketplaceFooter.tsx`, `HomeSectionIslands.tsx`, and `app/(public)/(marketplace)/page.tsx` fetching discovery data on the server (`src/lib/server/marketplaceData.ts`).
- **Architecture Decision:** Keep shared presentational components in `src/components/*` framework-agnostic (avoiding `next/image` imports inside shared modules imported by `src/App.tsx`).
- **Verification & Status:** Verified `/` renders server HTML with `Organization` + `WebSite` JSON-LD, interactive islands, and cart drawer state.

### Phase 3 — Product & Category Pages
- **Objective:** Migrate `/products`, `/product/[slug]`, `/categories`, and `/category/[slug]` with SEO metadata, structured data, and 404 boundaries.
- **Implementation:** Created server pages plus `ProductCatalogClient.tsx`, `ProductDetailClient.tsx`, and segment `not-found.tsx` handlers backed by `src/lib/slugs.ts` and `src/lib/server/marketplaceData.ts`.
- **Architecture Decision:** Use `force-dynamic` SSR so price, stock, moderation approval, and active store visibility stay consistent with database state, issuing `notFound()` (`HTTP 404`) for missing or unapproved products.
- **Verification & Status:** Verified `200` on valid slugs, `404` on unknown slugs, `Product` / `CollectionPage` / `ItemList` / `BreadcrumbList` schemas, and `noindex, follow` on filtered query combinations.

### Phase 4 — Public Seller Storefront Migration
- **Objective:** Migrate `/store/[slug]` (path-based storefront URLs) preserving each merchant's published branding, hero banner, navigation, store search, categories, collections, and footer.
- **Implementation:** Created `app/(public)/store/[slug]/page.tsx`, `StorefrontClientBridge.tsx`, and `not-found.tsx` wrapping existing `StorefrontRenderer.tsx` without sharing the marketplace header/footer shell.
- **Architecture Decision:** Strip `draftConfig`, owner identifiers, and verification secrets when mapping public SSR storefront payloads; render storefront-scoped `Store`, `BreadcrumbList`, and `ItemList` schemas.
- **Verification & Status:** Verified `/store/harbor-goods` (`200`), suspended/missing slugs return `404`, and permanent `308` redirects from `/s/:slug` → `/store/:slug`.

### Phase 5 — Seller Dashboard & Store Builder
- **Objective:** Migrate seller management (`/seller`, `/seller/[slug]`, `/seller/store-setup`) and Store Builder (`/builder`, `/builder/[slug]`).
- **Implementation:** Created protected server pages calling `getProtectedSellerDashboardSsrData()`, `getProtectedStoreBuilderSsrData()`, and `getProtectedStoreSetupSsrData()` in `src/lib/server/sellerAuth.ts`, paired with `SellerAuthGate.tsx`, `SellerAccessNotice.tsx`, `SellerWorkspaceBar.tsx`, and client bridges (`SellerDashboardClientBridge.tsx`, `StoreBuilderClientBridge.tsx`, `StoreSetupClientBridge.tsx`).
- **Architecture Decision:** Enforce ownership on both Next SSR (`isTenantOwnedByUser`) and Express APIs (`requireAuth` + seller slug/owner verification).
- **Verification & Status:** Verified unauthenticated gating, cross-seller `403` isolation, and builder draft/publish/discard API preservation.

### Phase 6 — Admin Console Migration
- **Objective:** Migrate `/admin` with platform analytics, moderation, seller verification/status management, user suspension, order updates, and platform config editing.
- **Implementation:** Created `app/(dashboard)/admin/page.tsx`, `src/lib/server/adminAuth.ts`, `AdminAuthGate.tsx`, `AdminAccessNotice.tsx`, and `AdminConsoleClientBridge.tsx`.
- **Architecture Decision:** Minimize PII in initial SSR payloads (`minimizeAdminUserRecord`, `minimizeAdminTenantRecord`, `minimizeAdminOrderRecord`) and gate unauthenticated/non-admin visitors server-side.
- **Verification & Status:** Verified unauthenticated `/api/admin/overview` returns `401`, non-admin role receives forbidden gate in SSR, and admin bootstrap/passcode flow works.

### Phase 7 — Buyer Dashboard, Auth & Account Pages
- **Objective:** Migrate buyer account overview, order tracking, wishlist, delivery addresses, edit profile, and standalone login/register routes.
- **Implementation:** Created `app/(dashboard)/account/page.tsx`, `account/edit/page.tsx`, `login/page.tsx`, `register/page.tsx`, `signup/page.tsx`, `src/lib/server/buyerAuth.ts`, `BuyerAccountClientBridge.tsx`, `EditProfileClientBridge.tsx`, and `BuyerAuthClientPage.tsx`.
- **Architecture Decision:** Support both UUID-backed Supabase Auth profiles (`public.profiles` + `public.addresses`) and fallback server records through unified `getServerAuthenticatedUser()`.
- **Verification & Status:** Verified buyer isolation (`GET /api/orders` returns only authenticated user's orders; cross-buyer access returns 0 foreign records).

### Phase 8 — Full Integration, Routing & Security Audit
- **Objective:** Audit end-to-end routing, error boundaries, and API authorization before production hardening.
- **Implementation:** Added `/search` (`app/(public)/(marketplace)/search/page.tsx`), `/stores` (`app/(public)/(marketplace)/stores/page.tsx`, `StoresDirectoryClient.tsx`), global `app/not-found.tsx` and `app/error.tsx`; hardened `GET /api/orders`, `GET /api/products?includeAll=true`, `POST /api/orders` moderation check, and `StorefrontClientBridge.tsx` session/CSRF headers (`walkthrough.md`).
- **Verification & Status:** Verified 4 security PoC fixes (`401` unauth orders, `403` cross-seller orders, `400` unapproved checkout items, `403` missing CSRF header on cookie mutations), `compile_applet`, `lint_applet`, `typecheck:next`, and `next:build`.

### Phase 9 — Production, Performance, SEO & PWA Readiness
- **Objective:** Prepare production configuration for `kinamall.com` on Vercel, complete SEO/sitemap/robots compliance, eliminate PWA worker conflicts, optimize fonts/images, and collect empirical build/runtime metrics.
- **Implementation:** Added `app/manifest.ts`, `public/sw.js`, `app/offline/page.tsx`, `PwaServiceWorkerRegister.tsx`, `app/robots.ts`, `app/sitemap.ts`; updated `vercel.json`, `next.config.ts`, `proxy.ts`, `app/layout.tsx`, and image sizing across SSR/shared components.
- **Verification & Status:** Verified `compile_applet`, `lint_applet`, `typecheck:next`, `next:build`, HTTP/JSON-LD/header checks across 7 public + 8 private routes, `/sitemap.xml` (45 URLs), `/robots.txt`, `/manifest.webmanifest`, `/sw.js`, `www` → apex `308` redirect, and local headless Chromium CWV + mobile overflow (`0px`) + SW activation (`activated`).

---

## 3. Final System Architecture

### 3.1 Stack Overview
- **UI & SSR Runtime:** Next.js `16.5.1` (App Router, Turbopack), React `19.0.1`, Tailwind CSS `v4` (`@tailwindcss/postcss`, `@tailwindcss/vite`), `lucide-react`, `motion`.
- **Legacy Fallback SPA:** Vite `8.3.0` + `vite-plugin-pwa` (`src/App.tsx`, `vite.config.ts`), retained for standalone Vite compatibility.
- **API Backend:** Express `4.21.2` (`server.ts`), wrapped for Vercel Serverless Functions via `api/index.ts`.
- **Database & Auth SDK:** `@supabase/supabase-js` `2.120.0` (PostgreSQL + Auth + Storage) with automatic fallback to local JSON (`data/kinamall-db.json` or `/tmp/kinamall-db.json` on Vercel) only when Supabase tables/env vars are unconfigured.

### 3.2 Architecture Diagram

```
                        HTTPS Requests (kinamall.com / www.kinamall.com)
                                             |
                                             v
                 +-------------------------------------------------------+
                 |   Vercel Edge / CDN (vercel.json) & proxy.ts          |
                 |  - 308 Redirect: www.kinamall.com -> kinamall.com     |
                 |  - Security Headers (HSTS, XCTO, XFO, Permissions)    |
                 |  - X-Robots-Tag: noindex on /seller,/admin,/account   |
                 +-------------------+-------------------+---------------+
                                     |                   |
           /api/* (except next-health)|                   | Page & Asset Requests
                                     v                   v
      +----------------------------------+   +-----------------------------------+
      | Vercel Function: api/index.ts    |   | Next.js 16.5.1 App Router         |
      | -> Express App (server.ts)       |   |  - Server Components (SSR)        |
      |   - /api/auth/* (HMAC + scrypt)  |   |  - metadata / sitemap / robots    |
      |   - /api/customer/*, /api/orders |   |  - manifest.webmanifest           |
      |   - /api/seller/*, /api/admin/*  |   |  - Static /sw.js + /offline       |
      +-----------------+----------------+   +-----------------+-----------------+
                        |                                      |
                        |        Direct Server Data Read       | (Next fallback /api/*
                        |     (src/lib/server/* -> storeDb)    |  when running standalone)
                        v                                      v
      +--------------------------------------------------------------------------+
      | Data Persistence & Identity Layer (server/storeDb.ts, profilesDb.ts)     |
      |  - Primary: Supabase (PostgreSQL + Auth + RLS + Storage 'profile-avatars')|
      |  - Transitional Fallback: Local JSON (data/kinamall-db.json)            |
      +--------------------------------------------------------------------------+
```

### 3.3 Rendering Strategy & Component Boundaries
- **Server Components (Default):** Route entries (`page.tsx` under `app/(public)` and `app/(dashboard)`) run on the server using `export const dynamic = 'force-dynamic'` (except static `/robots.txt`, `/manifest.webmanifest`, `/offline`, `/_not-found`). They fetch marketplace catalog data (`src/lib/server/marketplaceData.ts`) or validate authenticated sessions and RBAC permissions (`sellerAuth.ts`, `adminAuth.ts`, `buyerAuth.ts`) prior to HTML serialization.
- **Client Components (`'use client'`):** Isolated to interactive leaf islands (`HomeSectionIslands.tsx`, `ProductCatalogClient.tsx`, `ProductDetailClient.tsx`, `StoresDirectoryClient.tsx`, `StorefrontClientBridge.tsx`, `MarketplaceContext.tsx`, `PwaServiceWorkerRegister.tsx`, and `*ClientBridge.tsx` wrappers for dashboards).

### 3.4 Database Schema (`supabase/migrations/001`–`008`)
- `001_initial_kinamall_schema.sql`: `platform_config`, `users`, `seller_tenants`, `products`, `orders`, plus initial RLS policies.
- `002_profiles_supabase_auth.sql`: `public.profiles` (UUID linked 1:1 to `auth.users`), `orders.profile_id`, `handle_new_auth_user()` signup trigger, and `prevent_profile_privilege_escalation()` immutable role trigger.
- `003_replace_25_marketplace_categories.sql`: Standardizes tenant & product taxonomy across 25 KinaMall categories.
- `004_product_discovery_metrics.sql`: Adds `view_count`, `click_count`, `last_engaged_at` and composite discovery indexes on `public.products`.
- `005_seller_verification.sql`: Adds `verified` boolean column and index on `public.seller_tenants`.
- `006_global_search_indexes_and_rls.sql`: GIN full-text search indexes (`idx_seller_tenants_search_fts`, `idx_products_search_fts`), hardened product RLS requiring `status = 'active'` seller, and `public_discover_stores` public-safe SQL view.
- `007_universal_account_multi_store.sql`: Adds `owner_profile_id` FK (`public.profiles`) on `public.seller_tenants` supporting universal multi-store ownership.
- `008_edit_profile_and_addresses.sql`: Extends `public.profiles` (`whatsapp_number`, `avatar_url`, `province`, `town_city`, `street_address`, `preferred_contact_method`, `notification_preferences`), creates `public.addresses` (`1:N` with single-default partial unique index & RLS), and creates private `profile-avatars` storage bucket (`2 MB` limit; PNG/JPEG/WEBP; user-folder RLS).

### 3.5 Express API Architecture (`server.ts`)
Express exposes 52 REST routes grouped across:
- **System & Health:** `/api/health`, `/api/supabase/health`, `/api/tenants/:slug/manifest.webmanifest`
- **Authentication & Claims:** `/api/auth/register`, `/api/auth/resend-verification`, `/api/auth/supabase-session`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`, `/api/tenants/:slug/claim`
- **Buyer Profile, Addresses & Wishlist:** `/api/customer/profile` (`GET`/`PATCH`), `/api/customer/profile/avatar` (`POST`/`DELETE`), `/api/customer/addresses` (`GET`/`POST`/`PATCH`/`DELETE` + `/default`), `/api/customer/orders`, `/api/customer/saved/:productId` (`POST`/`DELETE`)
- **Public Discovery & Checkout:** `/api/tenant/resolve`, `/api/tenants` (`GET`), `/api/tenants/:slug` (`GET`), `/api/public/stores`, `/api/public/search`, `/api/marketplace/discovery`, `/api/products`, `/api/products/:productId/engagement`, `/api/orders` (`GET`/`POST`)
- **Seller Setup, Storefront & Store Builder:** `/api/tenants` (`POST`), `/api/seller/store-setup` (`GET`, `/draft`, `/publish`, `/upload-image`), `/api/uploads/store-assets/:ownerKey/:filename`, `/api/seller/:slug/dashboard`, `/api/tenants/:slug/plan`, `/api/tenants/:slug/theme/draft|publish|discard`, `/api/tenants/:slug/custom-domain`, `/api/tenants/:slug/products`, `/api/seller/:slug/products/:productId` (`PATCH`/`DELETE`), `/api/seller/:slug/orders/:orderId/status`
- **Admin Console:** `/api/admin/auth-status`, `/api/admin/bootstrap`, `/api/admin/login`, `/api/admin/overview`, `/api/admin/sellers/:slug`, `/api/admin/customers/:userId`, `/api/admin/products/:productId/moderation|category|featured`, `/api/admin/orders/:orderId`, `/api/admin/config`

---

## 4. Routing Documentation

### 4.1 App Router Routes
| Route Pattern | Group / Scope | Rendering | Access & Indexing Control |
|---|---|---|---|
| `/` | `(public)/(marketplace)` | Dynamic SSR | Public · `index, follow` |
| `/products` | `(public)/(marketplace)` | Dynamic SSR | Public · `index, follow` (base); `noindex, follow` on filtered/sorted/paginated queries |
| `/product/[slug]` | `(public)/(marketplace)` | Dynamic SSR | Public (`404` if missing/unapproved/inactive store) · `index, follow` |
| `/categories` | `(public)/(marketplace)` | Dynamic SSR | Public (all 25 categories) · `index, follow` |
| `/category/[slug]` | `(public)/(marketplace)` | Dynamic SSR | Public (`404` if unknown) · `index, follow` (base); `noindex, follow` on query filters |
| `/stores` | `(public)/(marketplace)` | Dynamic SSR | Public active published stores · `index, follow` |
| `/search` | `(public)/(marketplace)` | Dynamic SSR | Public search · `noindex, follow` (meta + `X-Robots-Tag`) |
| `/store/[slug]` | `(public)` | Dynamic SSR | Public (`404` if missing/suspended/unpublished) · `index, follow` |
| `/account`, `/account/edit` | `(dashboard)` | Dynamic SSR | Authenticated user (`BuyerAuthClientPage` when signed out) · `noindex, nofollow` + `private, no-store` |
| `/seller`, `/seller/[slug]` | `(dashboard)` | Dynamic SSR | Authenticated owner or admin (`SellerAuthGate` / `SellerAccessNotice`) · `noindex, nofollow` + `private, no-store` |
| `/seller/store-setup` | `(dashboard)` | Dynamic SSR | Authenticated user creating/editing owned store · `noindex, nofollow` + `private, no-store` |
| `/builder`, `/builder/[slug]` | `(dashboard)` | Dynamic SSR | Authenticated owner or admin · `noindex, nofollow` + `private, no-store` |
| `/admin` | `(dashboard)` | Dynamic SSR | Authenticated `admin` role (`AdminAuthGate` / `AdminAccessNotice`) · `noindex, nofollow` + `private, no-store` |
| `/login`, `/register`, `/signup` | `(dashboard)` | Dynamic SSR | Guest entry (redirects signed-in users to `/account` or `next`) · `noindex, nofollow` + `private, no-store` |
| `/offline` | Global Utility | Static | Public PWA fallback · `noindex, nofollow` |
| `/manifest.webmanifest`, `/robots.txt` | Metadata Routes | Static | Public machine-readable PWA/SEO |
| `/sitemap.xml` | Metadata Route | Dynamic SSR | Public XML sitemap (`https://kinamall.com`) |
| `/api/next-health` | Next Route Handler | Dynamic | Internal/health probe JSON |
| `/s/:slug`, `/s/:slug/page/:pageSlug` | Redirect Rule | Edge/Next `308` | Permanent redirect to `/store/:slug` (`?page=:pageSlug`) |

---

## 5. SEO Implementation Audit

- **Metadata & Canonicals (`app/layout.tsx`, per-page `generateMetadata`):** Root `metadataBase` resolves to `https://kinamall.com` (normalizing `www.kinamall.com` to apex `kinamall.com`). Every public indexable page emits a unique `<title>`, `<meta name="description">`, canonical `<link rel="canonical">`, Open Graph (`title`, `description`, `url`, `type`, `locale: 'en_PG'`, `images`), and Twitter summary card metadata.
- **Sitemap & Robots (`app/sitemap.ts`, `app/robots.ts`):** Verified `/robots.txt` (`HTTP 200`) declares `Allow: /`, disallows all private/auth/API/search/offline prefixes, and advertises `Sitemap: https://kinamall.com/sitemap.xml`. Verified `/sitemap.xml` (`HTTP 200`, `application/xml`) dynamically outputs **45 URLs** (4 core routes + 25 categories + 4 published active storefronts + 12 approved active-store products) strictly on `https://kinamall.com`, with zero private, unpublished, or unapproved leaks.
- **Structured Data (JSON-LD):** Verified all `<script type="application/ld+json">` blocks parse with zero errors across live SSR HTML:
  - `/`: `Organization`, `WebSite` (with `SearchAction` → `https://kinamall.com/search?q={search_term_string}`)
  - `/products`, `/categories`, `/stores`: `CollectionPage`, `ItemList`, `BreadcrumbList`
  - `/category/[slug]`: `CollectionPage`, `BreadcrumbList`
  - `/product/[slug]`: `Product`, `BreadcrumbList`
  - `/store/[slug]`: `Store`, `BreadcrumbList`, `ItemList`
- **Indexing Restrictions:** Verified `proxy.ts` enforces `X-Robots-Tag: noindex, nofollow` on `/account`, `/account/edit`, `/seller`, `/admin`, `/builder`, `/login`, `/register`, `/signup`, `/offline` and `X-Robots-Tag: noindex, follow` on `/search`. Filtered/sorted/paginated views on `/products` and `/category/[slug]` also emit `<meta name="robots" content="noindex, follow"/>`.
- **Missing / Incomplete SEO Items:**
  - Category index/detail pages fallback to `/kinamall-symbol.png` for `og:image` rather than bespoke category social banners.
  - No automated search-engine indexing ping webhook triggers on product creation/approval; crawlers rely on dynamic `/sitemap.xml` freshness.
  - Real Google Search Console indexing and rich-result validation remain **Not Verified** until deployed live on `https://kinamall.com`.

---

## 6. Security Documentation & Verification

### 6.1 Identity, Roles & Session Model
- **Supported Roles:** `customer`, `seller`, `admin`.
- **Dual Identity Support:** Supports Supabase Auth (`auth.users` synced via trigger to `public.profiles`) as well as hashed server credentials (`crypto.scrypt` with 16-byte random salt + `crypto.timingSafeEqual`).
- **Session Cookies & Tokens (`server/auth.ts`):** Issues 7-day HMAC-SHA256 signed tokens stored in `HttpOnly` cookie `kinamall_session` (`SameSite=Lax` over HTTP; `SameSite=None; Secure; Partitioned` over HTTPS/production) and accepts explicit `Authorization: Bearer <token>` headers.
- **CSRF Defense:** Cookie-authenticated state mutations require either `X-Requested-With` or verified same-host `Origin`/`Referer` (`isTrustedCookieMutationRequest`), rejecting cross-origin forged mutations with `403`.

### 6.2 Access Controls & Tenant Isolation
- **Seller Ownership:** Mutating seller endpoints (`/api/seller/:slug/*`, `/api/tenants/:slug/*`) and SSR routes (`/seller`, `/seller/[slug]`, `/builder`, `/builder/[slug]`) enforce `isTenantOwnedByUser` (matching `ownerUserId` / `owner_profile_id`, `sellerSlug`, or `admin` role).
- **Admin Isolation:** Admin routes require `role === 'admin'`; first-run bootstrap only succeeds while neither `KINAMALL_ADMIN_PASSCODE` nor `adminCredentialHash` is configured. SSR `adminAuth.ts` strips verification DNS records (`verificationRecord`) and customer contact details from overview DTOs.
- **Buyer Isolation & Upload Safety:** `GET /api/orders`, `GET /api/customer/orders`, and `/api/customer/addresses` scope strictly to the signed-in user ID/email. Avatar uploads enforce MIME allowlists (`PNG`, `JPEG`, `WEBP`), 2 MB caps, and private Supabase bucket storage; local store uploads sanitize paths against traversal (`resolveStoreAssetFilePath`).

### 6.3 PostgreSQL Row Level Security (RLS)
Verified in `supabase/migrations/001`, `002`, `006`, `008`:
- `users`, `orders`, `platform_config`: RLS enabled with explicit `USING (false) WITH CHECK (false)` for `anon`/`authenticated` clients; all writes pass through Express enforcing auth/RBAC via `SUPABASE_SERVICE_ROLE_KEY`.
- `seller_tenants` & `products`: Direct `SELECT` limited to `status = 'active'` storefronts and `moderation_status = 'approved'` products belonging to active storefronts; `public_discover_stores` SQL view omits `owner_user_id`, `draft_config`, `business_info`, and custom domain verification data.
- `profiles`, `addresses`, `storage.objects`: Restricted to `auth.uid() = id` / `user_id` / user folder, backed by `prevent_profile_privilege_escalation()` trigger blocking client updates to `role`, `status`, `email`, or `seller_slug`.

### 6.4 Verified Security Checks & Unverified Items
| Check / Control | Verified Outcome | Status |
|---|---|---|
| `GET /api/orders` unauthenticated | Returns `HTTP 401` | **Verified** |
| Cross-seller order / dashboard isolation | Cross-seller query returns `HTTP 403` (verified in Phase 8 PoC) | **Verified** |
| `GET /api/products?includeAll=true` unauthenticated | Returns 0 unapproved listings | **Verified** |
| `POST /api/orders` moderation check | Rejects unapproved/inactive items with `HTTP 400` (Phase 8 PoC) | **Verified** |
| Cookie mutation with mismatched `Origin` | `POST /api/customer/addresses` blocked with `HTTP 403` | **Verified** |
| `GET /api/admin/overview` unauthenticated | Returns `HTTP 401` | **Verified** |
| Environment secret isolation | `NEXT_PUBLIC_` exposes zero secrets; `SUPABASE_SERVICE_ROLE_KEY` & `SESSION_SECRET` server-only | **Verified** |
| Live Supabase RLS JWT policy execution | Sandbox ran in `fallback_unmigrated` JSON mode without live Supabase DB | **Not Verified** |
| External penetration / rate-limit load testing | No brute-force rate limiter or WAF verified on live endpoints | **Not Verified** |

---

## 7. Performance & Progressive Web App (PWA)

### 7.1 Optimization Controls Implemented
- **Images:** `next.config.ts` enables Next.js image optimization (`formats: ['image/avif', 'image/webp']`); `app/*` routes use `next/image` with explicit dimensions, while shared `src/components/*` apply explicit `width`/`height`, `decoding="async"`, and `loading="lazy"` (`fetchPriority="high"` on product hero & header logo).
- **Fonts:** `app/layout.tsx` self-hosts `Plus_Jakarta_Sans` and `DM_Sans` via `next/font/google` (`display: 'swap'`), paired with Google font CSS links for merchant Store Builder typography pairs.
- **Caching & Splitting:** Edge/Next sets immutable caching on static chunks, `no-cache, no-store, must-revalidate` on `/sw.js`, and `private, no-store` on dashboards/auth/APIs. Turbopack produced **35** `.next/static/chunks` JS/CSS files totaling **1548.6 KB** uncompressed on disk.

### 7.2 Measured Local Production Performance (Headless Chromium on `next start`)
Measured read-only in local container (`1440×900` desktop & `390×844` mobile, `fallback_unmigrated` data mode):

| Route | HTTP Status | SSR HTML Size | Server TTFB | FCP | LCP | CLS |
|---|---|---|---|---|---|---|
| `/` | `200` | `480,131 B` | `339 ms` | `680 ms` | `916 ms` | `0.0004` |
| `/products` | `200` | `132,393 B` | `90 ms` | `348 ms` | `496 ms` | `0` |
| `/category/groceries-and-food` | `200` | `147,728 B` | `30 ms` | `112 ms` | `148 ms` | `0` |
| `/product/mt-wilhelm-...--prod-hh-coffee` | `200` | `115,192 B` | `35 ms` | `144 ms` | `144 ms` | `0` |
| `/store/harbor-goods` | `200` | `57,946 B` | `32 ms` | `168 ms` | `168 ms` | `0` |

- **Mobile Responsiveness (`390×844`):** `overflowPx = 0` on `/`.
- **Console Observation:** Single expected `401 (Unauthorized)` network log on unauthenticated `GET /api/auth/me` session probe; zero React hydration or runtime JS exceptions.
- **Unverified Metrics:** Live production **INP**, CDN edge TTFB across PNG mobile networks, and live Supabase query latency are **Not Verified** until deployed to Vercel Preview/Production.

### 7.3 PWA Verification Results
- **`/manifest.webmanifest`:** `HTTP 200`, valid JSON (`id: "/"`, `short_name: "KinaMall"`, `display: "standalone"`, `theme_color: "#B91C2B"`, 192×192, 512×512, and 512×512 maskable icons all verified `HTTP 200`).
- **Service Worker (`public/sw.js`):** Served `HTTP 200` (`4,459 B`, valid syntax, `no-cache, no-store, must-revalidate`). Headless Chromium confirmed registration reached `swState: "activated"` on `/` with `<link rel="manifest" href="/manifest.webmanifest">`. Safely excludes `/api/*`, `/account`, `/seller`, `/builder`, `/admin`, `/login`, `/register`, `/signup`, and `_rsc` payloads while serving `/offline` (`HTTP 200`, `noindex, nofollow`) when public navigations fail offline.
- **Unverified PWA Aspect:** Live HTTPS `beforeinstallprompt` install dialog & offline airplane-mode browser test on mobile devices remain **Not Verified**.

---

## 8. Deployment Documentation

### 8.1 Platform Configuration (`vercel.json` & Commands)
- **Repository & Branch:** `https://github.com/ottoeric42/KinaMall` (`main`).
- **Vercel Framework Preset:** `"framework": "nextjs"` | **Build Command:** `npm run next:build` (`NODE_ENV=production next build`).
- **API Routing:** `/api` → `/api/index?__path=health`, `/api/((?!next-health$).*)` → `/api/index?__path=$1` (`maxDuration: 30s`).

### 8.2 Required Environment Variable Names (Names Only)
| Variable Name | Scope | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Public / Server | Canonical origin (`https://kinamall.com`) |
| `SESSION_SECRET` | Server-only (Required) | Persistent HMAC-SHA256 cookie signing secret across serverless instances (≥ 32 chars) |
| `SUPABASE_URL` | Server-only (Required) | Supabase PostgreSQL/Auth project HTTPS endpoint |
| `SUPABASE_PUBLISHABLE_KEY` | Server-only (Required) | Supabase client auth/gateway key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only (Required) | Privileged server DB access enforcing RBAC beneath RLS |
| `GEMINI_API_KEY` | Server-only (Optional) | Server-side Gemini capabilities if enabled |
| `KINAMALL_ADMIN_PASSCODE` | Server-only (Optional) | Admin login/bootstrap credential hash |
| `KINAMALL_EXPRESS_ORIGIN` | Server-only (Optional) | Standalone Next → Express proxy URL if not using Vercel `api/index.ts` |

### 8.3 Deployment Readiness Matrix (Configured vs. Tested vs. Still Required)
- **Configured:** `vercel.json`, `api/index.ts`, `next.config.ts`, `proxy.ts`, HSTS + security headers, `www` → apex `308` redirect, dynamic sitemap/robots/manifest/SW.
- **Tested Locally:** `compile_applet`, `lint_applet`, `npm run typecheck:next`, `npm run next:build`, HTTP route/SEO/header/sitemap/CSRF suite, and local headless Chromium CWV/SW activation.
- **Still Required Before Launch:**
  1. Provision all required environment variables (especially `SESSION_SECRET` and Supabase keys) in Vercel Project Settings.
  2. Apply Supabase SQL migrations `001`–`008` in target production database and verify `GET /api/supabase/health` reports `persistenceMode: "supabase"`.
  3. Deploy a Vercel Preview build and validate auth flows, RLS policies, Lighthouse CWV/PWA audits, and image rendering.
  4. Attach apex `kinamall.com` and `www.kinamall.com` in Vercel Domains with DNS (`A`/`CNAME`), verify TLS provisioning, and confirm `308` canonical redirection.

### 8.4 Rollback Procedure
- Maintain zero destructive DB changes on deploy (migrations `001`–`008` are additive/idempotent).
- In Vercel, perform instant rollback to the previous verified production deployment if regressions appear, or temporarily route DNS back to the prior deployment while keeping database schema untouched.

---

## 9. Final Audit, Launch Readiness & Recommendations

### 9.1 Final Assessment
> **Assessment: Option A — Ready for Preview Deployment (Not Yet Ready for Production Launch)**

**Supporting Evidence:**
1. All TypeScript (`tsc --noEmit`, `tsc -p tsconfig.next.json --noEmit`), Vite (`vite build`), and Next.js production builds (`next build` covering 26 routes) pass with zero errors, and local SSR/SEO/sitemap/CSRF/header checks plus headless Chromium TTFB/LCP/CLS/SW checks passed.
2. However, production launch requires resolving three verified gaps first: (a) local tests executed in `fallback_unmigrated` JSON mode rather than against live Supabase PostgreSQL + applied migrations `001`–`008` + live RLS; (b) `SESSION_SECRET` must be set in Vercel so serverless Lambdas do not fall back to per-instance ephemeral secrets; and (c) real HTTPS preview Lighthouse (`INP`, mobile `LCP`, PWA installability) and end-to-end authenticated mutations on Vercel remain unverified.

### 9.2 Known Risks & Remaining Technical Issues
1. **Persistence Fallback Risk:** Missing Supabase env vars or unapplied tables silently trigger `fallback_unmigrated` mode (storing ephemeral `/tmp/kinamall-db.json` on Vercel). Startup health monitoring (`GET /api/health` / `GET /api/supabase/health`) must verify `"supabase"` mode prior to production cutover.
2. **Legacy Vite API Payload Parity:** `GET /api/tenants` still returns `draftConfig` for legacy SPA compatibility; while Next SSR storefronts strip `draftConfig` and `/api/tenants/:slug/claim` remains legacy-compatible (6-char password minimum), deprecating unused SPA fallback paths after preview sign-off will shrink attack surface.
3. **Ephemeral Auth Secret Risk:** `server/auth.ts` uses an in-memory random secret if `SESSION_SECRET` (<16 chars or unset) is missing, which breaks sessions across stateless serverless containers.
4. **Dev Tooling Advisory:** `walkthrough.md` notes 4 moderate advisories inside `vite-plugin-pwa` build-time dependencies (0 advisories reported in production Next.js or Express runtime dependencies).
5. **Rate Limiting:** Public auth, checkout, and claim endpoints lack edge/API rate-limiting middleware against automated credential stuffing.

### 9.3 Recommended Next Priorities & Production Launch Checklist
1. **Before Preview Sign-Off:** Apply migrations `001`–`008` in Supabase → Configure Vercel Preview env vars (`SESSION_SECRET`, `SUPABASE_*`, `NEXT_PUBLIC_SITE_URL`) → Deploy Preview → Verify `/api/supabase/health` (`schemaStatus.ready: true`) → Run full buyer/seller/store-builder/admin/order tests + Lighthouse Mobile/Desktop & PWA install audit.
2. **Before Custom Domain Cutover (`kinamall.com`):** Bind `kinamall.com` & `www.kinamall.com` on Vercel → Confirm valid SSL/TLS + `308` redirect → Add API rate limiting on `/api/auth/*` and `/api/orders` → Restrict or retire legacy `GET /api/tenants` draft exposure once SPA fallback is retired.
3. **Post-Launch Operations:** Submit `https://kinamall.com/sitemap.xml` in Google Search Console, monitor Vercel serverless logs and Supabase auth/error metrics, and validate CrUX Core Web Vitals after initial traffic.
