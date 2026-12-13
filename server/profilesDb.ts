import type { PublicUser } from '../src/types/storefront.ts';
import { getServerSupabaseDbClient } from './supabase.ts';

export interface ProfileRow {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  role: PublicUser['role'];
  seller_slug: string | null;
  default_address: PublicUser['defaultAddress'];
  saved_product_ids: string[];
  status: PublicUser['status'];
  created_at: string;
  updated_at?: string;
}

const DEFAULT_ADDRESS: PublicUser['defaultAddress'] = {
  address: '',
  city: 'Port Moresby',
  province: 'National Capital District',
  postalCode: '121',
};

export function isUuid(value: string | undefined | null): boolean {
  if (!value) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function isProfilesMissingError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === 'PGRST205' ||
    error.code === '42P01' ||
    Boolean(error.message && /could not find the table|does not exist/i.test(error.message))
  );
}

export function toPublicUserFromProfile(row: ProfileRow): PublicUser {
  const addr = row.default_address && typeof row.default_address === 'object' ? row.default_address : DEFAULT_ADDRESS;
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone || '',
    role: row.role,
    sellerSlug: row.seller_slug || undefined,
    defaultAddress: {
      address: typeof addr.address === 'string' ? addr.address : '',
      city: typeof addr.city === 'string' && addr.city ? addr.city : DEFAULT_ADDRESS.city,
      province: typeof addr.province === 'string' && addr.province ? addr.province : DEFAULT_ADDRESS.province,
      postalCode: typeof addr.postalCode === 'string' && addr.postalCode ? addr.postalCode : DEFAULT_ADDRESS.postalCode,
    },
    savedProductIds: Array.isArray(row.saved_product_ids) ? row.saved_product_ids : [],
    status: row.status === 'suspended' ? 'suspended' : 'active',
    createdAt: row.created_at,
  };
}

export async function findProfileByEmail(email: string): Promise<{
  profile: PublicUser | null;
  tableMissing: boolean;
}> {
  const { client, usingServiceRole } = getServerSupabaseDbClient();
  if (!client || !usingServiceRole) {
    return { profile: null, tableMissing: false };
  }

  const { data, error } = await client
    .from('profiles')
    .select('*')
    .eq('email', email.toLowerCase())
    .maybeSingle();

  if (error) {
    if (isProfilesMissingError(error)) {
      return { profile: null, tableMissing: true };
    }
    throw new Error(`Failed to query customer profile: ${error.message}`);
  }

  return {
    profile: data ? toPublicUserFromProfile(data as ProfileRow) : null,
    tableMissing: false,
  };
}

export async function findProfileById(id: string): Promise<{
  profile: PublicUser | null;
  tableMissing: boolean;
}> {
  const { client, usingServiceRole } = getServerSupabaseDbClient();
  if (!client || !usingServiceRole || !isUuid(id)) {
    return { profile: null, tableMissing: false };
  }

  const { data, error } = await client.from('profiles').select('*').eq('id', id).maybeSingle();
  if (error) {
    if (isProfilesMissingError(error)) {
      return { profile: null, tableMissing: true };
    }
    throw new Error(`Failed to load profile: ${error.message}`);
  }

  return {
    profile: data ? toPublicUserFromProfile(data as ProfileRow) : null,
    tableMissing: false,
  };
}

export async function upsertCustomerProfile(params: {
  id: string;
  fullName: string;
  email: string;
  phone: string;
}): Promise<{ profile: PublicUser; tableMissing: false } | { profile: null; tableMissing: true }> {
  const { client, usingServiceRole } = getServerSupabaseDbClient();
  if (!client || !usingServiceRole) {
    throw new Error(
      'SUPABASE_SERVICE_ROLE_KEY is required on the server to store customer profiles.'
    );
  }

  const payload = {
    id: params.id,
    full_name: params.fullName,
    email: params.email.toLowerCase(),
    phone: params.phone,
    role: 'customer' as const,
    default_address: DEFAULT_ADDRESS,
    saved_product_ids: [] as string[],
    status: 'active' as const,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await client
    .from('profiles')
    .upsert(payload, { onConflict: 'id' })
    .select('*')
    .single();

  if (error) {
    if (isProfilesMissingError(error)) {
      return { profile: null, tableMissing: true };
    }
    throw new Error(`Failed to save customer profile: ${error.message}`);
  }

  return {
    profile: toPublicUserFromProfile(data as ProfileRow),
    tableMissing: false,
  };
}

export async function updateCustomerProfileById(
  id: string,
  updates: {
    fullName?: string;
    phone?: string;
    defaultAddress?: PublicUser['defaultAddress'];
    savedProductIds?: string[];
  }
): Promise<PublicUser | null> {
  const { client, usingServiceRole } = getServerSupabaseDbClient();
  if (!client || !usingServiceRole || !isUuid(id)) {
    return null;
  }

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (updates.fullName !== undefined) patch.full_name = updates.fullName;
  if (updates.phone !== undefined) patch.phone = updates.phone;
  if (updates.defaultAddress !== undefined) patch.default_address = updates.defaultAddress;
  if (updates.savedProductIds !== undefined) patch.saved_product_ids = updates.savedProductIds;

  const { data, error } = await client
    .from('profiles')
    .update(patch)
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (error) {
    if (isProfilesMissingError(error)) return null;
    throw new Error(`Failed updating profile: ${error.message}`);
  }

  return data ? toPublicUserFromProfile(data as ProfileRow) : null;
}

export async function activateSellerProfileById(
  id: string,
  sellerSlug: string
): Promise<PublicUser | null> {
  const { client, usingServiceRole } = getServerSupabaseDbClient();
  if (!client || !usingServiceRole || !isUuid(id)) {
    return null;
  }

  const existing = await findProfileById(id);
  if (!existing.profile) {
    return null;
  }

  const nextRole: PublicUser['role'] =
    existing.profile.role === 'admin' ? 'admin' : 'seller';
  const nextSellerSlug = existing.profile.sellerSlug || sellerSlug;

  const { data, error } = await client
    .from('profiles')
    .update({
      role: nextRole,
      seller_slug: nextSellerSlug,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (error) {
    if (isProfilesMissingError(error)) return null;
    throw new Error(`Failed activating seller profile: ${error.message}`);
  }

  return data ? toPublicUserFromProfile(data as ProfileRow) : null;
}

export async function listProfilesForAdmin(): Promise<PublicUser[]> {
  const { client, usingServiceRole } = getServerSupabaseDbClient();
  if (!client || !usingServiceRole) return [];

  const { data, error } = await client
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    if (isProfilesMissingError(error)) return [];
    return [];
  }

  return ((data || []) as ProfileRow[]).map(toPublicUserFromProfile);
}

export async function updateProfileStatusByAdmin(
  id: string,
  status: 'active' | 'suspended'
): Promise<PublicUser | null> {
  const { client, usingServiceRole } = getServerSupabaseDbClient();
  if (!client || !usingServiceRole || !isUuid(id)) return null;

  const { data, error } = await client
    .from('profiles')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (error || !data) return null;
  return toPublicUserFromProfile(data as ProfileRow);
}
