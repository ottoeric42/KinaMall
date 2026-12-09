-- KinaMall Multi-Tenant Marketplace & Independent Storefront Schema
-- Safe, idempotent PostgreSQL migration with Row Level Security (RLS)

-- 1. Platform Configuration & Admin Credential Hash
CREATE TABLE IF NOT EXISTS public.platform_config (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  commission_rate_pct NUMERIC(5, 2) NOT NULL DEFAULT 5.00,
  free_delivery_threshold_pgk NUMERIC(12, 2) NOT NULL DEFAULT 300.00,
  allow_new_seller_registration BOOLEAN NOT NULL DEFAULT TRUE,
  featured_headline TEXT NOT NULL DEFAULT 'Buy • Sell • Support PNG',
  admin_credential_hash TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Application Users (Customers, Sellers, Admins)
CREATE TABLE IF NOT EXISTS public.users (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('customer', 'seller', 'admin')),
  seller_slug TEXT,
  default_address JSONB NOT NULL DEFAULT '{}'::jsonb,
  saved_product_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON public.users (email);
CREATE INDEX IF NOT EXISTS idx_users_seller_slug ON public.users (seller_slug);

-- 3. Multi-Tenant Seller Storefronts
CREATE TABLE IF NOT EXISTS public.seller_tenants (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  location TEXT NOT NULL,
  plan TEXT NOT NULL CHECK (plan IN ('starter', 'growth', 'enterprise')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  owner_user_id TEXT REFERENCES public.users (id) ON DELETE SET NULL,
  description TEXT NOT NULL DEFAULT '',
  business_info JSONB NOT NULL DEFAULT '{}'::jsonb,
  published_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  draft_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  has_unpublished_changes BOOLEAN NOT NULL DEFAULT FALSE,
  custom_domain JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_seller_tenants_slug ON public.seller_tenants (slug);
CREATE INDEX IF NOT EXISTS idx_seller_tenants_status ON public.seller_tenants (status);

-- 4. Marketplace & Storefront Products
CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY,
  seller_id TEXT NOT NULL REFERENCES public.seller_tenants (id) ON DELETE CASCADE,
  seller_slug TEXT NOT NULL,
  seller_name TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  marketplace_category TEXT NOT NULL,
  price NUMERIC(12, 2) NOT NULL CHECK (price >= 0),
  unit_label TEXT,
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  sku TEXT NOT NULL,
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  moderation_status TEXT NOT NULL DEFAULT 'approved' CHECK (moderation_status IN ('approved', 'pending', 'flagged')),
  rating NUMERIC(3, 2) NOT NULL DEFAULT 5.00,
  review_count INTEGER NOT NULL DEFAULT 0,
  image_url TEXT,
  visual_variant TEXT NOT NULL DEFAULT 'object',
  accent_hex TEXT NOT NULL DEFAULT '#B91C2B',
  description TEXT NOT NULL DEFAULT '',
  specs JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_seller_id ON public.products (seller_id);
CREATE INDEX IF NOT EXISTS idx_products_seller_slug ON public.products (seller_slug);
CREATE INDEX IF NOT EXISTS idx_products_marketplace_cat ON public.products (marketplace_category);
CREATE INDEX IF NOT EXISTS idx_products_moderation ON public.products (moderation_status);

-- 5. Unified Multi-Seller Orders
CREATE TABLE IF NOT EXISTS public.orders (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  customer_id TEXT REFERENCES public.users (id) ON DELETE SET NULL,
  customer JSONB NOT NULL,
  items JSONB NOT NULL,
  seller_subtotals JSONB NOT NULL,
  total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
  status TEXT NOT NULL DEFAULT 'Confirmed' CHECK (status IN ('Confirmed', 'Preparing', 'Dispatched', 'Delivered')),
  tracking_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON public.orders (customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders (created_at DESC);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- Note: Express server API routes use SUPABASE_SERVICE_ROLE_KEY (service_role)
-- which bypasses RLS after enforcing server-side HMAC auth, roles, and tenant ownership.
-- Direct browser/anon queries are strictly restricted below.
-- ============================================================================

ALTER TABLE public.platform_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- Public catalog read policies (active storefronts & approved products only)
DROP POLICY IF EXISTS "Public read active seller storefronts" ON public.seller_tenants;
CREATE POLICY "Public read active seller storefronts"
  ON public.seller_tenants
  FOR SELECT
  TO anon, authenticated
  USING (status = 'active');

DROP POLICY IF EXISTS "Public read approved marketplace products" ON public.products;
CREATE POLICY "Public read approved marketplace products"
  ON public.products
  FOR SELECT
  TO anon, authenticated
  USING (moderation_status = 'approved');

-- Lock down sensitive tables (users, orders, platform_config) from direct anon/client reads & writes.
-- Server-side Express backend uses service_role to enforce KinaMall auth & RBAC.
DROP POLICY IF EXISTS "Deny direct anon/authenticated access to users" ON public.users;
CREATE POLICY "Deny direct anon/authenticated access to users"
  ON public.users
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS "Deny direct anon/authenticated access to orders" ON public.orders;
CREATE POLICY "Deny direct anon/authenticated access to orders"
  ON public.orders
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS "Deny direct anon/authenticated access to platform_config" ON public.platform_config;
CREATE POLICY "Deny direct anon/authenticated access to platform_config"
  ON public.platform_config
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);
