import fs from 'fs';
import path from 'path';
import { createSeedDatabase, type KinaMallDatabase } from './seedData.ts';
import type { MarketplaceCategory } from '../src/types/storefront.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DATA_DIR, 'kinamall-db.json');

let memoryDb: KinaMallDatabase | null = null;

function mapLegacyCategory(cat: string): MarketplaceCategory {
  if (cat === 'Fashion') return 'Fashion';
  if (cat === 'Electronics') return 'Electronics';
  if (cat === 'Groceries') return 'Groceries';
  if (cat === 'Home' || cat === 'Ceramics' || cat === 'Workspace') return 'Home';
  if (cat === 'Vehicles') return 'Vehicles';
  if (cat === 'Agriculture') return 'Agriculture';
  if (cat === 'Services') return 'Services';
  return 'More';
}

function migrateIfNeeded(parsed: Partial<KinaMallDatabase>): KinaMallDatabase {
  const seed = createSeedDatabase();
  // If old schema from previous version lacks marketplaceCategory or users, upgrade cleanly
  const hasNewFields =
    Array.isArray(parsed.users) &&
    parsed.platformConfig &&
    Array.isArray(parsed.products) &&
    parsed.products.every((p) => Boolean(p.marketplaceCategory));

  if (hasNewFields && Array.isArray(parsed.tenants) && Array.isArray(parsed.orders)) {
    return parsed as KinaMallDatabase;
  }

  // Merge existing tenants if present, otherwise refresh seed
  const tenants = Array.isArray(parsed.tenants)
    ? parsed.tenants.map((t) => ({
        ...t,
        category: mapLegacyCategory(t.category),
        location: t.location || 'Port Moresby, NCD',
        status: t.status || 'active',
      }))
    : seed.tenants;

  const products =
    Array.isArray(parsed.products) && parsed.products.some((p) => p.id === 'prod-hh-coffee')
      ? parsed.products.map((p) => ({
          ...p,
          marketplaceCategory: p.marketplaceCategory || mapLegacyCategory(p.category),
          moderationStatus: p.moderationStatus || 'approved',
          rating: p.rating || 4.8,
          reviewCount: p.reviewCount || 12,
        }))
      : seed.products;

  const orders = Array.isArray(parsed.orders)
    ? parsed.orders.map((o) => ({
        ...o,
        sellerSubtotals: o.sellerSubtotals.map((s) => ({
          ...s,
          payoutStatus: s.payoutStatus || 'Pending',
        })),
        trackingHistory: o.trackingHistory || [
          {
            status: o.status,
            note: 'Order recorded in KinaMall system.',
            timestamp: o.createdAt,
          },
        ],
      }))
    : seed.orders;

  return {
    tenants,
    products,
    orders,
    users: Array.isArray(parsed.users) ? parsed.users : [],
    adminCredentialHash: typeof parsed.adminCredentialHash === 'string' ? parsed.adminCredentialHash : '',
    platformConfig: parsed.platformConfig || seed.platformConfig,
  };
}

function ensureDbLoaded(): KinaMallDatabase {
  if (memoryDb) return memoryDb;

  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<KinaMallDatabase>;
      memoryDb = migrateIfNeeded(parsed);
      persistDb(memoryDb);
      return memoryDb;
    }
  } catch (err) {
    console.warn('Initializing fresh KinaMall database:', err);
  }

  memoryDb = createSeedDatabase();
  persistDb(memoryDb);
  return memoryDb;
}

export function persistDb(db: KinaMallDatabase): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tempFile, DB_FILE);
}

export function getDb(): KinaMallDatabase {
  return ensureDbLoaded();
}

export function updateDb(mutator: (db: KinaMallDatabase) => void): KinaMallDatabase {
  const db = ensureDbLoaded();
  mutator(db);
  persistDb(db);
  return db;
}
