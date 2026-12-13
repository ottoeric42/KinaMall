import type {
  ContactMethodPreference,
  DeliveryAddressEntry,
  NotificationPreferences,
} from '../src/types/profile.ts';
import type { PublicUser } from '../src/types/storefront.ts';
import { getServerSupabaseDbClient } from './supabase.ts';

export const PROFILE_AVATAR_BUCKET = 'profile-avatars';
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

export interface ProfileRow {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  whatsapp_number?: string | null;
  avatar_url?: string | null;
  province?: string | null;
  town_city?: string | null;
  street_address?: string | null;
  preferred_contact_method?: ContactMethodPreference | null;
  notification_preferences?: Partial<NotificationPreferences> | null;
  role: PublicUser['role'];
  seller_slug: string | null;
  default_address: PublicUser['defaultAddress'];
  saved_product_ids: string[];
  status: PublicUser['status'];
  created_at: string;
  updated_at?: string;
}

export interface AddressRow {
  id: string;
  user_id: string;
  recipient_name: string;
  contact_phone: string;
  province: string;
  town_city: string;
  street_address: string;
  delivery_instructions: string;
  is_default: boolean;
  created_at: string;
  updated_at?: string;
}

const DEFAULT_ADDRESS: PublicUser['defaultAddress'] = {
  address: '',
  city: 'Port Moresby',
  province: 'National Capital District',
  postalCode: '121',
};

const DEFAULT_NOTIFICATIONS: NotificationPreferences = {
  orderAndDispatchUpdates: true,
  sellerAndStoreAlerts: false,
  marketplacePromotions: false,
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

export function isSchemaColumnMissingError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === 'PGRST204' ||
    error.code === '42703' ||
    Boolean(error.message && /column .* does not exist|could not find the .* column/i.test(error.message))
  );
}

function normalizeNotifications(
  raw: Partial<NotificationPreferences> | null | undefined,
  role: PublicUser['role']
): NotificationPreferences {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_NOTIFICATIONS,
      sellerAndStoreAlerts: role === 'seller',
    };
  }
  return {
    orderAndDispatchUpdates:
      typeof raw.orderAndDispatchUpdates === 'boolean'
        ? raw.orderAndDispatchUpdates
        : DEFAULT_NOTIFICATIONS.orderAndDispatchUpdates,
    sellerAndStoreAlerts:
      typeof raw.sellerAndStoreAlerts === 'boolean'
        ? raw.sellerAndStoreAlerts
        : role === 'seller',
    marketplacePromotions:
      typeof raw.marketplacePromotions === 'boolean'
        ? raw.marketplacePromotions
        : DEFAULT_NOTIFICATIONS.marketplacePromotions,
  };
}

function normalizeContactMethod(value: unknown): ContactMethodPreference {
  if (value === 'phone' || value === 'email' || value === 'whatsapp') {
    return value;
  }
  return 'whatsapp';
}

export async function resolveSignedAvatarUrl(
  rawAvatarPath: string | null | undefined
): Promise<string | null> {
  if (!rawAvatarPath || typeof rawAvatarPath !== 'string') return null;
  const trimmed = rawAvatarPath.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('https://')) {
    return trimmed;
  }
  // Never pass unsafe URL schemes or data blobs
  if (trimmed.includes('..') || trimmed.startsWith('/') || /^data:/i.test(trimmed)) {
    return null;
  }

  const { client, usingServiceRole } = getServerSupabaseDbClient();
  if (!client || !usingServiceRole) return null;

  try {
    const { data, error } = await client.storage
      .from(PROFILE_AVATAR_BUCKET)
      .createSignedUrl(trimmed, 60 * 60);
    if (error || !data?.signedUrl) return null;
    return data.signedUrl;
  } catch {
    return null;
  }
}

export function toPublicUserFromProfile(
  row: ProfileRow,
  resolvedAvatarUrl: string | null = null
): PublicUser {
  const addr =
    row.default_address && typeof row.default_address === 'object'
      ? row.default_address
      : DEFAULT_ADDRESS;

  const streetAddress =
    typeof row.street_address === 'string'
      ? row.street_address
      : typeof addr.address === 'string'
        ? addr.address
        : '';
  const townCity =
    typeof row.town_city === 'string' && row.town_city.trim()
      ? row.town_city
      : typeof addr.city === 'string' && addr.city
        ? addr.city
        : DEFAULT_ADDRESS.city;
  const province =
    typeof row.province === 'string' && row.province.trim()
      ? row.province
      : typeof addr.province === 'string' && addr.province
        ? addr.province
        : DEFAULT_ADDRESS.province;

  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone || '',
    whatsappNumber:
      typeof row.whatsapp_number === 'string' ? row.whatsapp_number : row.phone || '',
    avatarUrl: resolvedAvatarUrl,
    preferredContactMethod: normalizeContactMethod(row.preferred_contact_method),
    notifications: normalizeNotifications(row.notification_preferences, row.role),
    role: row.role,
    sellerSlug: row.seller_slug || undefined,
    defaultAddress: {
      address: streetAddress,
      city: townCity,
      province,
      postalCode:
        typeof addr.postalCode === 'string' && addr.postalCode
          ? addr.postalCode
          : DEFAULT_ADDRESS.postalCode,
    },
    savedProductIds: Array.isArray(row.saved_product_ids) ? row.saved_product_ids : [],
    status: row.status === 'suspended' ? 'suspended' : 'active',
    createdAt: row.created_at,
  };
}

async function hydrateProfileRow(row: ProfileRow): Promise<PublicUser> {
  const signedAvatarUrl = await resolveSignedAvatarUrl(row.avatar_url);
  return toPublicUserFromProfile(row, signedAvatarUrl);
}

export function toDeliveryAddressEntry(row: AddressRow): DeliveryAddressEntry {
  return {
    id: row.id,
    recipientName: row.recipient_name,
    contactPhone: row.contact_phone,
    province: row.province,
    townCity: row.town_city,
    streetAddress: row.street_address,
    deliveryInstructions: row.delivery_instructions || '',
    isDefault: Boolean(row.is_default),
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
    profile: data ? await hydrateProfileRow(data as ProfileRow) : null,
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
    profile: data ? await hydrateProfileRow(data as ProfileRow) : null,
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
    profile: await hydrateProfileRow(data as ProfileRow),
    tableMissing: false,
  };
}

export async function updateCustomerProfileById(
  id: string,
  updates: {
    fullName?: string;
    phone?: string;
    whatsappNumber?: string;
    avatarPath?: string | null;
    defaultAddress?: PublicUser['defaultAddress'];
    preferredContactMethod?: ContactMethodPreference;
    notifications?: NotificationPreferences;
    savedProductIds?: string[];
  }
): Promise<{ user: PublicUser | null; schemaUpgradeRequired: boolean }> {
  const { client, usingServiceRole } = getServerSupabaseDbClient();
  if (!client || !usingServiceRole || !isUuid(id)) {
    return { user: null, schemaUpgradeRequired: false };
  }

  const basePatch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (updates.fullName !== undefined) basePatch.full_name = updates.fullName;
  if (updates.phone !== undefined) basePatch.phone = updates.phone;
  if (updates.defaultAddress !== undefined) basePatch.default_address = updates.defaultAddress;
  if (updates.savedProductIds !== undefined) basePatch.saved_product_ids = updates.savedProductIds;

  const extendedPatch: Record<string, unknown> = { ...basePatch };
  if (updates.whatsappNumber !== undefined) {
    extendedPatch.whatsapp_number = updates.whatsappNumber;
  }
  if (updates.avatarPath !== undefined) {
    extendedPatch.avatar_url = updates.avatarPath;
  }
  if (updates.defaultAddress !== undefined) {
    extendedPatch.province = updates.defaultAddress.province;
    extendedPatch.town_city = updates.defaultAddress.city;
    extendedPatch.street_address = updates.defaultAddress.address;
  }
  if (updates.preferredContactMethod !== undefined) {
    extendedPatch.preferred_contact_method = updates.preferredContactMethod;
  }
  if (updates.notifications !== undefined) {
    extendedPatch.notification_preferences = updates.notifications;
  }

  const { data, error } = await client
    .from('profiles')
    .update(extendedPatch)
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (error) {
    if (isProfilesMissingError(error)) {
      return { user: null, schemaUpgradeRequired: false };
    }
    if (isSchemaColumnMissingError(error)) {
      // Migration 008 columns not yet applied in Supabase; preserve base 002 columns safely
      const { data: baseData, error: baseError } = await client
        .from('profiles')
        .update(basePatch)
        .eq('id', id)
        .select('*')
        .maybeSingle();
      if (baseError) {
        throw new Error(`Failed updating profile: ${baseError.message}`);
      }
      return {
        user: baseData ? await hydrateProfileRow(baseData as ProfileRow) : null,
        schemaUpgradeRequired: true,
      };
    }
    throw new Error(`Failed updating profile: ${error.message}`);
  }

  return {
    user: data ? await hydrateProfileRow(data as ProfileRow) : null,
    schemaUpgradeRequired: false,
  };
}

async function ensureAvatarBucketExists(): Promise<{ ok: boolean; error?: string }> {
  const { client, usingServiceRole } = getServerSupabaseDbClient();
  if (!client || !usingServiceRole) {
    return {
      ok: false,
      error: 'SUPABASE_SERVICE_ROLE_KEY is required on the server for avatar storage.',
    };
  }

  try {
    const { data: buckets, error: listErr } = await client.storage.listBuckets();
    if (listErr) {
      return { ok: false, error: listErr.message };
    }
    const exists = (buckets || []).some(
      (b) => b.id === PROFILE_AVATAR_BUCKET || b.name === PROFILE_AVATAR_BUCKET
    );
    if (!exists) {
      const { error: createErr } = await client.storage.createBucket(PROFILE_AVATAR_BUCKET, {
        public: false,
        fileSizeLimit: MAX_AVATAR_BYTES,
        allowedMimeTypes: ['image/png', 'image/jpeg', 'image/webp'],
      });
      if (createErr && !/already exists/i.test(createErr.message)) {
        return { ok: false, error: createErr.message };
      }
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Storage unavailable.' };
  }
}

export async function uploadCustomerAvatar(
  userId: string,
  fileBuffer: Buffer,
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp'
): Promise<{
  avatarPath: string;
  avatarUrl: string | null;
  user: PublicUser | null;
  schemaUpgradeRequired: boolean;
}> {
  const { client, usingServiceRole } = getServerSupabaseDbClient();
  if (!client || !usingServiceRole || !isUuid(userId)) {
    throw new Error('Authenticated Supabase profile is required to upload an avatar.');
  }

  const bucketCheck = await ensureAvatarBucketExists();
  if (!bucketCheck.ok) {
    throw new Error(
      bucketCheck.error ||
        'Profile photo storage bucket is unavailable. Apply migration 008 in Supabase SQL Editor.'
    );
  }

  const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
  const objectPath = `${userId}/avatar.${ext}`;
  const staleExtensions = (['png', 'jpg', 'webp'] as const)
    .filter((e) => e !== ext)
    .map((e) => `${userId}/avatar.${e}`);

  const { error: uploadErr } = await client.storage
    .from(PROFILE_AVATAR_BUCKET)
    .upload(objectPath, fileBuffer, {
      contentType: mimeType,
      upsert: true,
      cacheControl: '3600',
    });

  if (uploadErr) {
    throw new Error(`Failed to upload profile photo: ${uploadErr.message}`);
  }

  // Clean up previous extension files for this user
  await client.storage.from(PROFILE_AVATAR_BUCKET).remove(staleExtensions).catch(() => {});

  const { user, schemaUpgradeRequired } = await updateCustomerProfileById(userId, {
    avatarPath: objectPath,
  });
  const signedUrl = user?.avatarUrl ?? (await resolveSignedAvatarUrl(objectPath));

  return {
    avatarPath: objectPath,
    avatarUrl: signedUrl,
    user: user ? { ...user, avatarUrl: signedUrl } : null,
    schemaUpgradeRequired,
  };
}

export async function removeCustomerAvatar(userId: string): Promise<{
  user: PublicUser | null;
  schemaUpgradeRequired: boolean;
}> {
  const { client, usingServiceRole } = getServerSupabaseDbClient();
  if (!client || !usingServiceRole || !isUuid(userId)) {
    return { user: null, schemaUpgradeRequired: false };
  }

  const candidatePaths = [
    `${userId}/avatar.png`,
    `${userId}/avatar.jpg`,
    `${userId}/avatar.webp`,
  ];
  await client.storage.from(PROFILE_AVATAR_BUCKET).remove(candidatePaths).catch(() => {});

  return updateCustomerProfileById(userId, { avatarPath: null });
}

// ============================================================================
// DELIVERY ADDRESSES (public.addresses)
// ============================================================================

export async function listAddressesForUser(userId: string): Promise<{
  addresses: DeliveryAddressEntry[];
  tableMissing: boolean;
}> {
  const { client, usingServiceRole } = getServerSupabaseDbClient();
  if (!client || !usingServiceRole || !isUuid(userId)) {
    return { addresses: [], tableMissing: false };
  }

  const { data, error } = await client
    .from('addresses')
    .select('*')
    .eq('user_id', userId)
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    if (isProfilesMissingError(error)) {
      return { addresses: [], tableMissing: true };
    }
    throw new Error(`Failed to load delivery addresses: ${error.message}`);
  }

  return {
    addresses: ((data || []) as AddressRow[]).map(toDeliveryAddressEntry),
    tableMissing: false,
  };
}

export async function createAddressForUser(
  userId: string,
  input: Omit<DeliveryAddressEntry, 'id'>
): Promise<{
  address: DeliveryAddressEntry | null;
  addresses: DeliveryAddressEntry[];
  tableMissing: boolean;
}> {
  const { client, usingServiceRole } = getServerSupabaseDbClient();
  if (!client || !usingServiceRole || !isUuid(userId)) {
    return { address: null, addresses: [], tableMissing: false };
  }

  const existing = await listAddressesForUser(userId);
  if (existing.tableMissing) {
    return { address: null, addresses: [], tableMissing: true };
  }

  const shouldBeDefault = Boolean(input.isDefault) || existing.addresses.length === 0;
  if (shouldBeDefault && existing.addresses.some((a) => a.isDefault)) {
    await client
      .from('addresses')
      .update({ is_default: false, updated_at: new Date().toISOString() })
      .eq('user_id', userId)
      .eq('is_default', true);
  }

  const { data, error } = await client
    .from('addresses')
    .insert({
      user_id: userId,
      recipient_name: input.recipientName,
      contact_phone: input.contactPhone,
      province: input.province,
      town_city: input.townCity,
      street_address: input.streetAddress,
      delivery_instructions: input.deliveryInstructions,
      is_default: shouldBeDefault,
    })
    .select('*')
    .single();

  if (error) {
    if (isProfilesMissingError(error)) {
      return { address: null, addresses: [], tableMissing: true };
    }
    throw new Error(`Failed to save delivery address: ${error.message}`);
  }

  const refreshed = await listAddressesForUser(userId);
  return {
    address: toDeliveryAddressEntry(data as AddressRow),
    addresses: refreshed.addresses,
    tableMissing: false,
  };
}

export async function updateAddressForUser(
  userId: string,
  addressId: string,
  input: Omit<DeliveryAddressEntry, 'id'>
): Promise<{
  address: DeliveryAddressEntry | null;
  addresses: DeliveryAddressEntry[];
  tableMissing: boolean;
}> {
  const { client, usingServiceRole } = getServerSupabaseDbClient();
  if (!client || !usingServiceRole || !isUuid(userId) || !isUuid(addressId)) {
    return { address: null, addresses: [], tableMissing: false };
  }

  if (input.isDefault) {
    await client
      .from('addresses')
      .update({ is_default: false, updated_at: new Date().toISOString() })
      .eq('user_id', userId)
      .neq('id', addressId)
      .eq('is_default', true);
  }

  const { data, error } = await client
    .from('addresses')
    .update({
      recipient_name: input.recipientName,
      contact_phone: input.contactPhone,
      province: input.province,
      town_city: input.townCity,
      street_address: input.streetAddress,
      delivery_instructions: input.deliveryInstructions,
      is_default: Boolean(input.isDefault),
      updated_at: new Date().toISOString(),
    })
    .eq('id', addressId)
    .eq('user_id', userId)
    .select('*')
    .maybeSingle();

  if (error) {
    if (isProfilesMissingError(error)) {
      return { address: null, addresses: [], tableMissing: true };
    }
    throw new Error(`Failed to update delivery address: ${error.message}`);
  }

  if (!data) {
    return { address: null, addresses: [], tableMissing: false };
  }

  const refreshed = await listAddressesForUser(userId);
  if (refreshed.addresses.length > 0 && !refreshed.addresses.some((a) => a.isDefault)) {
    await client
      .from('addresses')
      .update({ is_default: true, updated_at: new Date().toISOString() })
      .eq('id', refreshed.addresses[0].id)
      .eq('user_id', userId);
    const synced = await listAddressesForUser(userId);
    return {
      address: synced.addresses.find((a) => a.id === addressId) || toDeliveryAddressEntry(data as AddressRow),
      addresses: synced.addresses,
      tableMissing: false,
    };
  }

  return {
    address: toDeliveryAddressEntry(data as AddressRow),
    addresses: refreshed.addresses,
    tableMissing: false,
  };
}

export async function setDefaultAddressForUser(
  userId: string,
  addressId: string
): Promise<{
  updated: DeliveryAddressEntry | null;
  addresses: DeliveryAddressEntry[];
  tableMissing: boolean;
}> {
  const { client, usingServiceRole } = getServerSupabaseDbClient();
  if (!client || !usingServiceRole || !isUuid(userId) || !isUuid(addressId)) {
    return { updated: null, addresses: [], tableMissing: false };
  }

  // Verify ownership first before clearing other default flags
  const { data: target, error: findErr } = await client
    .from('addresses')
    .select('*')
    .eq('id', addressId)
    .eq('user_id', userId)
    .maybeSingle();

  if (findErr) {
    if (isProfilesMissingError(findErr)) {
      return { updated: null, addresses: [], tableMissing: true };
    }
    throw new Error(`Failed to verify delivery address: ${findErr.message}`);
  }
  if (!target) {
    return { updated: null, addresses: [], tableMissing: false };
  }

  await client
    .from('addresses')
    .update({ is_default: false, updated_at: new Date().toISOString() })
    .eq('user_id', userId)
    .neq('id', addressId)
    .eq('is_default', true);

  const { data, error } = await client
    .from('addresses')
    .update({ is_default: true, updated_at: new Date().toISOString() })
    .eq('id', addressId)
    .eq('user_id', userId)
    .select('*')
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to set default delivery address: ${error.message}`);
  }

  const refreshed = await listAddressesForUser(userId);
  return {
    updated: data ? toDeliveryAddressEntry(data as AddressRow) : null,
    addresses: refreshed.addresses,
    tableMissing: false,
  };
}

export async function deleteAddressForUser(
  userId: string,
  addressId: string
): Promise<{
  deleted: boolean;
  addresses: DeliveryAddressEntry[];
  tableMissing: boolean;
}> {
  const { client, usingServiceRole } = getServerSupabaseDbClient();
  if (!client || !usingServiceRole || !isUuid(userId) || !isUuid(addressId)) {
    return { deleted: false, addresses: [], tableMissing: false };
  }

  const { data, error } = await client
    .from('addresses')
    .delete()
    .eq('id', addressId)
    .eq('user_id', userId)
    .select('*')
    .maybeSingle();

  if (error) {
    if (isProfilesMissingError(error)) {
      return { deleted: false, addresses: [], tableMissing: true };
    }
    throw new Error(`Failed to delete delivery address: ${error.message}`);
  }

  if (!data) {
    return { deleted: false, addresses: [], tableMissing: false };
  }

  const refreshed = await listAddressesForUser(userId);
  if (refreshed.addresses.length > 0 && !refreshed.addresses.some((a) => a.isDefault)) {
    await client
      .from('addresses')
      .update({ is_default: true, updated_at: new Date().toISOString() })
      .eq('id', refreshed.addresses[0].id)
      .eq('user_id', userId);
    const synced = await listAddressesForUser(userId);
    return { deleted: true, addresses: synced.addresses, tableMissing: false };
  }

  return { deleted: true, addresses: refreshed.addresses, tableMissing: false };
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

  return data ? await hydrateProfileRow(data as ProfileRow) : null;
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

  return ((data || []) as ProfileRow[]).map((row) => toPublicUserFromProfile(row, null));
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
  return hydrateProfileRow(data as ProfileRow);
}
