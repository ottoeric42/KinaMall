-- ============================================================================
-- KinaMall Migration 008: Edit Profile Extended Columns, Delivery Addresses &
-- Private Profile Avatar Storage (Idempotent, Non-Destructive)
-- ============================================================================

-- 1. Extend existing public.profiles table
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS whatsapp_number TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS avatar_url TEXT,
  ADD COLUMN IF NOT EXISTS province TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS town_city TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS street_address TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS preferred_contact_method TEXT NOT NULL DEFAULT 'whatsapp',
  ADD COLUMN IF NOT EXISTS notification_preferences JSONB NOT NULL DEFAULT
    '{"orderAndDispatchUpdates":true,"sellerAndStoreAlerts":false,"marketplacePromotions":false}'::jsonb;

-- Backfill location columns from existing default_address JSONB (only where empty)
UPDATE public.profiles
SET
  province = COALESCE(NULLIF(TRIM(province), ''), COALESCE(NULLIF(TRIM(default_address ->> 'province'), ''), '')),
  town_city = COALESCE(NULLIF(TRIM(town_city), ''), COALESCE(NULLIF(TRIM(default_address ->> 'city'), ''), '')),
  street_address = COALESCE(NULLIF(TRIM(street_address), ''), COALESCE(NULLIF(TRIM(default_address ->> 'address'), ''), ''))
WHERE province = '' OR town_city = '' OR street_address = '';

-- Validation constraints on public.profiles
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_profiles_full_name_len'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT chk_profiles_full_name_len
      CHECK (char_length(trim(full_name)) >= 2 AND char_length(full_name) <= 100) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_profiles_phone_format'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT chk_profiles_phone_format
      CHECK (phone = '' OR phone ~ '^[+\d\s().-]{7,24}$') NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_profiles_whatsapp_format'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT chk_profiles_whatsapp_format
      CHECK (whatsapp_number = '' OR whatsapp_number ~ '^[+\d\s().-]{7,24}$') NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_profiles_avatar_path'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT chk_profiles_avatar_path
      CHECK (
        avatar_url IS NULL OR (
          char_length(avatar_url) <= 512
          AND avatar_url !~* '^data:'
        )
      ) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_profiles_contact_method'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT chk_profiles_contact_method
      CHECK (preferred_contact_method IN ('whatsapp', 'phone', 'email'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_profiles_notification_prefs_obj'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT chk_profiles_notification_prefs_obj
      CHECK (
        jsonb_typeof(notification_preferences) = 'object'
        AND jsonb_typeof(notification_preferences -> 'orderAndDispatchUpdates') = 'boolean'
        AND jsonb_typeof(notification_preferences -> 'sellerAndStoreAlerts') = 'boolean'
        AND jsonb_typeof(notification_preferences -> 'marketplacePromotions') = 'boolean'
      );
  END IF;
END $$;

-- 2. Create public.addresses table (1:N user delivery addresses)
CREATE TABLE IF NOT EXISTS public.addresses (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  recipient_name        TEXT NOT NULL CHECK (char_length(trim(recipient_name)) >= 2 AND char_length(recipient_name) <= 100),
  contact_phone         TEXT NOT NULL CHECK (contact_phone ~ '^[+\d\s().-]{7,24}$'),
  province              TEXT NOT NULL CHECK (char_length(trim(province)) >= 2 AND char_length(province) <= 80),
  town_city             TEXT NOT NULL CHECK (char_length(trim(town_city)) >= 2 AND char_length(town_city) <= 80),
  street_address        TEXT NOT NULL CHECK (char_length(trim(street_address)) >= 4 AND char_length(street_address) <= 200),
  delivery_instructions TEXT NOT NULL DEFAULT '' CHECK (char_length(delivery_instructions) <= 400),
  is_default            BOOLEAN NOT NULL DEFAULT FALSE,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_addresses_user_id_default
  ON public.addresses (user_id, is_default DESC, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_addresses_one_default_per_user
  ON public.addresses (user_id)
  WHERE (is_default = TRUE);

CREATE OR REPLACE FUNCTION public.enforce_address_owner_and_timestamp()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND auth.uid() IS NOT NULL THEN
    NEW.user_id := OLD.user_id;
  END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_addresses_owner_timestamp ON public.addresses;
CREATE TRIGGER trg_addresses_owner_timestamp
  BEFORE UPDATE ON public.addresses
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_address_owner_and_timestamp();

CREATE OR REPLACE FUNCTION public.ensure_single_default_address()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.is_default = TRUE AND (TG_OP = 'INSERT' OR NEW.is_default IS DISTINCT FROM OLD.is_default) THEN
    UPDATE public.addresses
    SET is_default = FALSE,
        updated_at = NOW()
    WHERE user_id = NEW.user_id
      AND id <> NEW.id
      AND is_default = TRUE;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_addresses_single_default ON public.addresses;
CREATE TRIGGER trg_addresses_single_default
  BEFORE INSERT OR UPDATE OF is_default ON public.addresses
  FOR EACH ROW
  EXECUTE FUNCTION public.ensure_single_default_address();

ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own delivery addresses" ON public.addresses;
CREATE POLICY "Users can view own delivery addresses"
  ON public.addresses
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own delivery addresses" ON public.addresses;
CREATE POLICY "Users can insert own delivery addresses"
  ON public.addresses
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own delivery addresses" ON public.addresses;
CREATE POLICY "Users can update own delivery addresses"
  ON public.addresses
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own delivery addresses" ON public.addresses;
CREATE POLICY "Users can delete own delivery addresses"
  ON public.addresses
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- 3. Private Storage Bucket & RLS Policies for Profile Photos
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'profile-avatars',
  'profile-avatars',
  FALSE,
  2097152,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Users can view own avatar objects" ON storage.objects;
CREATE POLICY "Users can view own avatar objects"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'profile-avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users can upload own avatar objects" ON storage.objects;
CREATE POLICY "Users can upload own avatar objects"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'profile-avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users can update own avatar objects" ON storage.objects;
CREATE POLICY "Users can update own avatar objects"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'profile-avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'profile-avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users can delete own avatar objects" ON storage.objects;
CREATE POLICY "Users can delete own avatar objects"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'profile-avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
