import { createStandardConfig, THEME_PRESETS } from '../src/config/themes.ts';
import type {
  ContactMethodPreference,
  DeliveryAddressEntry,
  NotificationPreferences,
} from '../src/types/profile.ts';
import type {
  Order,
  PlatformConfig,
  Product,
  SellerTenant,
} from '../src/types/storefront.ts';

export interface StoredUserRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  whatsappNumber?: string;
  avatarUrl?: string | null;
  preferredContactMethod?: ContactMethodPreference;
  notifications?: NotificationPreferences;
  deliveryAddresses?: DeliveryAddressEntry[];
  passwordHash: string;
  role: 'customer' | 'seller' | 'admin';
  sellerSlug?: string;
  defaultAddress: {
    address: string;
    city: string;
    province: string;
    postalCode: string;
  };
  savedProductIds: string[];
  status: 'active' | 'suspended';
  createdAt: string;
}

export interface KinaMallDatabase {
  tenants: SellerTenant[];
  products: Product[];
  orders: Order[];
  users: StoredUserRecord[];
  adminCredentialHash: string;
  platformConfig: PlatformConfig;
}

export function createSeedDatabase(): KinaMallDatabase {
  const now = new Date().toISOString();

  // 1. Harbor Goods — Starter (Free) — Standard KinaMall Storefront (Port Moresby)
  const harborBase = createStandardConfig(
    'Harbor Goods',
    'Homeware, coastal ceramics, woven carry goods, and daily essentials in Port Moresby.'
  );
  const harborTenant: SellerTenant = {
    id: 'seller-harbor',
    slug: 'harbor-goods',
    name: 'Harbor Goods',
    category: 'Home & Living',
    location: 'Port Moresby, NCD',
    plan: 'starter',
    status: 'active',
    verified: true,
    description:
      'Independent Port Moresby homeware and daily carry workshop operating on the Standard KinaMall storefront.',
    businessInfo: {
      email: 'hello@harborgoods.pg',
      phone: '+675 321 4410',
      address: 'Harbourside Precinct, Stanley Esplanade, Port Moresby',
      hours: 'Mon–Sat · 8:30 AM – 5:30 PM PGT',
      fulfillmentNote: 'Same-day Port Moresby courier and Air Niugini freight to Lae & Mt. Hagen.',
    },
    publishedConfig: {
      ...harborBase,
      brandMarkText: 'HG',
      hero: {
        ...harborBase.hero,
        headline: 'Handcrafted Homeware for PNG Living',
        subheadline:
          'Natural rattan seating, stoneware vessels, and durable daily carry built for tropical homes.',
        ctaLabel: 'Browse Catalogue',
        bannerImageUrl: '/src/assets/images/png_rattan_home_chair_1796658272151.jpg',
      },
    },
    draftConfig: {
      ...harborBase,
      brandMarkText: 'HG',
      hero: {
        ...harborBase.hero,
        headline: 'Handcrafted Homeware for PNG Living',
        subheadline:
          'Natural rattan seating, stoneware vessels, and durable daily carry built for tropical homes.',
        ctaLabel: 'Browse Catalogue',
        bannerImageUrl: '/src/assets/images/png_rattan_home_chair_1796658272151.jpg',
      },
    },
    hasUnpublishedChanges: false,
    customDomain: {
      domain: '',
      status: 'unconfigured',
      cnameTarget: 'harbor-goods.kinamall.com',
      verificationRecord: 'kinamall-verify=hg9184a2',
    },
    createdAt: now,
    updatedAt: now,
  };

  // 2. Kora Atelier — Growth — Fashion Theme (Atelier Editorial)
  const fashionPreset = THEME_PRESETS['theme-fashion'];
  const koraBase = createStandardConfig(
    'Kora Atelier',
    'Contemporary PNG resort tailoring, woven accessories, and full-grain leather carry.'
  );
  const koraConfig = {
    ...koraBase,
    themeId: 'theme-fashion' as const,
    brandMarkText: 'KA',
    colors: { ...fashionPreset.colors },
    fontPair: fashionPreset.defaultFontPair,
    productLayout: fashionPreset.defaultProductLayout,
    hero: {
      headline: 'Pacific Linen & Bridle Leather',
      subheadline:
        'Breathable tailored outerwear alongside hand-stitched full-grain weekender bags.',
      ctaLabel: 'Explore Lookbook',
      bannerImageUrl: fashionPreset.bannerImageUrl,
      layout: 'split' as const,
    },
    announcementText: 'New Season Capsule · Free Port Moresby Delivery Over K 350',
    storyTitle: 'Tailored in Small Editions',
    storyBody:
      'Every Kora Atelier piece is finished in numbered runs, pairing natural fibers with solid cast-brass hardware.',
  };
  const koraTenant: SellerTenant = {
    id: 'seller-kora',
    slug: 'kora-atelier',
    name: 'Kora Atelier',
    category: 'Fashion & Clothing',
    location: 'Boroko, Port Moresby',
    plan: 'growth',
    status: 'active',
    verified: false,
    description:
      'Independent ready-to-wear and heritage leather studio featuring bespoke editorial storefront styling.',
    businessInfo: {
      email: 'concierge@koraatelier.pg',
      phone: '+675 325 8892',
      address: 'Tabari Place, Boroko, Port Moresby, NCD',
      hours: 'Tue–Sun · 9:30 AM – 6:00 PM PGT',
      fulfillmentNote: 'Garments ship in breathable cotton bags via tracked PNG courier.',
    },
    publishedConfig: koraConfig,
    draftConfig: structuredClone(koraConfig),
    hasUnpublishedChanges: false,
    customDomain: {
      domain: '',
      status: 'unconfigured',
      cnameTarget: 'kora-atelier.kinamall.com',
      verificationRecord: 'kinamall-verify=ka4402b9',
    },
    createdAt: now,
    updatedAt: now,
  };

  // 3. VoltLab Pacific — Enterprise — Electronics & Solar Theme (Volt Precision)
  const techPreset = THEME_PRESETS['theme-electronics'];
  const voltBase = createStandardConfig(
    'VoltLab Pacific',
    'Off-grid solar power stations, studio audio gear, and reliable backup hardware.'
  );
  const voltConfig = {
    ...voltBase,
    themeId: 'theme-electronics' as const,
    brandMarkText: 'VL',
    colors: { ...techPreset.colors },
    fontPair: techPreset.defaultFontPair,
    productLayout: 'compact-4' as const,
    hero: {
      headline: 'Reliable Solar Power & Reference Audio',
      subheadline:
        'Portable lithium solar generators, machined studio headphones, and rugged 4WD power accessories built for PNG conditions.',
      ctaLabel: 'Shop Hardware',
      bannerImageUrl: '/src/assets/images/png_solar_power_station_1796658273374.jpg',
      layout: 'full-bleed' as const,
    },
    navigation: [
      { id: 'nav-catalog', label: 'Hardware', target: '#catalogue', visible: true },
      { id: 'nav-categories', label: 'Series', target: '#categories', visible: true },
      { id: 'nav-story', label: 'Engineering', target: '#story', visible: true },
      { id: 'nav-page-specs', label: 'Warranty', target: '/page/warranty', visible: true },
    ],
    contentPages: [
      {
        id: 'page-warranty',
        slug: 'warranty',
        title: '2-Year PNG Hardware Warranty',
        subtitle: 'Local Lae & Port Moresby service center coverage',
        body: 'Every VoltLab Pacific power station and audio instrument includes a 2-year local warranty serviced directly in Lae and Port Moresby.',
        visible: true,
      },
      {
        id: 'page-about',
        slug: 'about',
        title: 'Power & Acoustic Lab',
        subtitle: 'Tested for humidity, surge protection, and off-grid resilience',
        body: 'VoltLab Pacific stocks tested solar inverters, LiFePO4 battery stations, and studio monitors tailored for homes and field teams across PNG.',
        visible: true,
      },
    ],
    announcementText: 'SolarArc 1200W In Stock · Nationwide Air Freight Available',
    storyTitle: 'Engineered for Off-Grid Reliability',
    storyBody:
      'Every unit is surge-tested before dispatch so households, clinics, and studios stay powered without interruption.',
  };
  const voltTenant: SellerTenant = {
    id: 'seller-voltlab',
    slug: 'voltlab',
    name: 'VoltLab Pacific',
    category: 'Electronics & Technology',
    location: 'Lae, Morobe',
    plan: 'enterprise',
    status: 'active',
    verified: true,
    description:
      'Electronics, solar power, and audio hardware specialist running Enterprise custom layouts and custom domain mapping.',
    businessInfo: {
      email: 'support@voltlab.pg',
      phone: '+675 472 3104',
      address: 'Milfordhaven Road, Lae, Morobe Province',
      hours: 'Mon–Fri · 8:00 AM – 5:00 PM PGT',
      fulfillmentNote: 'Dispatches daily from Lae with insured air & road freight.',
    },
    publishedConfig: voltConfig,
    draftConfig: structuredClone(voltConfig),
    hasUnpublishedChanges: false,
    customDomain: {
      domain: 'shop.voltlab.audio',
      status: 'verified',
      cnameTarget: 'voltlab.kinamall.com',
      verificationRecord: 'kinamall-verify=vl8831c1',
      verifiedAt: now,
    },
    createdAt: now,
    updatedAt: now,
  };

  // 4. TechNova (formerly Highlands Harvest / Verdant Market) — Electronics & Audio Tech Store
  const techNovaPreset = THEME_PRESETS['theme-electronics'];
  const verdantBase = createStandardConfig(
    'TechNova',
    'Explore the latest smartwatches, headphones, and earbuds.'
  );
  const verdantConfig = {
    ...verdantBase,
    themeId: 'theme-electronics' as const,
    brandMarkText: 'TN',
    colors: {
      primary: '#065F46',
      accent: '#059669',
      background: '#0F172A',
      surface: '#1E293B',
      text: '#F8FAFC',
    },
    fontPair: 'jakarta-dm' as const,
    productLayout: 'compact-4' as const,
    hero: {
      headline: 'Smarter Life in Your Hands',
      subheadline: 'Explore the latest smartwatches, headphones and earbuds.',
      ctaLabel: 'Shop Now',
      bannerImageUrl: '/public/assets/aistudio/TechNova_E-commerce_Website_Design___Smartwatches__Headphones___Earbuds_UI_03ca01bd.jpeg',
      layout: 'split' as const,
    },
    navigation: [
      { id: 'nav-home', label: 'Home', target: '#catalogue', visible: true },
      { id: 'nav-shop', label: 'Shop', target: '#catalogue', visible: true },
      { id: 'nav-categories', label: 'Categories', target: '#categories', visible: true },
      { id: 'nav-about', label: 'About', target: '/page/about', visible: true },
      { id: 'nav-contact', label: 'Contact', target: '/page/contact', visible: true },
    ],
    contentPages: [
      {
        id: 'page-about',
        slug: 'about',
        title: 'About TechNova',
        subtitle: 'Smart Tech. Better Life.',
        body: 'TechNova is a premier electronics boutique bringing world-class smartwatches, audio gear, and tech accessories to Papua New Guinea.',
        visible: true,
      },
      {
        id: 'page-contact',
        slug: 'contact',
        title: 'Contact Us',
        subtitle: 'We are here to help 24/7',
        body: 'Email us at hello@technova.com or call +1 555 123 4567. Visit us at 123 Tech Street, New York, NY.',
        visible: true,
      },
    ],
    announcementText: 'Free Delivery on Orders Above $50 · Secure Payments · 24/7 Customer Support',
    storyTitle: 'Limited Time Offer: Up to 40% OFF',
    storyBody: 'On Smartwatches, Headphones & Earbuds. Premium quality guaranteed.',
  };
  const verdantTenant: SellerTenant = {
    id: 'seller-verdant',
    slug: 'verdant-market',
    name: 'TechNova',
    category: 'Electronics & Technology',
    location: 'Port Moresby, NCD',
    plan: 'enterprise',
    status: 'active',
    verified: true,
    description: 'Smart Tech. Better Life. Premium smartwatches, headphones, and earbuds.',
    businessInfo: {
      email: 'hello@technova.com',
      phone: '+1 555 123 4567',
      address: '123 Tech Street, New York, NY',
      hours: 'Mon–Sun · 24/7 Support',
      fulfillmentNote: 'Free Shipping on orders over $50 with secure checkout and easy returns.',
    },
    publishedConfig: verdantConfig,
    draftConfig: structuredClone(verdantConfig),
    hasUnpublishedChanges: false,
    customDomain: {
      domain: 'technova.co',
      status: 'pending_dns',
      cnameTarget: 'verdant-market.kinamall.com',
      verificationRecord: 'kinamall-verify=tn992101',
    },
    createdAt: now,
    updatedAt: now,
  };

  // Products mapped to the 25 main KinaMall Categories
  const products: Product[] = [
    {
      id: 'prod-hh-coffee',
      sellerId: 'seller-verdant',
      sellerSlug: 'verdant-market',
      sellerName: 'Highlands Harvest',
      title: 'Mt. Wilhelm Single-Origin Arabica (340g)',
      category: 'Roasted Coffee',
      marketplaceCategory: 'Agriculture & Farming',
      price: 58,
      unitLabel: 'Whole Bean · 340g',
      stock: 64,
      sku: 'HH-AGR-101',
      featured: true,
      moderationStatus: 'approved',
      rating: 4.9,
      reviewCount: 42,
      imageUrl: '/src/assets/images/png_highlands_coffee_1796658273309.jpg',
      visualVariant: 'pantry',
      accentHex: '#B91C2B',
      description: 'Medium-roast Eastern Highlands Arabica with dark chocolate, spice, and molasses notes.',
      specs: [
        { label: 'Origin', value: 'Goroka, 1,850m' },
        { label: 'Process', value: 'Washed Sun-Dried' },
      ],
    },
    {
      id: 'prod-vl-solar',
      sellerId: 'seller-voltlab',
      sellerSlug: 'voltlab',
      sellerName: 'VoltLab Pacific',
      title: 'SolarArc 1200W Portable Power Station',
      category: 'Solar Power',
      marketplaceCategory: 'Energy & Renewable Solutions',
      price: 2450,
      unitLabel: '1218Wh LiFePO4',
      stock: 8,
      sku: 'VL-ELC-901',
      featured: true,
      moderationStatus: 'approved',
      rating: 4.8,
      reviewCount: 19,
      imageUrl: '/src/assets/images/png_solar_power_station_1796658273374.jpg',
      visualVariant: 'audio',
      accentHex: '#0284C7',
      description: 'High-output portable solar generator with pure sine-wave AC outlets and dual USB-C PD.',
      specs: [
        { label: 'Capacity', value: '1218 Wh' },
        { label: 'Warranty', value: '2 Years Local' },
      ],
    },
    {
      id: 'prod-hg-chair',
      sellerId: 'seller-harbor',
      sellerSlug: 'harbor-goods',
      sellerName: 'Harbor Goods',
      title: 'Handwoven Rattan & Kwila Lounge Chair',
      category: 'Living Room',
      marketplaceCategory: 'Home & Living',
      price: 890,
      unitLabel: 'Solid Kwila Frame',
      stock: 7,
      sku: 'HG-HOM-104',
      featured: true,
      moderationStatus: 'approved',
      rating: 4.9,
      reviewCount: 15,
      imageUrl: '/src/assets/images/png_rattan_home_chair_1796658272151.jpg',
      visualVariant: 'object',
      accentHex: '#B91C2B',
      description: 'Tropical hardwood lounge chair woven with natural cane and breathable linen cushion.',
      specs: [
        { label: 'Timber', value: 'Kiln-Dried Kwila' },
        { label: 'Seat Height', value: '42 cm' },
      ],
    },
    {
      id: 'prod-ka-1',
      sellerId: 'seller-kora',
      sellerSlug: 'kora-atelier',
      sellerName: 'Kora Atelier',
      title: 'Belted Belgian Linen Trench Coat',
      category: 'Outerwear',
      marketplaceCategory: 'Fashion & Clothing',
      price: 420,
      unitLabel: 'Sandstone · XS–XL',
      stock: 11,
      sku: 'KA-FSH-012',
      featured: true,
      moderationStatus: 'approved',
      rating: 4.7,
      reviewCount: 23,
      imageUrl: '/src/assets/images/store_fashion_atelier_1796656860360.jpg',
      visualVariant: 'fashion',
      accentHex: '#9A3412',
      description: 'Unlined breathable linen duster tailored for coastal evenings and travel.',
      specs: [
        { label: 'Fabric', value: '100% Flax Linen' },
        { label: 'Fit', value: 'Relaxed Tailored' },
      ],
    },
    {
      id: 'prod-ka-2',
      sellerId: 'seller-kora',
      sellerSlug: 'kora-atelier',
      sellerName: 'Kora Atelier',
      title: 'Cognac Full-Grain Leather Weekender',
      category: 'Bags & Carry',
      marketplaceCategory: 'Fashion & Clothing',
      price: 680,
      unitLabel: 'Cabin Carry-on',
      stock: 6,
      sku: 'KA-FSH-088',
      featured: true,
      moderationStatus: 'approved',
      rating: 4.9,
      reviewCount: 31,
      imageUrl: '/src/assets/images/product_leather_weekender_1796656862496.jpg',
      visualVariant: 'leather',
      accentHex: '#9A3412',
      description: 'Hand-stitched full-grain leather duffle bag with solid brass buckles.',
      specs: [
        { label: 'Dimensions', value: '50 × 28 × 24 cm' },
        { label: 'Hardware', value: 'Solid Brass' },
      ],
    },
    {
      id: 'prod-vl-1',
      sellerId: 'seller-voltlab',
      sellerSlug: 'voltlab',
      sellerName: 'VoltLab Pacific',
      title: 'Reference Open-Back Studio Headphones',
      category: 'Audio Gear',
      marketplaceCategory: 'Electronics & Technology',
      price: 790,
      unitLabel: '50mm Planar',
      stock: 12,
      sku: 'VL-ELC-900',
      featured: true,
      moderationStatus: 'approved',
      rating: 4.8,
      reviewCount: 14,
      imageUrl: '/src/assets/images/store_electronics_audio_1796656860516.jpg',
      visualVariant: 'audio',
      accentHex: '#0284C7',
      description: 'Open-back planar magnetic studio headphones with CNC-machined aluminum yokes.',
      specs: [
        { label: 'Impedance', value: '38 Ohms' },
        { label: 'Cable', value: 'Detachable 3.5/6.3mm' },
      ],
    },
    {
      id: 'prod-vm-1',
      sellerId: 'seller-verdant',
      sellerSlug: 'verdant-market',
      sellerName: 'Highlands Harvest',
      title: 'Cold-Pressed Olive Oil & Pantry Box',
      category: 'Pantry Staples',
      marketplaceCategory: 'Groceries & Food',
      price: 95,
      unitLabel: '3-Item Fresh Crate',
      stock: 34,
      sku: 'HH-GRC-101',
      featured: true,
      moderationStatus: 'approved',
      rating: 4.8,
      reviewCount: 27,
      imageUrl: '/src/assets/images/store_groceries_harvest_1796656861250.jpg',
      visualVariant: 'pantry',
      accentHex: '#15803D',
      description: 'Cold-pressed olive oil, hearth sourdough loaf, and orchard citrus pack.',
      specs: [
        { label: 'Dispatch', value: 'Chilled Express' },
        { label: 'Origin', value: 'Partner Growers' },
      ],
    },
    {
      id: 'prod-hg-1',
      sellerId: 'seller-harbor',
      sellerSlug: 'harbor-goods',
      sellerName: 'Harbor Goods',
      title: 'Alabaster Stoneware Vase & Brass Tray',
      category: 'Tabletop',
      marketplaceCategory: 'Home & Living',
      price: 165,
      unitLabel: '2-piece set',
      stock: 19,
      sku: 'HG-HOM-101',
      featured: true,
      moderationStatus: 'approved',
      rating: 4.9,
      reviewCount: 18,
      imageUrl: '/src/assets/images/product_ceramic_vessel_1796656860966.jpg',
      visualVariant: 'ceramic',
      accentHex: '#B91C2B',
      description: 'Wheel-thrown speckled stoneware vessel paired with a spun solid brass tray.',
      specs: [
        { label: 'Material', value: 'Stoneware & Brass' },
        { label: 'Height', value: '21 cm' },
      ],
    },
    {
      id: 'prod-vl-4wd',
      sellerId: 'seller-voltlab',
      sellerSlug: 'voltlab',
      sellerName: 'VoltLab Pacific',
      title: '12V Dual-Battery 4WD Compressor & Jump Kit',
      category: '4WD & Auto Gear',
      marketplaceCategory: 'Vehicles & Automotive',
      price: 640,
      unitLabel: 'Heavy-Duty Case',
      stock: 14,
      sku: 'VL-VEH-404',
      featured: false,
      moderationStatus: 'approved',
      rating: 4.7,
      reviewCount: 11,
      visualVariant: 'object',
      accentHex: '#111827',
      description: 'High-flow 160L/min tyre inflator and 2000A lithium jump starter built for Highlands Highway travel.',
      specs: [
        { label: 'Voltage', value: '12V DC' },
        { label: 'Flow Rate', value: '160 L/min' },
      ],
    },
    {
      id: 'prod-hg-service',
      sellerId: 'seller-harbor',
      sellerSlug: 'harbor-goods',
      sellerName: 'Harbor Goods',
      title: 'Custom Corporate Gift & Bilum Packaging Service',
      category: 'Business Services',
      marketplaceCategory: 'Services',
      price: 220,
      unitLabel: 'Per 10-Pack Batch',
      stock: 50,
      sku: 'HG-SRV-019',
      featured: false,
      moderationStatus: 'approved',
      rating: 4.8,
      reviewCount: 9,
      visualVariant: 'object',
      accentHex: '#B91C2B',
      description: 'Curated PNG artisan corporate gifting, custom tag printing, and Port Moresby delivery.',
      specs: [
        { label: 'Lead Time', value: '3 Business Days' },
        { label: 'Area', value: 'Port Moresby & Lae' },
      ],
    },
    {
      id: 'prod-hh-cocoa',
      sellerId: 'seller-verdant',
      sellerSlug: 'verdant-market',
      sellerName: 'Highlands Harvest',
      title: 'Madang Single-Estate Cacao Nibs & Honey Pack',
      category: 'Specialty Pantry',
      marketplaceCategory: 'Groceries & Food',
      price: 72,
      unitLabel: '2 × 250g Jars',
      stock: 28,
      sku: 'HH-MOR-220',
      featured: false,
      moderationStatus: 'approved',
      rating: 4.9,
      reviewCount: 21,
      visualVariant: 'pantry',
      accentHex: '#B91C2B',
      description: 'Roasted Madang cacao nibs paired with raw rainforest wildflower honey.',
      specs: [
        { label: 'Region', value: 'Madang & EHP' },
        { label: 'Net Weight', value: '500g' },
      ],
    },
    {
      id: 'prod-vl-2',
      sellerId: 'seller-voltlab',
      sellerSlug: 'voltlab',
      sellerName: 'VoltLab Pacific',
      title: 'DAC-1 Machined Desktop Amplifier',
      category: 'Audio Hardware',
      marketplaceCategory: 'Electronics & Technology',
      price: 920,
      unitLabel: 'Balanced 4.4mm',
      stock: 9,
      sku: 'VL-ELC-102',
      featured: false,
      moderationStatus: 'approved',
      rating: 4.8,
      reviewCount: 8,
      visualVariant: 'audio',
      accentHex: '#0284C7',
      description: 'Discrete Class-A desktop headphone amplifier with dual-mono R2R ladder conversion.',
      specs: [
        { label: 'THD+N', value: '0.0004%' },
        { label: 'Output', value: '3.2W @ 32Ω' },
      ],
    },
  ];

  const baseMs = Date.parse('2026-12-01T08:00:00.000Z');
  for (let i = 0; i < products.length; i++) {
    products[i].createdAt = new Date(baseMs + (products.length - i) * 6 * 3600 * 1000).toISOString();
    products[i].viewCount = 0;
    products[i].clickCount = 0;
  }

  const orders: Order[] = [
    {
      id: 'ord-seed-1042',
      orderNumber: 'KM-1042',
      customer: {
        fullName: 'Grace Kila',
        email: 'grace.kila@example.pg',
        phone: '+675 7123 4490',
        address: 'Lot 14, Waigani Drive',
        city: 'Port Moresby',
        postalCode: '131',
        paymentMethod: 'mobile_money',
      },
      items: [
        {
          productId: 'prod-hg-1',
          sellerId: 'seller-harbor',
          sellerSlug: 'harbor-goods',
          sellerName: 'Harbor Goods',
          title: 'Alabaster Stoneware Vase & Brass Tray',
          price: 165,
          quantity: 1,
        },
        {
          productId: 'prod-hh-coffee',
          sellerId: 'seller-verdant',
          sellerSlug: 'verdant-market',
          sellerName: 'Highlands Harvest',
          title: 'Mt. Wilhelm Single-Origin Arabica (340g)',
          price: 58,
          quantity: 2,
        },
      ],
      sellerSubtotals: [
        {
          sellerId: 'seller-harbor',
          sellerSlug: 'harbor-goods',
          sellerName: 'Harbor Goods',
          subtotal: 165,
          payoutStatus: 'Settled',
        },
        {
          sellerId: 'seller-verdant',
          sellerSlug: 'verdant-market',
          sellerName: 'Highlands Harvest',
          subtotal: 116,
          payoutStatus: 'Pending',
        },
      ],
      totalAmount: 281,
      status: 'Dispatched',
      trackingHistory: [
        {
          status: 'Confirmed',
          note: 'Order placed via KinaMall unified checkout.',
          timestamp: now,
        },
        {
          status: 'Preparing',
          note: 'Items packed by Harbor Goods and Highlands Harvest.',
          timestamp: now,
        },
        {
          status: 'Dispatched',
          note: 'Courier en route to Waigani, Port Moresby.',
          timestamp: now,
        },
      ],
      createdAt: now,
    },
  ];

  return {
    tenants: [harborTenant, koraTenant, voltTenant, verdantTenant],
    products,
    orders,
    users: [],
    adminCredentialHash: '',
    platformConfig: {
      commissionRatePct: 5,
      freeDeliveryThresholdPgk: 300,
      allowNewSellerRegistration: true,
      featuredHeadline: 'E-commerce for All',
    },
  };
}
