-- Migration 006: Global Search Indexes & Public Discovery RLS Hardening
-- Safe, idempotent PostgreSQL migration for KinaMall public search and store discovery

-- 1. Performance indexes for active store discovery & global search queries
CREATE INDEX IF NOT EXISTS idx_seller_tenants_active_updated
  ON public.seller_tenants (status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_products_active_discovery
  ON public.products (moderation_status, seller_id, stock, marketplace_category, created_at DESC);

-- Full-text GIN indexes for efficient keyword matching across products and stores
CREATE INDEX IF NOT EXISTS idx_seller_tenants_search_fts
  ON public.seller_tenants
  USING GIN (
    to_tsvector(
      'simple',
      coalesce(name, '') || ' ' ||
      coalesce(slug, '') || ' ' ||
      coalesce(description, '') || ' ' ||
      coalesce(category, '') || ' ' ||
      coalesce(location, '') || ' ' ||
      coalesce(published_config->>'tagline', '')
    )
  );

CREATE INDEX IF NOT EXISTS idx_products_search_fts
  ON public.products
  USING GIN (
    to_tsvector(
      'simple',
      coalesce(title, '') || ' ' ||
      coalesce(description, '') || ' ' ||
      coalesce(category, '') || ' ' ||
      coalesce(marketplace_category, '') || ' ' ||
      coalesce(seller_name, '')
    )
  );

-- 2. Harden Row Level Security (RLS) so suspended/deactivated seller products
--    are never readable via direct anon/authenticated PostgREST queries.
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
  USING (
    moderation_status = 'approved'
    AND EXISTS (
      SELECT 1
      FROM public.seller_tenants st
      WHERE st.id = products.seller_id
        AND st.status = 'active'
    )
  );

-- 3. Public-safe database views (excludes owner_user_id, draft_config, business_info, custom_domain secrets)
CREATE OR REPLACE VIEW public.public_discover_stores AS
SELECT
  st.id,
  st.slug,
  st.name,
  st.category,
  st.location,
  st.plan,
  COALESCE(st.verified, FALSE) AS verified,
  st.description,
  COALESCE(st.published_config->>'tagline', st.description, '') AS tagline,
  COALESCE(st.published_config->>'logoImageUrl', '') AS logo_image_url,
  COALESCE(st.published_config->'hero'->>'bannerImageUrl', '') AS banner_image_url,
  COALESCE(st.published_config->>'brandMarkText', '') AS brand_mark_text,
  COALESCE(st.published_config->'colors'->>'accent', '#B91C2B') AS accent_color,
  st.created_at,
  st.updated_at
FROM public.seller_tenants st
WHERE st.status = 'active';
