-- KinaMall Customer & User Profiles linked to Supabase Auth (auth.users)
-- Safe, idempotent PostgreSQL migration with Row Level Security (RLS)

-- 1. Create public.profiles linked 1:1 with auth.users(id) via UUID
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'seller', 'admin')),
  seller_slug TEXT,
  default_address JSONB NOT NULL DEFAULT '{"address":"","city":"Port Moresby","province":"National Capital District","postalCode":"121"}'::jsonb,
  saved_product_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles (email);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles (role);

-- Preserve existing orders.customer_id and orders_customer_id_fkey for legacy public.users(id) relationships.
-- Link Supabase Auth profile orders separately via a nullable orders.profile_id column.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'orders'
  ) THEN
    ALTER TABLE public.orders
      ADD COLUMN IF NOT EXISTS profile_id UUID REFERENCES public.profiles (id) ON DELETE SET NULL;
    CREATE INDEX IF NOT EXISTS idx_orders_profile_id ON public.orders (profile_id);
  END IF;
END $$;

-- 2. Enable Row Level Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Users can read only their own profile row
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

-- Customers can insert only their own profile row with non-privileged customer defaults
DROP POLICY IF EXISTS "Customers can insert own customer profile" ON public.profiles;
CREATE POLICY "Customers can insert own customer profile"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = id
    AND role = 'customer'
    AND status = 'active'
    AND seller_slug IS NULL
  );

-- Non-recursive UPDATE policy restricting updates to the authenticated user's own profile.
-- Protected columns (role, status, email, seller_slug) are enforced by trg_profiles_immutable_role.
DROP POLICY IF EXISTS "Users can update own non-privileged profile fields" ON public.profiles;
CREATE POLICY "Users can update own non-privileged profile fields"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- 3. Trigger protecting role, status, email, and seller_slug from authenticated client updates
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- auth.uid() is NULL for service_role / postgres admin operations, non-NULL for authenticated JWT requests.
  -- Explicitly qualified as auth.uid() because search_path is set to public.
  IF auth.uid() IS NOT NULL THEN
    NEW.role := OLD.role;
    NEW.status := OLD.status;
    NEW.email := OLD.email;
    NEW.seller_slug := OLD.seller_slug;
  END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_immutable_role ON public.profiles;
CREATE TRIGGER trg_profiles_immutable_role
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- 4. Auto-create a customer profile whenever a new user signs up via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  meta_name TEXT;
  meta_phone TEXT;
BEGIN
  meta_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''),
    SPLIT_PART(COALESCE(NEW.email, 'customer@kinamall.com'), '@', 1)
  );
  meta_phone := COALESCE(TRIM(NEW.raw_user_meta_data ->> 'phone'), '');

  INSERT INTO public.profiles (
    id,
    full_name,
    email,
    phone,
    role,
    seller_slug,
    status
  )
  VALUES (
    NEW.id,
    meta_name,
    LOWER(COALESCE(NULLIF(TRIM(NEW.email), ''), NEW.id::text || '@kinamall.local')),
    meta_phone,
    'customer',
    NULL,
    'active'
  )
  ON CONFLICT (id) DO UPDATE
    SET full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), public.profiles.full_name),
        phone = COALESCE(NULLIF(EXCLUDED.phone, ''), public.profiles.phone),
        updated_at = NOW();

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();
