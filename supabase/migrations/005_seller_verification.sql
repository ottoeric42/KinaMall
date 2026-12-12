-- Migration 005: Explicit seller store verification flag for Discover Stores & Admin Console
-- Safe, idempotent PostgreSQL schema migration

ALTER TABLE public.seller_tenants
  ADD COLUMN IF NOT EXISTS verified BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_seller_tenants_verified
  ON public.seller_tenants (verified, status);
