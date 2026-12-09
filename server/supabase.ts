import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const URL_ENV_CANDIDATES = [
  'SUPABASE_URL',
  'SUPABASE_PROJECT_URL',
  'VITE_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_URL',
  'KINAMALL_SUPABASE_URL',
] as const;

const PUBLIC_KEY_ENV_CANDIDATES = [
  'SUPABASE_PUBLISHABLE_KEY',
  'SUPABASE_ANON_KEY',
  'VITE_SUPABASE_PUBLISHABLE_KEY',
  'VITE_SUPABASE_ANON_KEY',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'SUPABASE_KEY',
  'SUPABASE_PUBLIC_KEY',
  'KINAMALL_SUPABASE_PUBLISHABLE_KEY',
  'KINAMALL_SUPABASE_ANON_KEY',
] as const;

const SERVICE_KEY_ENV_CANDIDATES = [
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_SECRET_KEY',
  'KINAMALL_SUPABASE_SERVICE_ROLE_KEY',
] as const;

function pickFirstEnv(candidates: readonly string[]): { name: string | null; value: string | null } {
  for (const name of candidates) {
    const raw = process.env[name];
    if (typeof raw === 'string' && raw.trim().length > 0) {
      return { name, value: raw.trim() };
    }
  }
  return { name: null, value: null };
}

export function getSupabaseEnvStatus() {
  const detectedEnvNames = Object.keys(process.env)
    .filter((k) => /supa|publishable|database_url|postgres/i.test(k))
    .sort();

  const urlEntry = pickFirstEnv(URL_ENV_CANDIDATES);
  const publicKeyEntry = pickFirstEnv(PUBLIC_KEY_ENV_CANDIDATES);
  const serviceKeyEntry = pickFirstEnv(SERVICE_KEY_ENV_CANDIDATES);

  let urlFormatValid = false;
  let isSupabaseApiDomain = false;
  let isDashboardUrl = false;
  let hasNonRootPath = false;

  if (urlEntry.value) {
    try {
      const parsed = new URL(urlEntry.value);
      urlFormatValid = parsed.protocol === 'https:' && parsed.hostname.length > 0;
      const host = parsed.hostname.toLowerCase();
      isSupabaseApiDomain = host.endsWith('.supabase.co') || host.endsWith('.supabase.in');
      isDashboardUrl = host === 'supabase.com' || host === 'www.supabase.com' || host === 'app.supabase.com';
      hasNonRootPath = parsed.pathname !== '/' && parsed.pathname !== '';
    } catch {
      urlFormatValid = false;
    }
  }

  return {
    detectedEnvNames,
    urlVarName: urlEntry.name,
    keyVarName: publicKeyEntry.name,
    serviceKeyVarName: serviceKeyEntry.name,
    hasUrl: Boolean(urlEntry.value),
    hasKey: Boolean(publicKeyEntry.value),
    hasServiceRoleKey: Boolean(serviceKeyEntry.value),
    hasDatabaseUrl: Boolean(process.env.DATABASE_URL || process.env.SUPABASE_DB_URL),
    urlFormatValid,
    isSupabaseApiDomain,
    isDashboardUrl,
    hasNonRootPath,
    usesVitePrefix:
      Boolean(urlEntry.name?.startsWith('VITE_')) ||
      Boolean(publicKeyEntry.name?.startsWith('VITE_')),
    keyType: publicKeyEntry.value
      ? publicKeyEntry.value.startsWith('sb_publishable_')
        ? 'sb_publishable'
        : publicKeyEntry.value.startsWith('eyJ')
          ? 'jwt_anon'
          : 'custom'
      : 'missing',
  };
}

let cachedPublicClient: SupabaseClient | null = null;
let cachedAdminClient: SupabaseClient | null = null;

function createServerClient(url: string, key: string): SupabaseClient {
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export function getServerSupabaseClient(): {
  client: SupabaseClient | null;
  initError: string | null;
} {
  const urlEntry = pickFirstEnv(URL_ENV_CANDIDATES);
  const keyEntry = pickFirstEnv(PUBLIC_KEY_ENV_CANDIDATES);

  if (!urlEntry.value || !keyEntry.value) {
    return {
      client: null,
      initError: 'Missing server-side Supabase URL or Publishable/Anon key environment variable.',
    };
  }

  try {
    if (!cachedPublicClient) {
      cachedPublicClient = createServerClient(urlEntry.value, keyEntry.value);
    }
    return { client: cachedPublicClient, initError: null };
  } catch (err) {
    return {
      client: null,
      initError: err instanceof Error ? err.message : 'Failed to initialize Supabase client.',
    };
  }
}

/**
 * Creates a fresh per-request stateless Supabase client (using the publishable key)
 * for Supabase Auth signUp / signInWithPassword / resend calls without leaking session state.
 */
export function createServerSupabaseAuthClient(): {
  client: SupabaseClient | null;
  initError: string | null;
} {
  const urlEntry = pickFirstEnv(URL_ENV_CANDIDATES);
  const keyEntry = pickFirstEnv(PUBLIC_KEY_ENV_CANDIDATES);

  if (!urlEntry.value || !keyEntry.value) {
    return {
      client: null,
      initError: 'Supabase Auth credentials are not configured on the server.',
    };
  }

  try {
    return { client: createServerClient(urlEntry.value, keyEntry.value), initError: null };
  } catch (err) {
    return {
      client: null,
      initError: err instanceof Error ? err.message : 'Failed to initialize Supabase Auth client.',
    };
  }
}

/**
 * Returns a server-side Supabase client preferring SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SECRET_KEY
 * (bypasses RLS after Express enforces HMAC auth & RBAC), falling back to the publishable key client.
 */
export function getServerSupabaseDbClient(): {
  client: SupabaseClient | null;
  usingServiceRole: boolean;
  initError: string | null;
} {
  const urlEntry = pickFirstEnv(URL_ENV_CANDIDATES);
  const serviceEntry = pickFirstEnv(SERVICE_KEY_ENV_CANDIDATES);
  const publicEntry = pickFirstEnv(PUBLIC_KEY_ENV_CANDIDATES);

  if (!urlEntry.value) {
    return {
      client: null,
      usingServiceRole: false,
      initError: 'Missing Supabase Project URL.',
    };
  }

  if (serviceEntry.value) {
    try {
      if (!cachedAdminClient) {
        cachedAdminClient = createServerClient(urlEntry.value, serviceEntry.value);
      }
      return { client: cachedAdminClient, usingServiceRole: true, initError: null };
    } catch (err) {
      return {
        client: null,
        usingServiceRole: false,
        initError: err instanceof Error ? err.message : 'Failed to initialize Supabase service client.',
      };
    }
  }

  const pub = getServerSupabaseClient();
  return {
    client: pub.client,
    usingServiceRole: false,
    initError: pub.initError,
  };
}

export const REQUIRED_KINAMALL_TABLES = [
  'platform_config',
  'users',
  'profiles',
  'seller_tenants',
  'products',
  'orders',
] as const;

export interface SupabaseDiagnosticResult {
  envStatus: ReturnType<typeof getSupabaseEnvStatus>;
  clientInitialized: boolean;
  initError: string | null;
  reachable: boolean;
  keyAccepted: boolean;
  authSettingsStatus: number | null;
  authHealthStatus: number | null;
  restRootStatus: number | null;
  supabaseGatewayDetected: boolean;
  schemaStatus: {
    ready: boolean;
    existingTables: string[];
    missingTables: string[];
    tableStatuses?: Array<{ table: string; exists: boolean; status: number; errorCode: string | null }>;
  };
  geminiEnvPresent: boolean;
  connectivityError: string | null;
}

export async function verifySupabaseConnectivity(): Promise<SupabaseDiagnosticResult> {
  const envStatus = getSupabaseEnvStatus();
  const urlEntry = pickFirstEnv(URL_ENV_CANDIDATES);
  const keyEntry = pickFirstEnv(PUBLIC_KEY_ENV_CANDIDATES);
  const { client, initError } = getServerSupabaseClient();
  const { client: dbClient } = getServerSupabaseDbClient();

  if (!urlEntry.value || !keyEntry.value || !envStatus.urlFormatValid || !client) {
    return {
      envStatus,
      clientInitialized: Boolean(client),
      initError,
      reachable: false,
      keyAccepted: false,
      authSettingsStatus: null,
      authHealthStatus: null,
      restRootStatus: null,
      supabaseGatewayDetected: false,
      schemaStatus: {
        ready: false,
        existingTables: [],
        missingTables: [...REQUIRED_KINAMALL_TABLES],
      },
      geminiEnvPresent: Boolean(process.env.GEMINI_API_KEY),
      connectivityError:
        !envStatus.hasUrl || !envStatus.hasKey
          ? 'Missing required Supabase environment variables on server.'
          : !envStatus.urlFormatValid
            ? 'Supabase Project URL is not a valid HTTPS URL.'
            : initError || 'Supabase client could not be initialized.',
    };
  }

  const baseUrl = urlEntry.value.replace(/\/+$/, '');
  const apiKey = keyEntry.value;

  let authSettingsStatus: number | null = null;
  let authHealthStatus: number | null = null;
  let restRootStatus: number | null = null;
  let supabaseGatewayDetected = false;
  let reachable = false;
  let keyAccepted = false;
  let connectivityError: string | null = null;
  const existingTables: string[] = [];
  const missingTables: string[] = [];
  let tableStatuses: Array<{ table: string; exists: boolean; status: number; errorCode: string | null }> = [];

  try {
    const [authRes, healthRes] = await Promise.all([
      fetch(`${baseUrl}/auth/v1/settings`, {
        method: 'GET',
        headers: { apikey: apiKey, Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      }),
      fetch(`${baseUrl}/auth/v1/health`, {
        method: 'GET',
        headers: { apikey: apiKey },
        signal: AbortSignal.timeout(8000),
      }),
    ]);

    authSettingsStatus = authRes.status;
    authHealthStatus = healthRes.status;
    supabaseGatewayDetected = Boolean(
      authRes.headers.get('sb-gateway-version') ||
        authRes.headers.get('x-supabase-api-version') ||
        authRes.headers.get('x-kong-upstream-latency')
    );
    reachable = true;

    const restHeaders: Record<string, string> = {
      apikey: apiKey,
      Accept: 'application/openapi+json',
    };
    if (!apiKey.startsWith('sb_publishable_') && !apiKey.startsWith('sb_secret_')) {
      restHeaders.Authorization = `Bearer ${apiKey}`;
    }
    const restRes = await fetch(`${baseUrl}/rest/v1/`, {
      method: 'GET',
      headers: restHeaders,
      signal: AbortSignal.timeout(8000),
    });
    restRootStatus = restRes.status;

    if (authRes.status === 200) {
      const probeClient = dbClient || client;
      tableStatuses = await Promise.all(
        REQUIRED_KINAMALL_TABLES.map(async (table) => {
          const r = await probeClient.from(table).select('id').limit(1);
          const missing =
            r.error?.code === 'PGRST205' ||
            r.error?.code === '42P01' ||
            r.status === 404 ||
            Boolean(r.error?.message && /could not find the table|does not exist/i.test(r.error.message));
          const exists = !missing && !r.error && r.status >= 200 && r.status < 300;
          return {
            table,
            exists,
            status: r.status,
            errorCode: r.error?.code || null,
          };
        })
      );
      for (const c of tableStatuses) {
        if (c.exists) existingTables.push(c.table);
        else missingTables.push(c.table);
      }

      if (restRes.status === 200 || existingTables.length > 0) {
        keyAccepted = true;
      } else {
        const probe = await client.from('__kinamall_probe_nonexistent__').select('id').limit(1);
        keyAccepted =
          probe.error?.code === 'PGRST205' ||
          probe.status === 404 ||
          probe.status === 200;
        if (!keyAccepted && !connectivityError) {
          connectivityError = `PostgREST probe returned HTTP ${probe.status}${probe.error?.code ? ` (${probe.error.code})` : ''}.`;
        }
      }
    } else {
      connectivityError = `Supabase returned HTTP ${authRes.status} on /auth/v1/settings.`;
    }
  } catch (err) {
    connectivityError = err instanceof Error ? err.message : 'Network error reaching Supabase project.';
  }

  return {
    envStatus,
    clientInitialized: Boolean(client),
    initError,
    reachable,
    keyAccepted,
    authSettingsStatus,
    authHealthStatus,
    restRootStatus,
    supabaseGatewayDetected,
    schemaStatus: {
      ready: existingTables.length === REQUIRED_KINAMALL_TABLES.length && missingTables.length === 0,
      existingTables,
      missingTables,
      tableStatuses,
    },
    geminiEnvPresent: Boolean(process.env.GEMINI_API_KEY),
    connectivityError,
  };
}
