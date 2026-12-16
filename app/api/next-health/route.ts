import { NextResponse } from 'next/server';
import { isSessionSecretConfigured } from '../../../server/auth.ts';
import {
  getDb,
  getFallbackReason,
  getPersistenceMode,
  isStrictProductionPersistence,
  PersistenceUnavailableError,
} from '../../../server/storeDb.ts';
import { getSupabaseEnvStatus } from '../../../server/supabase.ts';

export const dynamic = 'force-dynamic';

export async function GET() {
  const supabaseEnv = getSupabaseEnvStatus();
  const sessionConfigured = isSessionSecretConfigured();
  const strictProduction = isStrictProductionPersistence();

  let dbReady = false;
  let dbError: string | null = null;
  try {
    await getDb();
    dbReady = true;
  } catch (err) {
    dbError =
      err instanceof PersistenceUnavailableError
        ? err.message
        : 'Database connectivity check failed.';
  }

  const healthy =
    dbReady &&
    sessionConfigured &&
    (!strictProduction ||
      (supabaseEnv.hasUrl &&
        supabaseEnv.hasKey &&
        supabaseEnv.hasServiceRoleKey &&
        getPersistenceMode() === 'supabase'));

  return NextResponse.json(
    {
      status: healthy ? 'ok' : 'degraded',
      framework: 'nextjs-app-router',
      ssrEnabled: true,
      strictProduction,
      persistenceMode: dbReady ? getPersistenceMode() : 'unavailable',
      sessionConfigured,
      supabaseConfigured: Boolean(
        supabaseEnv.hasUrl && supabaseEnv.hasKey && supabaseEnv.hasServiceRoleKey
      ),
      fallbackReason: dbError || getFallbackReason(),
      timestamp: new Date().toISOString(),
    },
    { status: healthy ? 200 : 503 }
  );
}
