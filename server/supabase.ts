import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const URL_ENV_CANDIDATES = [
  'SUPABASE_URL',
  'SUPABASE_PROJECT_URL',
  'VITE_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_URL',
  'KINAMALL_SUPABASE_URL',
] as const;

const KEY_ENV_CANDIDATES = [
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
    .filter((k) => /supa|publishable/i.test(k))
    .sort();

  const urlEntry = pickFirstEnv(URL_ENV_CANDIDATES);
  const keyEntry = pickFirstEnv(KEY_ENV_CANDIDATES);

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
    keyVarName: keyEntry.name,
    hasUrl: Boolean(urlEntry.value),
    hasKey: Boolean(keyEntry.value),
    urlFormatValid,
    isSupabaseApiDomain,
    isDashboardUrl,
    hasNonRootPath,
    usesVitePrefix:
      Boolean(urlEntry.name?.startsWith('VITE_')) || Boolean(keyEntry.name?.startsWith('VITE_')),
    keyType: keyEntry.value
      ? keyEntry.value.startsWith('sb_publishable_')
        ? 'sb_publishable'
        : keyEntry.value.startsWith('eyJ')
          ? 'jwt_anon'
          : 'custom'
      : 'missing',
  };
}

let cachedClient: SupabaseClient | null = null;

export function getServerSupabaseClient(): {
  client: SupabaseClient | null;
  initError: string | null;
} {
  const urlEntry = pickFirstEnv(URL_ENV_CANDIDATES);
  const keyEntry = pickFirstEnv(KEY_ENV_CANDIDATES);

  if (!urlEntry.value || !keyEntry.value) {
    return {
      client: null,
      initError: 'Missing server-side Supabase URL or Publishable/Anon key environment variable.',
    };
  }

  try {
    if (!cachedClient) {
      cachedClient = createClient(urlEntry.value, keyEntry.value, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      });
    }
    return { client: cachedClient, initError: null };
  } catch (err) {
    return {
      client: null,
      initError: err instanceof Error ? err.message : 'Failed to initialize Supabase client.',
    };
  }
}

export interface SupabaseDiagnosticResult {
  envStatus: ReturnType<typeof getSupabaseEnvStatus>;
  clientInitialized: boolean;
  initError: string | null;
  reachable: boolean;
  keyAccepted: boolean;
  authSettingsStatus: number | null;
  authHealthStatus: number | null;
  restRootStatus: number | null;
  authContentType: string | null;
  supabaseGatewayDetected: boolean;
  errorCodeHint: string | null;
  originProbe: {
    attempted: boolean;
    authSettingsStatus: number | null;
    restRootStatus: number | null;
    restProbeMessage: string | null;
    sdkTableProbeStatus: number | null;
    sdkTableProbeCode: string | null;
    sdkTableProbeMessage: string | null;
    keyAccepted: boolean;
  };
  databaseProbe: {
    accessible: boolean;
    status: number | null;
    code: string | null;
    message: string | null;
  };
  geminiEnvPresent: boolean;
  connectivityError: string | null;
}

export async function verifySupabaseConnectivity(): Promise<SupabaseDiagnosticResult> {
  const envStatus = getSupabaseEnvStatus();
  const urlEntry = pickFirstEnv(URL_ENV_CANDIDATES);
  const keyEntry = pickFirstEnv(KEY_ENV_CANDIDATES);
  const { client, initError } = getServerSupabaseClient();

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
      authContentType: null,
      supabaseGatewayDetected: false,
      errorCodeHint: null,
      originProbe: {
        attempted: false,
        authSettingsStatus: null,
        restRootStatus: null,
        restProbeMessage: null,
        sdkTableProbeStatus: null,
        sdkTableProbeCode: null,
        sdkTableProbeMessage: null,
        keyAccepted: false,
      },
      databaseProbe: {
        accessible: false,
        status: null,
        code: null,
        message: null,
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
  const originUrl = new URL(urlEntry.value).origin;
  const apiKey = keyEntry.value;

  let authSettingsStatus: number | null = null;
  let authHealthStatus: number | null = null;
  let restRootStatus: number | null = null;
  let authContentType: string | null = null;
  let supabaseGatewayDetected = false;
  let errorCodeHint: string | null = null;
  let reachable = false;
  let keyAccepted = false;
  let connectivityError: string | null = null;
  const originProbe = {
    attempted: false,
    authSettingsStatus: null as number | null,
    restRootStatus: null as number | null,
    restProbeMessage: null as string | null,
    sdkTableProbeStatus: null as number | null,
    sdkTableProbeCode: null as string | null,
    sdkTableProbeMessage: null as string | null,
    keyAccepted: false,
  };
  const databaseProbe = {
    accessible: false,
    status: null as number | null,
    code: null as string | null,
    message: null as string | null,
  };

  try {
    // 1. Safe read-only check against Supabase Auth settings endpoint
    const authRes = await fetch(`${baseUrl}/auth/v1/settings`, {
      method: 'GET',
      headers: {
        apikey: apiKey,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    });
    authSettingsStatus = authRes.status;
    authContentType = authRes.headers.get('content-type');
    supabaseGatewayDetected = Boolean(
      authRes.headers.get('sb-gateway-version') ||
        authRes.headers.get('x-supabase-api-version') ||
        authRes.headers.get('x-kong-upstream-latency')
    );
    reachable = true;

    let authJson: Record<string, unknown> | null = null;
    if (authContentType?.includes('application/json')) {
      try {
        authJson = (await authRes.json()) as Record<string, unknown>;
      } catch {
        authJson = null;
      }
    }

    // 2. Safe read-only check against Auth health endpoint
    const healthRes = await fetch(`${baseUrl}/auth/v1/health`, {
      method: 'GET',
      headers: { apikey: apiKey },
      signal: AbortSignal.timeout(8000),
    });
    authHealthStatus = healthRes.status;
    if (
      healthRes.headers.get('sb-gateway-version') ||
      healthRes.headers.get('x-supabase-api-version') ||
      healthRes.headers.get('x-kong-upstream-latency')
    ) {
      supabaseGatewayDetected = true;
    }

    // 3. Safe read-only check against PostgREST OpenAPI root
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
    if (
      restRes.headers.get('sb-gateway-version') ||
      restRes.headers.get('x-supabase-api-version') ||
      restRes.headers.get('x-kong-upstream-latency')
    ) {
      supabaseGatewayDetected = true;
    }

    if (authJson && typeof authJson.error_code === 'string') {
      errorCodeHint = authJson.error_code;
    } else if (authJson && typeof authJson.msg === 'string') {
      errorCodeHint = authJson.msg.slice(0, 80);
    }

    if (!envStatus.hasNonRootPath && authRes.status === 200) {
      const sdkProbe = await client.from('__kinamall_probe_nonexistent__').select('id').limit(1);
      databaseProbe.status = sdkProbe.status;
      databaseProbe.code = sdkProbe.error?.code || null;
      databaseProbe.message = sdkProbe.error?.message || null;
      databaseProbe.accessible =
        sdkProbe.status === 200 || sdkProbe.error?.code === 'PGRST205' || sdkProbe.status === 404;

      if (restRes.status === 200 || databaseProbe.accessible) {
        keyAccepted = true;
      } else {
        keyAccepted = false;
        connectivityError = sdkProbe.error?.message || 'Supabase rejected the configured API key.';
      }
    } else {
      if (envStatus.hasNonRootPath && envStatus.isSupabaseApiDomain) {
        originProbe.attempted = true;
        const originClient = createClient(originUrl, apiKey, {
          auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        });
        const [pAuthRes, pRestRes, pSdkRes] = await Promise.all([
          fetch(`${originUrl}/auth/v1/settings`, {
            method: 'GET',
            headers: { apikey: apiKey, Accept: 'application/json' },
            signal: AbortSignal.timeout(8000),
          }),
          fetch(`${originUrl}/rest/v1/`, {
            method: 'GET',
            headers: restHeaders,
            signal: AbortSignal.timeout(8000),
          }),
          originClient.from('__kinamall_probe_nonexistent__').select('id').limit(1),
        ]);
        originProbe.authSettingsStatus = pAuthRes.status;
        originProbe.restRootStatus = pRestRes.status;
        try {
          const restBody = (await pRestRes.json()) as { message?: string; hint?: string };
          originProbe.restProbeMessage = restBody.message || null;
        } catch {
          originProbe.restProbeMessage = null;
        }
        originProbe.sdkTableProbeStatus = pSdkRes.status;
        originProbe.sdkTableProbeCode = pSdkRes.error?.code || null;
        originProbe.sdkTableProbeMessage = pSdkRes.error?.message || null;
        originProbe.keyAccepted =
          pAuthRes.status === 200 &&
          (pRestRes.status === 200 || pSdkRes.error?.code === 'PGRST205' || pSdkRes.status === 404);
      }

      if (
        authRes.status === 401 ||
        authRes.status === 403 ||
        restRes.status === 401 ||
        restRes.status === 403
      ) {
        keyAccepted = false;
        connectivityError = `Supabase rejected the configured API key (auth HTTP ${authRes.status}, rest HTTP ${restRes.status}).`;
      } else if (envStatus.isDashboardUrl || envStatus.hasNonRootPath || !envStatus.isSupabaseApiDomain) {
        connectivityError =
          'The configured URL returned HTTP 404 because it contains an extra path beyond the root Project URL (https://<project-ref>.supabase.co).';
      } else {
        connectivityError = `Supabase endpoints returned HTTP ${authRes.status} (auth settings) and HTTP ${restRes.status} (rest root). The project may be paused, deleted, or misconfigured.`;
      }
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
    authContentType,
    supabaseGatewayDetected,
    errorCodeHint,
    originProbe,
    databaseProbe,
    geminiEnvPresent: Boolean(process.env.GEMINI_API_KEY),
    connectivityError,
  };
}
