-- KinaMall Universal Account & Multi-Store Seller Ownership Support
-- Safe, idempotent PostgreSQL migration preserving existing users, profiles, and tenant data

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'seller_tenants'
  ) THEN
    ALTER TABLE public.seller_tenants
      ADD COLUMN IF NOT EXISTS owner_profile_id UUID REFERENCES public.profiles (id) ON DELETE SET NULL;

    CREATE INDEX IF NOT EXISTS idx_seller_tenants_owner_profile_id
      ON public.seller_tenants (owner_profile_id);

    CREATE INDEX IF NOT EXISTS idx_seller_tenants_owner_user_id
      ON public.seller_tenants (owner_user_id);
  END IF;
END $$;
