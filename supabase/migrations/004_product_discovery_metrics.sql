-- KinaMall Product Discovery Metrics & Performance Indexes
-- Safely extends public.products with real engagement counters and indexes
-- without altering or destroying existing product, seller, or order records.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'products'
  ) THEN
    ALTER TABLE public.products
      ADD COLUMN IF NOT EXISTS view_count INTEGER NOT NULL DEFAULT 0 CHECK (view_count >= 0),
      ADD COLUMN IF NOT EXISTS click_count INTEGER NOT NULL DEFAULT 0 CHECK (click_count >= 0),
      ADD COLUMN IF NOT EXISTS last_engaged_at TIMESTAMPTZ;

    CREATE INDEX IF NOT EXISTS idx_products_created_at_desc
      ON public.products (created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_products_discovery_active
      ON public.products (moderation_status, stock, featured, created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_products_engagement
      ON public.products (click_count DESC, view_count DESC, last_engaged_at DESC);
  END IF;
END $$;
