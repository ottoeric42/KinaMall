import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  Check,
  Edit3,
  Loader2,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  Shield,
  Trash2,
  Truck,
  User,
} from 'lucide-react';
import {
  getTownsForPngProvince,
  isValidPngPhone,
  normalizePngProvince,
  PNG_PROVINCES_AND_TOWNS,
} from '../config/pngLocations.ts';
import type {
  ContactMethodPreference,
  DeliveryAddressEntry,
  ExtendedProfileState,
  NotificationPreferences,
} from '../types/profile.ts';
import type { PublicUser } from '../types/storefront.ts';

interface EditProfileViewProps {
  currentUser: PublicUser | null;
  authToken: string | null;
  sessionAuthenticated?: boolean;
  initialAddressesTableMissing?: boolean;
  extendedProfile: ExtendedProfileState | null;
  onProfileSaved: (updatedUser: PublicUser, extended: ExtendedProfileState) => void;
  onBackToAccount: () => void;
  onGoToSettings: () => void;
  onRequireLogin: () => void;
}

interface AddressFormDraft {
  id: string | null;
  recipientName: string;
  contactPhone: string;
  province: string;
  townCity: string;
  manualTownMode: boolean;
  streetAddress: string;
  deliveryInstructions: string;
  isDefault: boolean;
}

interface FormSnapshot {
  avatarUrl: string | null;
  fullName: string;
  phone: string;
  whatsappNumber: string;
  province: string;
  townCity: string;
  streetAddress: string;
  preferredContactMethod: ContactMethodPreference;
  notifications: NotificationPreferences;
  deliveryAddresses: DeliveryAddressEntry[];
}

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

function buildInitialSnapshot(
  user: PublicUser,
  extended: ExtendedProfileState | null,
  addresses: DeliveryAddressEntry[]
): FormSnapshot {
  return {
    avatarUrl: extended?.avatarUrl ?? user.avatarUrl ?? null,
    fullName: user.fullName || '',
    phone: user.phone || '',
    whatsappNumber: extended?.whatsappNumber ?? user.whatsappNumber ?? user.phone ?? '',
    province: normalizePngProvince(user.defaultAddress.province),
    townCity: (user.defaultAddress.city || '').trim(),
    streetAddress: (user.defaultAddress.address || '').trim(),
    preferredContactMethod:
      extended?.preferredContactMethod ?? user.preferredContactMethod ?? 'whatsapp',
    notifications: extended?.notifications ?? user.notifications ?? {
      orderAndDispatchUpdates: true,
      sellerAndStoreAlerts: user.role === 'seller',
      marketplacePromotions: false,
    },
    deliveryAddresses: addresses,
  };
}

function isSafeImageSrc(src: string | null): boolean {
  if (!src) return false;
  return (
    src.startsWith('data:image/png;base64,') ||
    src.startsWith('data:image/jpeg;base64,') ||
    src.startsWith('data:image/webp;base64,') ||
    src.startsWith('https://')
  );
}

export const EditProfileView: React.FC<EditProfileViewProps> = ({
  currentUser,
  authToken,
  sessionAuthenticated = false,
  initialAddressesTableMissing = false,
  extendedProfile,
  onProfileSaved,
  onBackToAccount,
  onGoToSettings,
  onRequireLogin,
}) => {
  const hasSessionAuth = Boolean(authToken || sessionAuthenticated);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [serverAddresses, setServerAddresses] = useState<DeliveryAddressEntry[]>(
    extendedProfile?.deliveryAddresses ?? []
  );
  const [addressesLoading, setAddressesLoading] = useState(false);
  const [addressBusy, setAddressBusy] = useState(false);
  const [addressActionError, setAddressActionError] = useState<string | null>(null);
  const [schemaNotice, setSchemaNotice] = useState<string | null>(
    initialAddressesTableMissing
      ? 'Apply supabase/migrations/008_edit_profile_and_addresses.sql in Supabase SQL Editor to enable multi-address and extended profile storage.'
      : null
  );

  const initialSnapshot = useMemo(() => {
    if (!currentUser) return null;
    return buildInitialSnapshot(currentUser, extendedProfile, serverAddresses);
  }, [currentUser, extendedProfile, serverAddresses]);

  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialSnapshot?.avatarUrl ?? null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [fullName, setFullName] = useState(initialSnapshot?.fullName ?? '');
  const [phone, setPhone] = useState(initialSnapshot?.phone ?? '');
  const [whatsappNumber, setWhatsappNumber] = useState(initialSnapshot?.whatsappNumber ?? '');

  const [province, setProvince] = useState(initialSnapshot?.province ?? '');
  const [townCity, setTownCity] = useState(initialSnapshot?.townCity ?? '');
  const [manualTownMode, setManualTownMode] = useState<boolean>(() => {
    if (!initialSnapshot) return false;
    const provinceTowns = getTownsForPngProvince(initialSnapshot.province);
    if (!initialSnapshot.townCity) return false;
    return provinceTowns.length > 0 && !provinceTowns.includes(initialSnapshot.townCity);
  });
  const [streetAddress, setStreetAddress] = useState(initialSnapshot?.streetAddress ?? '');

  const [deliveryAddresses, setDeliveryAddresses] = useState<DeliveryAddressEntry[]>(
    initialSnapshot?.deliveryAddresses ?? []
  );
  const [addressDraft, setAddressDraft] = useState<AddressFormDraft | null>(null);
  const [addressErrors, setAddressErrors] = useState<Record<string, string>>({});

  const [preferredContactMethod, setPreferredContactMethod] = useState<ContactMethodPreference>(
    initialSnapshot?.preferredContactMethod ?? 'whatsapp'
  );
  const [notifications, setNotifications] = useState<NotificationPreferences>(
    initialSnapshot?.notifications ?? {
      orderAndDispatchUpdates: true,
      sellerAndStoreAlerts: false,
      marketplacePromotions: false,
    }
  );

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [unsavedPromptAction, setUnsavedPromptAction] = useState<'account' | 'settings' | null>(null);

  // Re-sync when authenticated user ID changes (e.g. account switch or mount restore)
  useEffect(() => {
    if (!initialSnapshot) return;
    setAvatarUrl(initialSnapshot.avatarUrl);
    setFullName(initialSnapshot.fullName);
    setPhone(initialSnapshot.phone);
    setWhatsappNumber(initialSnapshot.whatsappNumber);
    setProvince(initialSnapshot.province);
    setTownCity(initialSnapshot.townCity);
    const provinceTowns = getTownsForPngProvince(initialSnapshot.province);
    setManualTownMode(
      Boolean(
        initialSnapshot.townCity &&
          provinceTowns.length > 0 &&
          !provinceTowns.includes(initialSnapshot.townCity)
      )
    );
    setStreetAddress(initialSnapshot.streetAddress);
    setDeliveryAddresses(initialSnapshot.deliveryAddresses);
    setPreferredContactMethod(initialSnapshot.preferredContactMethod);
    setNotifications(initialSnapshot.notifications);
    setFieldErrors({});
    setPhotoError(null);
    setAddressActionError(null);
  }, [currentUser?.id]);

  // Load persisted profile & delivery addresses from backend/Supabase on mount
  useEffect(() => {
    if (!currentUser?.id || !hasSessionAuth) return;
    let active = true;
    setAddressesLoading(true);
    setAddressActionError(null);

    const headers: Record<string, string> = {
      'X-Requested-With': 'XMLHttpRequest',
    };
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }

    fetch('/api/customer/profile', {
      headers,
      credentials: 'same-origin',
    })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as {
          user?: PublicUser;
          addresses?: DeliveryAddressEntry[];
          addressesTableMissing?: boolean;
        };
      })
      .then((data) => {
        if (!active || !data) return;
        const loadedAddresses = Array.isArray(data.addresses) ? data.addresses : [];
        setServerAddresses(loadedAddresses);
        setDeliveryAddresses(loadedAddresses);
        if (data.addressesTableMissing) {
          setSchemaNotice(
            'Apply supabase/migrations/008_edit_profile_and_addresses.sql in Supabase SQL Editor to enable multi-address and extended profile storage.'
          );
        }
        if (data.user) {
          const u = data.user;
          const syncedProvince = normalizePngProvince(u.defaultAddress.province);
          const syncedCity = (u.defaultAddress.city || '').trim();
          const syncedAddress = (u.defaultAddress.address || '').trim();
          const nextAvatar = u.avatarUrl ?? null;
          const nextWhatsapp = u.whatsappNumber ?? u.phone ?? '';
          const nextMethod = u.preferredContactMethod ?? 'whatsapp';
          const nextNotifications = u.notifications ?? {
            orderAndDispatchUpdates: true,
            sellerAndStoreAlerts: u.role === 'seller',
            marketplacePromotions: false,
          };

          setAvatarUrl(nextAvatar);
          setFullName(u.fullName || '');
          setPhone(u.phone || '');
          setWhatsappNumber(nextWhatsapp);
          setProvince(syncedProvince);
          setTownCity(syncedCity);
          setStreetAddress(syncedAddress);
          setPreferredContactMethod(nextMethod);
          setNotifications(nextNotifications);
          onProfileSaved(u, {
            avatarUrl: nextAvatar,
            whatsappNumber: nextWhatsapp,
            preferredContactMethod: nextMethod,
            notifications: nextNotifications,
            deliveryAddresses: loadedAddresses,
          });
        }
      })
      .catch(() => {
        // Keep current state if offline
      })
      .finally(() => {
        if (active) setAddressesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [currentUser?.id, authToken, hasSessionAuth]);

  const isDirty = useMemo(() => {
    if (!initialSnapshot) return false;
    const currentComparable = JSON.stringify({
      avatarUrl,
      fullName: fullName.trim(),
      phone: phone.trim(),
      whatsappNumber: whatsappNumber.trim(),
      province: province.trim(),
      townCity: townCity.trim(),
      streetAddress: streetAddress.trim(),
      preferredContactMethod,
      notifications,
      deliveryAddresses,
    });
    const initialComparable = JSON.stringify({
      avatarUrl: initialSnapshot.avatarUrl,
      fullName: initialSnapshot.fullName.trim(),
      phone: initialSnapshot.phone.trim(),
      whatsappNumber: initialSnapshot.whatsappNumber.trim(),
      province: initialSnapshot.province.trim(),
      townCity: initialSnapshot.townCity.trim(),
      streetAddress: initialSnapshot.streetAddress.trim(),
      preferredContactMethod: initialSnapshot.preferredContactMethod,
      notifications: initialSnapshot.notifications,
      deliveryAddresses: initialSnapshot.deliveryAddresses,
    });
    return currentComparable !== initialComparable || addressDraft !== null;
  }, [
    initialSnapshot,
    avatarUrl,
    fullName,
    phone,
    whatsappNumber,
    province,
    townCity,
    streetAddress,
    preferredContactMethod,
    notifications,
    deliveryAddresses,
    addressDraft,
  ]);

  // Browser navigation guard when unsaved changes exist
  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  if (!currentUser || !hasSessionAuth) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 pb-24">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-[#B91C2B]">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-slate-900">Sign in to edit your profile</h1>
          <p className="mt-1.5 text-xs text-slate-600">
            Only authenticated KinaMall account holders can view or update personal profile details and delivery addresses.
          </p>
          <button
            type="button"
            onClick={onRequireLogin}
            className="mt-5 rounded-lg bg-[#B91C2B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#991522] cursor-pointer"
          >
            Sign In to KinaMall
          </button>
        </div>
      </div>
    );
  }

  const userInitials =
    (fullName || currentUser.fullName)
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'KM';

  const completionChecklist = [
    { label: 'Profile photo', done: isSafeImageSrc(avatarUrl) },
    { label: 'Full name', done: fullName.trim().length >= 2 },
    { label: 'Account email', done: Boolean(currentUser.email.trim()) },
    { label: 'Phone number', done: isValidPngPhone(phone) },
    { label: 'WhatsApp number', done: isValidPngPhone(whatsappNumber) },
    { label: 'Province', done: Boolean(province.trim()) },
    { label: 'Town / City', done: Boolean(townCity.trim()) },
    { label: 'Street / Suburb / Village', done: Boolean(streetAddress.trim()) },
    { label: 'Saved delivery address', done: deliveryAddresses.length > 0 },
  ];
  const completedCount = completionChecklist.filter((item) => item.done).length;
  const completionPct = Math.round((completedCount / completionChecklist.length) * 100);
  const missingItems = completionChecklist.filter((item) => !item.done).map((item) => item.label);

  const provinceTowns = getTownsForPngProvince(province);
  const showProvinceDropdownList = provinceTowns.length > 0 && !manualTownMode;

  const handlePhotoFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhotoError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
      setPhotoError('Please choose a PNG, JPG, or WebP image file.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setPhotoError('Profile picture must be 2 MB or smaller.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : null;
      if (isSafeImageSrc(result)) {
        setAvatarUrl(result);
        setSaveSuccess(null);
      } else {
        setPhotoError('Could not read the selected image file.');
      }
    };
    reader.onerror = () => {
      setPhotoError('Failed to load the selected image.');
    };
    reader.readAsDataURL(file);
  };

  const handleProvinceChange = (nextProvince: string) => {
    setProvince(nextProvince);
    setFieldErrors((prev) => ({ ...prev, province: '' }));
    const nextTowns = getTownsForPngProvince(nextProvince);
    if (nextTowns.length > 0) {
      if (!nextTowns.includes(townCity)) {
        setTownCity(nextTowns[0]);
      }
      setManualTownMode(false);
    } else {
      setManualTownMode(true);
    }
  };

  const openNewAddressForm = () => {
    setAddressErrors({});
    setAddressDraft({
      id: null,
      recipientName: fullName.trim() || currentUser.fullName,
      contactPhone: phone.trim() || currentUser.phone,
      province: province || 'National Capital District',
      townCity: townCity || 'Port Moresby',
      manualTownMode: false,
      streetAddress: '',
      deliveryInstructions: '',
      isDefault: deliveryAddresses.length === 0,
    });
  };

  const openEditAddressForm = (entry: DeliveryAddressEntry) => {
    setAddressErrors({});
    const townsForEntry = getTownsForPngProvince(entry.province);
    const isCustomTown =
      Boolean(entry.townCity) && townsForEntry.length > 0 && !townsForEntry.includes(entry.townCity);
    setAddressDraft({
      id: entry.id,
      recipientName: entry.recipientName,
      contactPhone: entry.contactPhone,
      province: entry.province,
      townCity: entry.townCity,
      manualTownMode: isCustomTown || townsForEntry.length === 0,
      streetAddress: entry.streetAddress,
      deliveryInstructions: entry.deliveryInstructions,
      isDefault: entry.isDefault,
    });
  };

  const saveAddressDraft = async () => {
    if (!addressDraft || !hasSessionAuth) return;
    const errors: Record<string, string> = {};
    if (addressDraft.recipientName.trim().length < 2) {
      errors.recipientName = 'Enter the recipient’s full name.';
    }
    if (!isValidPngPhone(addressDraft.contactPhone)) {
      errors.contactPhone = 'Enter a valid PNG contact phone number (e.g. +675 7123 4490).';
    }
    if (!addressDraft.province.trim()) {
      errors.province = 'Select a province.';
    }
    if (!addressDraft.townCity.trim()) {
      errors.townCity = 'Select or enter a town or city.';
    }
    if (addressDraft.streetAddress.trim().length < 4) {
      errors.streetAddress = 'Enter a village, suburb, or street address.';
    }

    if (Object.keys(errors).length > 0) {
      setAddressErrors(errors);
      return;
    }

    setAddressBusy(true);
    setAddressActionError(null);
    setSaveSuccess(null);

    try {
      const endpoint = addressDraft.id
        ? `/api/customer/addresses/${encodeURIComponent(addressDraft.id)}`
        : '/api/customer/addresses';
      const method = addressDraft.id ? 'PATCH' : 'POST';

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const res = await fetch(endpoint, {
        method,
        headers,
        credentials: 'same-origin',
        body: JSON.stringify({
          recipientName: addressDraft.recipientName.trim(),
          contactPhone: addressDraft.contactPhone.trim(),
          province: addressDraft.province.trim(),
          townCity: addressDraft.townCity.trim(),
          streetAddress: addressDraft.streetAddress.trim(),
          deliveryInstructions: addressDraft.deliveryInstructions.trim(),
          isDefault: addressDraft.isDefault || deliveryAddresses.length === 0,
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || 'Could not save delivery address.');
      }

      const nextList = Array.isArray(payload.addresses)
        ? (payload.addresses as DeliveryAddressEntry[])
        : [];
      setServerAddresses(nextList);
      setDeliveryAddresses(nextList);
      setAddressDraft(null);
      setAddressErrors({});
      setSaveSuccess(
        addressDraft.id
          ? 'Delivery address updated.'
          : 'New PNG delivery address added to your account.'
      );
    } catch (err) {
      setAddressActionError(
        err instanceof Error ? err.message : 'Unable to save delivery address.'
      );
    } finally {
      setAddressBusy(false);
    }
  };

  const setDefaultAddress = async (addressId: string) => {
    if (!hasSessionAuth) return;
    setAddressBusy(true);
    setAddressActionError(null);
    setSaveSuccess(null);

    try {
      const headers: Record<string, string> = {
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const res = await fetch(
        `/api/customer/addresses/${encodeURIComponent(addressId)}/default`,
        {
          method: 'POST',
          headers,
          credentials: 'same-origin',
        }
      );
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || 'Could not set default delivery address.');
      }
      const nextList = Array.isArray(payload.addresses)
        ? (payload.addresses as DeliveryAddressEntry[])
        : [];
      setServerAddresses(nextList);
      setDeliveryAddresses(nextList);
      setSaveSuccess('Default delivery address updated.');
    } catch (err) {
      setAddressActionError(
        err instanceof Error ? err.message : 'Unable to set default delivery address.'
      );
    } finally {
      setAddressBusy(false);
    }
  };

  const deleteAddress = async (addressId: string) => {
    if (!hasSessionAuth) return;
    setAddressBusy(true);
    setAddressActionError(null);
    setSaveSuccess(null);

    try {
      const headers: Record<string, string> = {
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const res = await fetch(`/api/customer/addresses/${encodeURIComponent(addressId)}`, {
        method: 'DELETE',
        headers,
        credentials: 'same-origin',
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || 'Could not delete delivery address.');
      }
      const nextList = Array.isArray(payload.addresses)
        ? (payload.addresses as DeliveryAddressEntry[])
        : [];
      setServerAddresses(nextList);
      setDeliveryAddresses(nextList);
      if (addressDraft?.id === addressId) {
        setAddressDraft(null);
      }
      setSaveSuccess('Delivery address removed.');
    } catch (err) {
      setAddressActionError(
        err instanceof Error ? err.message : 'Unable to delete delivery address.'
      );
    } finally {
      setAddressBusy(false);
    }
  };

  const validateMainForm = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (fullName.trim().length < 2) {
      nextErrors.fullName = 'Full name must be at least 2 characters.';
    }
    if (!isValidPngPhone(phone)) {
      nextErrors.phone = 'Enter a valid PNG phone number (e.g. +675 7123 4490).';
    }
    if (whatsappNumber.trim() && !isValidPngPhone(whatsappNumber)) {
      nextErrors.whatsappNumber = 'Enter a valid WhatsApp number or leave blank.';
    }
    if (!province.trim()) {
      nextErrors.province = 'Please select your PNG province.';
    }
    if (!townCity.trim()) {
      nextErrors.townCity = 'Please select or enter your town or city.';
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSaveChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveSuccess(null);
    setSaveError(null);
    setSchemaNotice(null);

    if (addressDraft) {
      setSaveError('Please finish saving or cancel the delivery address form before saving your profile.');
      return;
    }

    if (!validateMainForm()) {
      setSaveError('Please review the highlighted fields before saving.');
      return;
    }

    setSaving(true);
    try {
      let persistedAvatarUrl: string | null = avatarUrl;
      let avatarUser: PublicUser | null = null;
      let schemaUpgradeNeeded = false;

      const authHeaders: Record<string, string> = {
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (authToken) {
        authHeaders.Authorization = `Bearer ${authToken}`;
      }

      if (avatarUrl && avatarUrl.startsWith('data:image/')) {
        const avatarRes = await fetch('/api/customer/profile/avatar', {
          method: 'POST',
          headers: {
            ...authHeaders,
            'Content-Type': 'application/json',
          },
          credentials: 'same-origin',
          body: JSON.stringify({ dataUrl: avatarUrl }),
        });
        const avatarPayload = await avatarRes.json();
        if (!avatarRes.ok) {
          throw new Error(avatarPayload.error || 'Could not upload profile photo.');
        }
        persistedAvatarUrl = avatarPayload.avatarUrl ?? null;
        avatarUser = avatarPayload.user ?? null;
        if (avatarPayload.schemaUpgradeRequired) {
          schemaUpgradeNeeded = true;
        }
      } else if (avatarUrl === null && initialSnapshot?.avatarUrl) {
        const delRes = await fetch('/api/customer/profile/avatar', {
          method: 'DELETE',
          headers: authHeaders,
          credentials: 'same-origin',
        });
        const delPayload = await delRes.json();
        if (!delRes.ok) {
          throw new Error(delPayload.error || 'Could not remove profile photo.');
        }
        persistedAvatarUrl = null;
        avatarUser = delPayload.user ?? null;
        if (delPayload.schemaUpgradeRequired) {
          schemaUpgradeNeeded = true;
        }
      }

      const res = await fetch('/api/customer/profile', {
        method: 'PATCH',
        headers: {
          ...authHeaders,
          'Content-Type': 'application/json',
        },
        credentials: 'same-origin',
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          whatsappNumber: whatsappNumber.trim(),
          preferredContactMethod,
          notifications,
          defaultAddress: {
            address: streetAddress.trim(),
            city: townCity.trim(),
            province: province.trim(),
            postalCode: currentUser.defaultAddress.postalCode || '121',
          },
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || 'Could not update profile.');
      }
      if (payload.schemaUpgradeRequired) {
        schemaUpgradeNeeded = true;
      }

      const updatedUser: PublicUser = {
        ...(payload.user as PublicUser),
        avatarUrl:
          persistedAvatarUrl ?? (payload.user as PublicUser).avatarUrl ?? avatarUser?.avatarUrl ?? null,
        whatsappNumber:
          (payload.user as PublicUser).whatsappNumber ?? whatsappNumber.trim(),
        preferredContactMethod:
          (payload.user as PublicUser).preferredContactMethod ?? preferredContactMethod,
        notifications: (payload.user as PublicUser).notifications ?? notifications,
      };

      const syncedProvince = normalizePngProvince(updatedUser.defaultAddress.province);
      const syncedCity = (updatedUser.defaultAddress.city || '').trim();
      const syncedAddress = (updatedUser.defaultAddress.address || '').trim();

      setAvatarUrl(updatedUser.avatarUrl ?? null);
      setFullName(updatedUser.fullName || '');
      setPhone(updatedUser.phone || '');
      setWhatsappNumber(updatedUser.whatsappNumber ?? '');
      setProvince(syncedProvince);
      setTownCity(syncedCity);
      setStreetAddress(syncedAddress);
      setPreferredContactMethod(updatedUser.preferredContactMethod ?? 'whatsapp');
      setNotifications(updatedUser.notifications ?? notifications);

      const nextExtended: ExtendedProfileState = {
        avatarUrl: updatedUser.avatarUrl ?? null,
        whatsappNumber: updatedUser.whatsappNumber ?? '',
        preferredContactMethod: updatedUser.preferredContactMethod ?? 'whatsapp',
        notifications: updatedUser.notifications ?? notifications,
        deliveryAddresses,
      };

      onProfileSaved(updatedUser, nextExtended);
      setSaveSuccess('Your KinaMall profile, PNG location, and contact preferences have been saved.');
      if (schemaUpgradeNeeded) {
        setSchemaNotice(
          'Core profile fields saved. Run supabase/migrations/008_edit_profile_and_addresses.sql in Supabase SQL Editor to persist new extended columns.'
        );
      }
      setUnsavedPromptAction(null);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to save profile changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleNavigateAway = (destination: 'account' | 'settings') => {
    if (isDirty) {
      setUnsavedPromptAction(destination);
      return;
    }
    if (destination === 'settings') {
      onGoToSettings();
    } else {
      onBackToAccount();
    }
  };

  const confirmDiscardAndLeave = () => {
    const dest = unsavedPromptAction;
    setUnsavedPromptAction(null);
    if (dest === 'settings') {
      onGoToSettings();
    } else {
      onBackToAccount();
    }
  };

  const draftProvinceTowns = addressDraft ? getTownsForPngProvince(addressDraft.province) : [];

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 pb-28 md:px-6 md:py-8">
      {/* Top Breadcrumb & Page Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <button
            type="button"
            onClick={() => handleNavigateAway('account')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#B91C2B] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to My Account</span>
          </button>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">Edit Profile</h1>
          <p className="mt-1 text-xs text-slate-600">
            Update your personal identity, Papua New Guinea location, delivery addresses, and contact preferences.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-end">
          <button
            type="button"
            onClick={() => handleNavigateAway('account')}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="edit-profile-form"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C2B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#991522] disabled:opacity-50 cursor-pointer"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </div>

      {/* Unsaved Changes In-App Confirmation */}
      {unsavedPromptAction && (
        <div
          role="alertdialog"
          aria-labelledby="unsaved-warning-title"
          className="mt-5 flex flex-col justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <p id="unsaved-warning-title" className="text-xs font-bold text-amber-950">
                You have unsaved profile changes
              </p>
              <p className="mt-0.5 text-xs text-amber-900">
                Leave without saving? Any edits made on this page will be discarded.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setUnsavedPromptAction(null)}
              className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100 cursor-pointer"
            >
              Keep Editing
            </button>
            <button
              type="button"
              onClick={confirmDiscardAndLeave}
              className="rounded-lg bg-[#B91C2B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#991522] cursor-pointer"
            >
              Discard Changes
            </button>
          </div>
        </div>
      )}

      {/* Save Feedback Banners */}
      {saveSuccess && (
        <div
          role="status"
          className="mt-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900"
        >
          <Check className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>{saveSuccess}</span>
        </div>
      )}
      {schemaNotice && (
        <div
          role="status"
          className="mt-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span>{schemaNotice}</span>
        </div>
      )}
      {saveError && (
        <div
          role="alert"
          className="mt-5 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-[#B91C2B]" aria-hidden="true" />
          <span>{saveError}</span>
        </div>
      )}

      {/* Profile Completion Card */}
      <section
        aria-label="Profile completion"
        className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Profile Completion</h2>
            <p className="mt-0.5 text-xs text-slate-600">
              {completionPct === 100
                ? 'Your KinaMall profile is complete for fast checkout and deliveries across PNG.'
                : `Optional fields never block shopping. Next to complete: ${missingItems.slice(0, 3).join(', ')}.`}
            </p>
          </div>
          <span className="tabular-nums text-sm font-bold text-[#B91C2B]">
            {completionPct}% complete
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={completionPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Profile completion percentage"
          className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200"
        >
          <div
            className="h-full rounded-full bg-[#B91C2B] transition-all duration-300"
            style={{ width: `${completionPct}%` }}
          />
        </div>
      </section>

      <form id="edit-profile-form" onSubmit={handleSaveChanges} noValidate className="mt-6 space-y-6">
        {/* SECTION A — PROFILE PHOTO */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              {isSafeImageSrc(avatarUrl) ? (
                <img
                  src={avatarUrl || ''}
                  alt={`${fullName || currentUser.fullName} profile preview`}
                  referrerPolicy="no-referrer"
                  className="h-20 w-20 shrink-0 rounded-2xl border border-slate-200 object-cover"
                />
              ) : (
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-[#B91C2B] text-xl font-bold text-white shadow-xs">
                  {userInitials}
                </div>
              )}

              <div>
                <h2 className="text-base font-bold text-slate-900">Profile Photo</h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  PNG, JPG, or WebP up to 2 MB. Initials appear whenever no photo is set.
                </p>
                {avatarUrl !== initialSnapshot?.avatarUrl && (
                  <p className="mt-1.5 text-xs font-semibold text-[#B91C2B]">
                    Preview ready — click Save Changes to apply.
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handlePhotoFileSelected}
                aria-label="Upload profile picture"
                className="sr-only"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{avatarUrl ? 'Replace Photo' : 'Upload Photo'}</span>
              </button>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setAvatarUrl(null);
                    setPhotoError(null);
                    setSaveSuccess(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-[#B91C2B] hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Remove Photo</span>
                </button>
              )}
            </div>
          </div>

          {photoError && (
            <p role="alert" className="mt-3 text-xs font-medium text-[#B91C2B]">
              {photoError}
            </p>
          )}
        </section>

        {/* SECTION B — PERSONAL INFORMATION */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-[#B91C2B]">
                <User className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">Personal Information</h2>
                <p className="text-xs text-slate-500">
                  Your name and PNG contact details used across orders and storefront communications.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="profile-full-name" className="block text-xs font-medium text-slate-700">
                Full Name <span className="text-[#B91C2B]">*</span>
              </label>
              <input
                id="profile-full-name"
                type="text"
                required
                autoComplete="name"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, fullName: '' }));
                  setSaveSuccess(null);
                }}
                placeholder="Grace Kila"
                aria-invalid={Boolean(fieldErrors.fullName)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
              {fieldErrors.fullName && (
                <p role="alert" className="mt-1 text-[11px] text-[#B91C2B]">
                  {fieldErrors.fullName}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="profile-email" className="block text-xs font-medium text-slate-700">
                Email Address <span className="text-slate-400">(Account Authentication)</span>
              </label>
              <div className="relative mt-1">
                <input
                  id="profile-email"
                  type="email"
                  readOnly
                  value={currentUser.email}
                  aria-readonly="true"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-3 pr-9 text-sm text-slate-600 cursor-not-allowed"
                />
                <Lock
                  className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Protected login email. Security and password updates live in Account Settings.
              </p>
            </div>

            <div>
              <label htmlFor="profile-phone" className="block text-xs font-medium text-slate-700">
                Phone Number <span className="text-[#B91C2B]">*</span>
              </label>
              <input
                id="profile-phone"
                type="tel"
                required
                autoComplete="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, phone: '' }));
                  setSaveSuccess(null);
                }}
                placeholder="+675 7123 4490"
                aria-invalid={Boolean(fieldErrors.phone)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
              {fieldErrors.phone ? (
                <p role="alert" className="mt-1 text-[11px] text-[#B91C2B]">
                  {fieldErrors.phone}
                </p>
              ) : (
                <p className="mt-1 text-[11px] text-slate-500">PNG mobile or landline format.</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="profile-whatsapp" className="block text-xs font-medium text-slate-700">
                  WhatsApp Number <span className="text-slate-400">(Optional)</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setWhatsappNumber(phone);
                    setFieldErrors((prev) => ({ ...prev, whatsappNumber: '' }));
                    setSaveSuccess(null);
                  }}
                  className="text-[11px] font-semibold text-[#B91C2B] hover:underline cursor-pointer"
                >
                  Same as phone
                </button>
              </div>
              <input
                id="profile-whatsapp"
                type="tel"
                value={whatsappNumber}
                onChange={(e) => {
                  setWhatsappNumber(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, whatsappNumber: '' }));
                  setSaveSuccess(null);
                }}
                placeholder="+675 7123 4490"
                aria-invalid={Boolean(fieldErrors.whatsappNumber)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
              {fieldErrors.whatsappNumber && (
                <p role="alert" className="mt-1 text-[11px] text-[#B91C2B]">
                  {fieldErrors.whatsappNumber}
                </p>
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-slate-500 shrink-0" aria-hidden="true" />
              <span>Need to manage password or security settings?</span>
            </div>
            <button
              type="button"
              onClick={() => handleNavigateAway('settings')}
              className="font-semibold text-[#B91C2B] hover:underline cursor-pointer"
            >
              Open Account Settings
            </button>
          </div>
        </section>

        {/* SECTION C — LOCATION INFORMATION (PNG) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-[#B91C2B]">
              <MapPin className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Papua New Guinea Location</h2>
              <p className="text-xs text-slate-500">
                Your home or primary business province, town, and local street or village description.
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="profile-province" className="block text-xs font-medium text-slate-700">
                Province <span className="text-[#B91C2B]">*</span>
              </label>
              <select
                id="profile-province"
                value={province}
                onChange={(e) => handleProvinceChange(e.target.value)}
                aria-invalid={Boolean(fieldErrors.province)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="">Select province</option>
                {PNG_PROVINCES_AND_TOWNS.map((item) => (
                  <option key={item.province} value={item.province}>
                    {item.province}
                  </option>
                ))}
                {province &&
                  !PNG_PROVINCES_AND_TOWNS.some((item) => item.province === province) && (
                    <option value={province}>{province}</option>
                  )}
              </select>
              {fieldErrors.province && (
                <p role="alert" className="mt-1 text-[11px] text-[#B91C2B]">
                  {fieldErrors.province}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="profile-town-city" className="block text-xs font-medium text-slate-700">
                  Town / City <span className="text-[#B91C2B]">*</span>
                </label>
                {provinceTowns.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setManualTownMode((prev) => !prev);
                      if (manualTownMode && provinceTowns.length > 0 && !townCity.trim()) {
                        setTownCity(provinceTowns[0]);
                      }
                    }}
                    className="text-[11px] font-semibold text-[#B91C2B] hover:underline cursor-pointer"
                  >
                    {manualTownMode ? 'Choose from list' : 'Enter manually'}
                  </button>
                )}
              </div>

              {showProvinceDropdownList ? (
                <select
                  id="profile-town-city"
                  value={provinceTowns.includes(townCity) ? townCity : '__manual__'}
                  onChange={(e) => {
                    if (e.target.value === '__manual__') {
                      setManualTownMode(true);
                      setTownCity('');
                    } else {
                      setTownCity(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, townCity: '' }));
                      setSaveSuccess(null);
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.townCity)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="">Select town / city</option>
                  {provinceTowns.map((town) => (
                    <option key={town} value={town}>
                      {town}
                    </option>
                  ))}
                  <option value="__manual__">Other town / city (enter manually)</option>
                </select>
              ) : (
                <input
                  id="profile-town-city"
                  type="text"
                  value={townCity}
                  onChange={(e) => {
                    setTownCity(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, townCity: '' }));
                    setSaveSuccess(null);
                  }}
                  placeholder="e.g. Port Moresby, Lae, or Alotau"
                  aria-invalid={Boolean(fieldErrors.townCity)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              )}

              {fieldErrors.townCity && (
                <p role="alert" className="mt-1 text-[11px] text-[#B91C2B]">
                  {fieldErrors.townCity}
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="profile-street-address" className="block text-xs font-medium text-slate-700">
                Village / Suburb / Street Address <span className="text-slate-400">(Optional)</span>
              </label>
              <input
                id="profile-street-address"
                type="text"
                autoComplete="street-address"
                value={streetAddress}
                onChange={(e) => {
                  setStreetAddress(e.target.value);
                  setSaveSuccess(null);
                }}
                placeholder="e.g. Section 44, Lot 12, Waigani or Hanuabada Village"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
          </div>
        </section>

        {/* SECTION D — DELIVERY ADDRESSES */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-[#B91C2B]">
                <Truck className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">Delivery Addresses</h2>
                <p className="text-xs text-slate-500">
                  Save home, workplace, or family drop-off addresses separately from your main profile location.
                </p>
              </div>
            </div>

            {!addressDraft && (
              <button
                type="button"
                onClick={openNewAddressForm}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C2B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#991522] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add New Address</span>
              </button>
            )}
          </div>

          {addressActionError && (
            <div
              role="alert"
              className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-900"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#B91C2B]" aria-hidden="true" />
              <span>{addressActionError}</span>
            </div>
          )}

          {addressesLoading && deliveryAddresses.length === 0 ? (
            <div className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-6 text-xs text-slate-600">
              <Loader2 className="h-4 w-4 animate-spin text-[#B91C2B]" aria-hidden="true" />
              <span>Loading saved delivery addresses...</span>
            </div>
          ) : deliveryAddresses.length === 0 && !addressDraft ? (
            <div className="mt-5 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
              <p className="text-xs font-semibold text-slate-900">No delivery addresses saved yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Add one or more PNG delivery addresses for faster checkout and courier drop-offs.
              </p>
              <button
                type="button"
                onClick={openNewAddressForm}
                disabled={addressBusy}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#B91C2B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#991522] disabled:opacity-50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add New Address</span>
              </button>
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
              {deliveryAddresses.map((entry) => (
                <div
                  key={entry.id}
                  className={`flex flex-col justify-between rounded-xl border p-4 ${
                    entry.isDefault
                      ? 'border-[#B91C2B] bg-rose-50/25'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-slate-900">{entry.recipientName}</p>
                      {entry.isDefault && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B91C2B]">
                          <Check className="h-3 w-3" aria-hidden="true" />
                          <span>Default Address</span>
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-slate-700">{entry.contactPhone}</p>
                    <p className="mt-2 text-xs text-slate-600">{entry.streetAddress}</p>
                    <p className="text-xs text-slate-600">
                      {entry.townCity}, {entry.province}
                    </p>
                    {entry.deliveryInstructions && (
                      <p className="mt-2 text-[11px] text-slate-500">
                        Instructions: {entry.deliveryInstructions}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      disabled={addressBusy}
                      onClick={() => openEditAddressForm(entry)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                    >
                      <Edit3 className="h-3 w-3" aria-hidden="true" />
                      <span>Edit Address</span>
                    </button>
                    {!entry.isDefault && (
                      <button
                        type="button"
                        disabled={addressBusy}
                        onClick={() => setDefaultAddress(entry.id)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                      >
                        Set as Default Address
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={addressBusy}
                      onClick={() => deleteAddress(entry.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-[#B91C2B] hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>Delete Address</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Inline Delivery Address Editor */}
          {addressDraft && (
            <div className="mt-5 rounded-xl border border-slate-300 bg-slate-50/70 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  {addressDraft.id ? 'Edit Delivery Address' : 'Add New Delivery Address'}
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    setAddressDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            recipientName: fullName.trim() || prev.recipientName,
                            contactPhone: phone.trim() || prev.contactPhone,
                            province: province || prev.province,
                            townCity: townCity || prev.townCity,
                            manualTownMode,
                            streetAddress: streetAddress.trim() || prev.streetAddress,
                          }
                        : prev
                    )
                  }
                  className="text-xs font-semibold text-[#B91C2B] hover:underline cursor-pointer"
                >
                  Copy from My Location
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="addr-recipient" className="block text-xs font-medium text-slate-700">
                    Recipient Full Name <span className="text-[#B91C2B]">*</span>
                  </label>
                  <input
                    id="addr-recipient"
                    type="text"
                    value={addressDraft.recipientName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAddressDraft((prev) => (prev ? { ...prev, recipientName: val } : prev));
                      setAddressErrors((prev) => ({ ...prev, recipientName: '' }));
                    }}
                    placeholder="Grace Kila"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                  {addressErrors.recipientName && (
                    <p role="alert" className="mt-1 text-[11px] text-[#B91C2B]">
                      {addressErrors.recipientName}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="addr-phone" className="block text-xs font-medium text-slate-700">
                    Contact Phone Number <span className="text-[#B91C2B]">*</span>
                  </label>
                  <input
                    id="addr-phone"
                    type="tel"
                    value={addressDraft.contactPhone}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAddressDraft((prev) => (prev ? { ...prev, contactPhone: val } : prev));
                      setAddressErrors((prev) => ({ ...prev, contactPhone: '' }));
                    }}
                    placeholder="+675 7123 4490"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                  {addressErrors.contactPhone && (
                    <p role="alert" className="mt-1 text-[11px] text-[#B91C2B]">
                      {addressErrors.contactPhone}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="addr-province" className="block text-xs font-medium text-slate-700">
                    Province <span className="text-[#B91C2B]">*</span>
                  </label>
                  <select
                    id="addr-province"
                    value={addressDraft.province}
                    onChange={(e) => {
                      const nextProv = e.target.value;
                      const nextTowns = getTownsForPngProvince(nextProv);
                      setAddressDraft((prev) =>
                        prev
                          ? {
                              ...prev,
                              province: nextProv,
                              townCity: nextTowns.length > 0 ? nextTowns[0] : prev.townCity,
                              manualTownMode: nextTowns.length === 0,
                            }
                          : prev
                      );
                      setAddressErrors((prev) => ({ ...prev, province: '' }));
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">Select province</option>
                    {PNG_PROVINCES_AND_TOWNS.map((item) => (
                      <option key={item.province} value={item.province}>
                        {item.province}
                      </option>
                    ))}
                  </select>
                  {addressErrors.province && (
                    <p role="alert" className="mt-1 text-[11px] text-[#B91C2B]">
                      {addressErrors.province}
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="addr-town" className="block text-xs font-medium text-slate-700">
                      Town / City <span className="text-[#B91C2B]">*</span>
                    </label>
                    {draftProvinceTowns.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setAddressDraft((prev) =>
                            prev ? { ...prev, manualTownMode: !prev.manualTownMode } : prev
                          )
                        }
                        className="text-[11px] font-semibold text-[#B91C2B] hover:underline cursor-pointer"
                      >
                        {addressDraft.manualTownMode ? 'Choose from list' : 'Enter manually'}
                      </button>
                    )}
                  </div>

                  {draftProvinceTowns.length > 0 && !addressDraft.manualTownMode ? (
                    <select
                      id="addr-town"
                      value={
                        draftProvinceTowns.includes(addressDraft.townCity)
                          ? addressDraft.townCity
                          : '__manual__'
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '__manual__') {
                          setAddressDraft((prev) =>
                            prev ? { ...prev, manualTownMode: true, townCity: '' } : prev
                          );
                        } else {
                          setAddressDraft((prev) => (prev ? { ...prev, townCity: val } : prev));
                          setAddressErrors((prev) => ({ ...prev, townCity: '' }));
                        }
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="">Select town / city</option>
                      {draftProvinceTowns.map((town) => (
                        <option key={town} value={town}>
                          {town}
                        </option>
                      ))}
                      <option value="__manual__">Other town / city (enter manually)</option>
                    </select>
                  ) : (
                    <input
                      id="addr-town"
                      type="text"
                      value={addressDraft.townCity}
                      onChange={(e) => {
                        const val = e.target.value;
                        setAddressDraft((prev) => (prev ? { ...prev, townCity: val } : prev));
                        setAddressErrors((prev) => ({ ...prev, townCity: '' }));
                      }}
                      placeholder="Enter town or city"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  )}
                  {addressErrors.townCity && (
                    <p role="alert" className="mt-1 text-[11px] text-[#B91C2B]">
                      {addressErrors.townCity}
                    </p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="addr-street" className="block text-xs font-medium text-slate-700">
                    Village / Suburb / Street Address <span className="text-[#B91C2B]">*</span>
                  </label>
                  <input
                    id="addr-street"
                    type="text"
                    value={addressDraft.streetAddress}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAddressDraft((prev) => (prev ? { ...prev, streetAddress: val } : prev));
                      setAddressErrors((prev) => ({ ...prev, streetAddress: '' }));
                    }}
                    placeholder="e.g. Tabari Place, Boroko or Section 14, Lot 3"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                  {addressErrors.streetAddress && (
                    <p role="alert" className="mt-1 text-[11px] text-[#B91C2B]">
                      {addressErrors.streetAddress}
                    </p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="addr-notes" className="block text-xs font-medium text-slate-700">
                    Additional Delivery Instructions <span className="text-slate-400">(Optional)</span>
                  </label>
                  <textarea
                    id="addr-notes"
                    rows={2}
                    value={addressDraft.deliveryInstructions}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAddressDraft((prev) =>
                        prev ? { ...prev, deliveryInstructions: val } : prev
                      );
                    }}
                    placeholder="e.g. Call on arrival at the main security gate or leave with reception"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={addressDraft.isDefault}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setAddressDraft((prev) => (prev ? { ...prev, isDefault: checked } : prev));
                      }}
                      className="h-4 w-4 rounded border-slate-300 accent-[#B91C2B] cursor-pointer"
                    />
                    <span>Set as default delivery address</span>
                  </label>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={addressBusy}
                  onClick={saveAddressDraft}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                >
                  {addressBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                  <span>{addressDraft.id ? 'Update Address' : 'Save Address to List'}</span>
                </button>
                <button
                  type="button"
                  disabled={addressBusy}
                  onClick={() => {
                    setAddressDraft(null);
                    setAddressErrors({});
                    setAddressActionError(null);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>

        {/* SECTION E — CONTACT PREFERENCES */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-base font-bold text-slate-900">Contact &amp; Notification Preferences</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Choose how you prefer to be reached regarding orders and marketplace updates.
            </p>
          </div>

          <div className="mt-5">
            <p className="text-xs font-semibold text-slate-800">Preferred Contact Method</p>
            <div
              role="radiogroup"
              aria-label="Preferred contact method"
              className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-3"
            >
              {(
                [
                  {
                    id: 'whatsapp',
                    label: 'WhatsApp',
                    desc: 'Order confirmation & delivery updates',
                    Icon: MessageSquare,
                  },
                  {
                    id: 'phone',
                    label: 'Phone Call',
                    desc: 'Direct courier & seller arrival calls',
                    Icon: Phone,
                  },
                  {
                    id: 'email',
                    label: 'Email',
                    desc: 'Receipts & account summary notices',
                    Icon: Mail,
                  },
                ] as const
              ).map(({ id, label, desc, Icon }) => {
                const selected = preferredContactMethod === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      setPreferredContactMethod(id);
                      setSaveSuccess(null);
                    }}
                    className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#B91C2B] bg-rose-50/40 text-slate-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <Icon
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        selected ? 'text-[#B91C2B]' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-xs font-bold text-slate-900">{label}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">{desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-6 space-y-3 border-t border-slate-100 pt-5">
            <p className="text-xs font-semibold text-slate-800">Marketplace Notification Preferences</p>
            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={notifications.orderAndDispatchUpdates}
                onChange={(e) => {
                  setNotifications((prev) => ({
                    ...prev,
                    orderAndDispatchUpdates: e.target.checked,
                  }));
                  setSaveSuccess(null);
                }}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#B91C2B] cursor-pointer"
              />
              <span>
                <span className="font-semibold text-slate-900">Order &amp; dispatch updates</span>
                <span className="block text-[11px] text-slate-500">
                  Preference for order status milestones and courier handoff notifications.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={notifications.sellerAndStoreAlerts}
                onChange={(e) => {
                  setNotifications((prev) => ({
                    ...prev,
                    sellerAndStoreAlerts: e.target.checked,
                  }));
                  setSaveSuccess(null);
                }}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#B91C2B] cursor-pointer"
              />
              <span>
                <span className="font-semibold text-slate-900">Seller &amp; storefront alerts</span>
                <span className="block text-[11px] text-slate-500">
                  Preference for new storefront orders, stock alerts, and seller account notices.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={notifications.marketplacePromotions}
                onChange={(e) => {
                  setNotifications((prev) => ({
                    ...prev,
                    marketplacePromotions: e.target.checked,
                  }));
                  setSaveSuccess(null);
                }}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#B91C2B] cursor-pointer"
              />
              <span>
                <span className="font-semibold text-slate-900">Marketplace highlights &amp; PNG promotions</span>
                <span className="block text-[11px] text-slate-500">
                  Preference for featured local stores and seasonal KinaMall marketplace updates.
                </span>
              </span>
            </label>
          </div>
        </section>

        {/* Sticky Bottom Save / Cancel Bar */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:px-6">
          <p className="text-xs text-slate-600">
            {isDirty
              ? 'You have unsaved edits on this page.'
              : 'All profile details shown are up to date.'}
          </p>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleNavigateAway('account')}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C2B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#991522] disabled:opacity-50 cursor-pointer"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              <span>{saving ? 'Saving Changes...' : 'Save Changes'}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
