'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, KeyRound, Mail } from 'lucide-react';
import {
  adaptiveAuthStorage,
  getBrowserSupabaseClient,
} from '../../../../src/lib/supabase.ts';
import type { PublicUser } from '../../../../src/types/storefront.ts';

const AUTH_TOKEN_STORAGE_KEY = 'kinamall_auth_token_v1';

interface AdminAuthGateProps {
  needsBootstrap: boolean;
}

export const AdminAuthGate: React.FC<AdminAuthGateProps> = ({
  needsBootstrap: initialNeedsBootstrap,
}) => {
  const router = useRouter();
  const [needsBootstrap, setNeedsBootstrap] = useState(initialNeedsBootstrap);
  const [authMethod, setAuthMethod] = useState<'passcode' | 'email'>('passcode');
  const [passcode, setPasscode] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePasscodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const endpoint = needsBootstrap ? '/api/admin/bootstrap' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        credentials: 'same-origin',
        body: JSON.stringify({ passcode }),
      });
      const payload = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !payload.token) {
        throw new Error(payload.error || 'Admin authentication failed.');
      }
      adaptiveAuthStorage.setItem(AUTH_TOKEN_STORAGE_KEY, payload.token);
      setPasscode('');
      setNeedsBootstrap(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const cleanedEmail = email.trim().toLowerCase();
    try {
      const supabase = getBrowserSupabaseClient();
      if (supabase) {
        const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
          email: cleanedEmail,
          password,
        });
        if (!signInError && signInData.session) {
          const sessionRes = await fetch('/api/auth/supabase-session', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${signInData.session.access_token}`,
            },
            credentials: 'same-origin',
          });
          const sessionData = (await sessionRes.json()) as {
            token?: string;
            user?: PublicUser;
            error?: string;
          };
          if (!sessionRes.ok || !sessionData.token || !sessionData.user) {
            throw new Error(sessionData.error || 'Could not verify admin session.');
          }
          if (sessionData.user.role !== 'admin') {
            throw new Error('This account does not have platform administrator permissions.');
          }
          adaptiveAuthStorage.setItem(AUTH_TOKEN_STORAGE_KEY, sessionData.token);
          router.refresh();
          return;
        }
      }

      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        credentials: 'same-origin',
        body: JSON.stringify({ email: cleanedEmail, password }),
      });
      const payload = (await res.json()) as {
        token?: string;
        user?: PublicUser;
        error?: string;
      };
      if (!res.ok || !payload.token || !payload.user) {
        throw new Error(payload.error || 'Invalid email or password.');
      }
      if (payload.user.role !== 'admin') {
        throw new Error('This account does not have platform administrator permissions.');
      }
      adaptiveAuthStorage.setItem(AUTH_TOKEN_STORAGE_KEY, payload.token);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin email sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-10 pb-24 md:py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs md:p-8">
        <div className="flex items-center gap-3">
          <img
            src="/kinamall-symbol.png"
            alt="KinaMall symbol"
            className="h-10 w-10 shrink-0 rounded-xl object-contain"
          />
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {needsBootstrap && authMethod === 'passcode'
                ? 'Claim Admin Console'
                : 'Platform Admin Sign-In'}
            </h1>
            <p className="text-xs text-slate-500">
              {authMethod === 'passcode'
                ? needsBootstrap
                  ? 'First-run setup: choose an administrator passcode (6+ characters).'
                  : 'Enter your KinaMall platform administrator passcode.'
                : 'Sign in with an authorized administrator email account.'}
            </p>
          </div>
        </div>

        <div className="mt-5 flex gap-1.5 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setAuthMethod('passcode');
              setError(null);
            }}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition cursor-pointer ${
              authMethod === 'passcode'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{needsBootstrap ? 'Bootstrap Passcode' : 'Admin Passcode'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMethod('email');
              setError(null);
            }}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition cursor-pointer ${
              authMethod === 'email'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Admin Email</span>
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900"
          >
            {error}
          </div>
        )}

        {authMethod === 'passcode' ? (
          <form onSubmit={handlePasscodeSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {needsBootstrap ? 'Set Admin Passcode' : 'Admin Passcode'}
              </label>
              <div className="relative mt-1">
                <input
                  type={showSecret ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete={needsBootstrap ? 'new-password' : 'current-password'}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 pr-10 text-sm focus:border-[#B91C2B] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowSecret((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label={showSecret ? 'Hide passcode' : 'Show passcode'}
                >
                  {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-[#B91C2B] py-2.5 text-sm font-semibold text-white hover:bg-[#991522] disabled:opacity-50 cursor-pointer"
            >
              {busy
                ? 'Verifying...'
                : needsBootstrap
                  ? 'Claim Admin Access'
                  : 'Sign In to Admin'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleEmailSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Administrator Email
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@kinamall.com"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#B91C2B] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Password</label>
              <div className="relative mt-1">
                <input
                  type={showSecret ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 pr-10 text-sm focus:border-[#B91C2B] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowSecret((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label={showSecret ? 'Hide password' : 'Show password'}
                >
                  {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-[#B91C2B] py-2.5 text-sm font-semibold text-white hover:bg-[#991522] disabled:opacity-50 cursor-pointer"
            >
              {busy ? 'Signing In...' : 'Sign In as Administrator'}
            </button>
          </form>
        )}

        <div className="mt-5 border-t border-slate-100 pt-4 text-xs text-slate-500">
          <Link href="/" className="hover:text-slate-800 hover:underline">
            ← Back to KinaMall Marketplace
          </Link>
        </div>
      </div>
    </div>
  );
};
