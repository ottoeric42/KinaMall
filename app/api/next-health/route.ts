import { NextResponse } from 'next/server';
import { getFallbackReason, getPersistenceMode } from '../../../server/storeDb.ts';
import { getSupabaseEnvStatus } from '../../../server/supabase.ts';

export const dynamic = 'force-dynamic';

export async function GET() {
  const supabaseEnv = getSupabaseEnvStatus();
  return NextResponse.json({
    status: 'ok',
    framework: 'nextjs-app-router',
    ssrEnabled: true,
    persistenceMode: getPersistenceMode(),
    fallbackReason: getFallbackReason(),
    supabaseConfigured: Boolean(supabaseEnv.hasUrl && supabaseEnv.hasKey),
    timestamp: new Date().toISOString(),
  });
}
