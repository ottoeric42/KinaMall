'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { EditProfileView } from '../../../../src/components/EditProfileView.tsx';
import { OfflineIndicator } from '../../../../src/components/OfflineIndicator.tsx';
import {
  adaptiveAuthStorage,
  getRememberMePreference,
  saveRememberedUser,
} from '../../../../src/lib/supabase.ts';
import type { DeliveryAddressEntry, ExtendedProfileState } from '../../../../src/types/profile.ts';
import type { PublicUser } from '../../../../src/types/storefront.ts';

const AUTH_TOKEN_STORAGE_KEY = 'kinamall_auth_token_v1';

interface EditProfileClientBridgeProps {
  user: PublicUser;
  initialAddresses: DeliveryAddressEntry[];
  initialAddressesTableMissing: boolean;
}

export const EditProfileClientBridge: React.FC<EditProfileClientBridgeProps> = ({
  user,
  initialAddresses,
  initialAddressesTableMissing,
}) => {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<PublicUser>(user);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [extendedProfile, setExtendedProfile] = useState<ExtendedProfileState>(() => ({
    avatarUrl: user.avatarUrl ?? null,
    whatsappNumber: user.whatsappNumber ?? user.phone ?? '',
    preferredContactMethod: user.preferredContactMethod ?? 'whatsapp',
    notifications: user.notifications ?? {
      orderAndDispatchUpdates: true,
      sellerAndStoreAlerts: user.role === 'seller',
      marketplacePromotions: false,
    },
    deliveryAddresses: initialAddresses,
  }));

  useEffect(() => {
    setCurrentUser(user);
    setExtendedProfile((prev) => ({
      avatarUrl: user.avatarUrl ?? prev.avatarUrl ?? null,
      whatsappNumber: user.whatsappNumber ?? user.phone ?? prev.whatsappNumber,
      preferredContactMethod: user.preferredContactMethod ?? prev.preferredContactMethod,
      notifications: user.notifications ?? prev.notifications,
      deliveryAddresses: initialAddresses,
    }));
  }, [user, initialAddresses]);

  useEffect(() => {
    const saved = adaptiveAuthStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (saved) {
      setAuthToken(saved);
    }
  }, []);

  const handleProfileSaved = (updatedUser: PublicUser, extended: ExtendedProfileState) => {
    setCurrentUser(updatedUser);
    setExtendedProfile(extended);
    if (getRememberMePreference()) {
      saveRememberedUser(updatedUser);
    }
    router.refresh();
  };

  return (
    <div>
      <EditProfileView
        currentUser={currentUser}
        authToken={authToken}
        sessionAuthenticated={true}
        initialAddressesTableMissing={initialAddressesTableMissing}
        extendedProfile={extendedProfile}
        onProfileSaved={handleProfileSaved}
        onBackToAccount={() => router.push('/account')}
        onGoToSettings={() => router.push('/account?tab=settings')}
        onRequireLogin={() => router.push('/login')}
      />
      <OfflineIndicator />
    </div>
  );
};
