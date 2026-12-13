export type ContactMethodPreference = 'whatsapp' | 'phone' | 'email';

export interface DeliveryAddressEntry {
  id: string;
  recipientName: string;
  contactPhone: string;
  province: string;
  townCity: string;
  streetAddress: string;
  deliveryInstructions: string;
  isDefault: boolean;
}

export interface NotificationPreferences {
  orderAndDispatchUpdates: boolean;
  sellerAndStoreAlerts: boolean;
  marketplacePromotions: boolean;
}

export interface ExtendedProfileState {
  avatarUrl: string | null;
  whatsappNumber: string;
  preferredContactMethod: ContactMethodPreference;
  notifications: NotificationPreferences;
  deliveryAddresses: DeliveryAddressEntry[];
}
