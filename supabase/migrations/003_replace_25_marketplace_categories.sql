-- KinaMall 25 Main Marketplace Categories Data Migration
-- Safely updates existing seller_tenants and products category records in place
-- without deleting or duplicating any products, sellers, or orders.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'seller_tenants'
  ) THEN
    UPDATE public.seller_tenants
    SET
      category = CASE LOWER(TRIM(category))
        WHEN 'fashion' THEN 'Fashion & Clothing'
        WHEN 'fashion & apparel' THEN 'Fashion & Clothing'
        WHEN 'electronics' THEN 'Electronics & Technology'
        WHEN 'home' THEN 'Home & Living'
        WHEN 'ceramics' THEN 'Home & Living'
        WHEN 'workspace' THEN 'Furniture & Office Supplies'
        WHEN 'groceries' THEN 'Groceries & Food'
        WHEN 'vehicles' THEN 'Vehicles & Automotive'
        WHEN 'agriculture' THEN 'Agriculture & Farming'
        WHEN 'services' THEN 'Services'
        WHEN 'more' THEN 'Home & Living'
        ELSE category
      END,
      updated_at = NOW()
    WHERE LOWER(TRIM(category)) IN (
      'fashion',
      'fashion & apparel',
      'electronics',
      'home',
      'ceramics',
      'workspace',
      'groceries',
      'vehicles',
      'agriculture',
      'services',
      'more'
    );
  END IF;

  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'products'
  ) THEN
    UPDATE public.products
    SET marketplace_category = CASE
      WHEN id = 'prod-hh-cocoa' AND LOWER(TRIM(marketplace_category)) = 'more'
        THEN 'Groceries & Food'
      WHEN id = 'prod-vl-solar' AND LOWER(TRIM(marketplace_category)) = 'electronics'
        THEN 'Energy & Renewable Solutions'
      ELSE CASE LOWER(TRIM(marketplace_category))
        WHEN 'fashion' THEN 'Fashion & Clothing'
        WHEN 'fashion & apparel' THEN 'Fashion & Clothing'
        WHEN 'electronics' THEN 'Electronics & Technology'
        WHEN 'home' THEN 'Home & Living'
        WHEN 'ceramics' THEN 'Home & Living'
        WHEN 'workspace' THEN 'Furniture & Office Supplies'
        WHEN 'groceries' THEN 'Groceries & Food'
        WHEN 'vehicles' THEN 'Vehicles & Automotive'
        WHEN 'agriculture' THEN 'Agriculture & Farming'
        WHEN 'services' THEN 'Services'
        WHEN 'more' THEN 'Gifts & Special Occasions'
        ELSE marketplace_category
      END
    END
    WHERE LOWER(TRIM(marketplace_category)) IN (
      'fashion',
      'fashion & apparel',
      'electronics',
      'home',
      'ceramics',
      'workspace',
      'groceries',
      'vehicles',
      'agriculture',
      'services',
      'more'
    );
  END IF;
END $$;
