'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, Eye, EyeOff, Lock, Paintbrush, Store, UserPlus } from 'lucide-react';
import {
  adaptiveAuthStorage,
  getBrowserSupabaseClient,
  getRememberMePreference,
  saveRememberedUser,
} from '../../../../src/lib/supabase.ts';
import type { PublicSellerChoice } from '../../../../src/lib/server/sellerAuth.ts';
import type { PublicUser } from '../../../../src/types/storefront.ts';

const AUTH_TOKEN_STORAGE_KEY = 'kinamall_auth_token_v1';

interface SellerAuthGateProps {
  mode: 'seller' | 'builder' | 'store-setup';
  storeChoices?: PublicSellerChoice[];
  requestedSlug?: string | null;
}

type GateTab = 'login' | 'register' | 'claim';

export const SellerAuthGate: React.FC<SellerAuthGateProps> = ({
  mode,
  storeChoices = [],
  requestedSlug = null,
}) => {
  const router = useRouter();

  const unclaimedChoices = useMemo(
    () => storeChoices.filter((c) => !c.isClaimed),
    [storeChoices]
  );

  const defaultClaimSlug = useMemo(() => {
    if (requestedSlug && unclaimedChoices.some((c) => c.slug === requestedSlug)) {
      return requestedSlug;
    }
    return unclaimedChoices[0]?.slug || '';
  }, [requestedSlug, unclaimedChoices]);

  const canClaim = mode !== 'store-setup' && unclaimedChoices.length > 0;
  const [tab, setTab] = useState<GateTab>('login');
  const [claimSlug, setClaimSlug] = useState(defaultClaimSlug);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [busy, setBusy] = useState(false);
  const [resendBusy, setResendBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);

  const persistSessionAndRefresh = (token: string, user: PublicUser) => {
    adaptiveAuthStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    if (getRememberMePreference()) {
      saveRememberedUser(user);
    }
    router.refresh();
  };

  const handleResendVerification = async (targetEmail: string) => {
    setResendBusy(true);
    setError(null);
    const cleanedEmail = targetEmail.trim().toLowerCase();
    try {
      const supabase = getBrowserSupabaseClient();
      if (supabase) {
        const { error: resendErr } = await supabase.auth.resend({
          type: 'signup',
          email: cleanedEmail,
          options: { emailRedirectTo: window.location.origin },
        });
        if (resendErr) throw new Error(resendErr.message);
        setSuccess('Verification email sent. Please check your inbox and spam folder.');
        return;
      }

      const res = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ email: cleanedEmail }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not resend verification email.');
      setSuccess(data.message || 'Verification email sent.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend verification email.');
    } finally {
      setResendBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setBusy(true);

    const trimmedEmail = email.trim().toLowerCase();
    const trimmedName = fullName.trim();
    const trimmedPhone = phone.trim();

    try {
      if (tab === 'claim') {
        if (!claimSlug) {
          throw new Error('Select an unclaimed storefront to claim.');
        }
        const res = await fetch(`/api/tenants/${encodeURIComponent(claimSlug)}/claim`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          credentials: 'same-origin',
          body: JSON.stringify({
            fullName: trimmedName || undefined,
            email: trimmedEmail,
            password,
          }),
        });
        const data = (await res.json()) as { token?: string; user?: PublicUser; error?: string };
        if (!res.ok || !data.token || !data.user) {
          throw new Error(data.error || 'Could not claim storefront ownership.');
        }
        persistSessionAndRefresh(data.token, data.user);
        return;
      }

      if (tab === 'register') {
        if (trimmedName.length < 2) {
          throw new Error('Full name is required (at least 2 characters).');
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
          throw new Error('Please enter a valid email address.');
        }
        const digits = trimmedPhone.replace(/\D/g, '');
        if (!/^[+\d\s().-]{7,24}$/.test(trimmedPhone) || digits.length < 7 || digits.length > 15) {
          throw new Error('Please enter a valid WhatsApp phone number (e.g. +675 7123 4490).');
        }
        if (password.length < 8) {
          throw new Error('Password must be at least 8 characters long.');
        }
        if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password)) {
          throw new Error(
            'Password must include at least one uppercase letter, one lowercase letter, and one number.'
          );
        }
        if (password !== confirmPassword) {
          throw new Error('Passwords do not match.');
        }

        const supabase = getBrowserSupabaseClient();
        if (supabase) {
          const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
            email: trimmedEmail,
            password,
            options: {
              data: { full_name: trimmedName, phone: trimmedPhone },
              emailRedirectTo: window.location.origin,
            },
          });
          if (signUpError) {
            throw new Error(signUpError.message);
          }
          if (!signUpData.user) {
            throw new Error('Registration did not return a user record.');
          }
          if (Array.isArray(signUpData.user.identities) && signUpData.user.identities.length === 0) {
            throw new Error('An account with this email is already registered. Sign in instead.');
          }
          if (!signUpData.session || !signUpData.user.email_confirmed_at) {
            setPendingVerificationEmail(trimmedEmail);
            setSuccess(
              'Account created! Please verify your email address via the link sent to your inbox, then sign in.'
            );
            setPassword('');
            setConfirmPassword('');
            return;
          }

          const sessionRes = await fetch('/api/auth/supabase-session', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${signUpData.session.access_token}`,
            },
            credentials: 'same-origin',
          });
          const sessionData = (await sessionRes.json()) as {
            token?: string;
            user?: PublicUser;
            error?: string;
          };
          if (!sessionRes.ok || !sessionData.token || !sessionData.user) {
            throw new Error(sessionData.error || 'Could not initialize account session.');
          }
          persistSessionAndRefresh(sessionData.token, sessionData.user);
          return;
        }

        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            fullName: trimmedName,
            email: trimmedEmail,
            phone: trimmedPhone,
            password,
            confirmPassword,
          }),
        });
        const data = (await res.json()) as {
          token?: string;
          user?: PublicUser;
          requiresEmailVerification?: boolean;
          message?: string;
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || 'Registration failed.');
        }
        if (data.requiresEmailVerification || !data.token || !data.user) {
          setPendingVerificationEmail(trimmedEmail);
          setSuccess(data.message || 'Check your email to verify your account, then sign in.');
          setPassword('');
          setConfirmPassword('');
          return;
        }
        persistSessionAndRefresh(data.token, data.user);
        return;
      }

      // Sign in
      const supabase = getBrowserSupabaseClient();
      if (supabase) {
        const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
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
            throw new Error(sessionData.error || 'Could not initialize seller session.');
          }
          persistSessionAndRefresh(sessionData.token, sessionData.user);
          return;
        }

        if (signInError && /email not confirmed/i.test(signInError.message)) {
          setPendingVerificationEmail(trimmedEmail);
          throw new Error(
            'Please verify your email address before signing in. Check your inbox for the verification link.'
          );
        }
      }

      // Express login (supports both Supabase Auth accounts and legacy claimed seller accounts)
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ email: trimmedEmail, password }),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: PublicUser;
        code?: string;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        if (data.code === 'EMAIL_NOT_CONFIRMED') {
          setPendingVerificationEmail(trimmedEmail);
        }
        throw new Error(data.error || 'Invalid email or password.');
      }

      persistSessionAndRefresh(data.token, data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const title =
    mode === 'builder'
      ? 'Storefront Theme Customizer Studio'
      : mode === 'store-setup'
        ? 'KinaMall Store Setup & Onboarding'
        : 'Seller Hub & Operations';

  const subtitle =
    mode === 'builder'
      ? 'Sign in with your seller account to edit themes, branding, navigation pages, and publish updates.'
      : mode === 'store-setup'
        ? 'Sign in or create an account to launch or manage your KinaMall seller storefront.'
        : 'Sign in with your seller account to manage products, inventory, orders, and payouts.';

  return (
    <div className="mx-auto max-w-lg py-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-[#B91C2B]">
            {mode === 'builder' ? (
              <Paintbrush className="h-5 w-5" aria-hidden="true" />
            ) : mode === 'store-setup' ? (
              <Store className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Lock className="h-5 w-5" aria-hidden="true" />
            )}
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">{title}</h1>
            <p className="text-xs text-slate-600">{subtitle}</p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setError(null);
            }}
            className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition cursor-pointer ${
              tab === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Seller Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('register');
              setError(null);
            }}
            className={`inline-flex flex-1 items-center justify-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold transition cursor-pointer ${
              tab === 'register'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Create Account</span>
          </button>
          {canClaim && (
            <button
              type="button"
              onClick={() => {
                setTab('claim');
                setError(null);
              }}
              className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                tab === 'claim'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Claim Store
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          {tab === 'claim' && canClaim && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Storefront to Claim
              </label>
              <select
                value={claimSlug}
                onChange={(e) => setClaimSlug(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#B91C2B] focus:outline-none"
              >
                {unclaimedChoices.map((choice) => (
                  <option key={choice.id} value={choice.slug}>
                    {choice.name} ({choice.slug})
                  </option>
                ))}
              </select>
            </div>
          )}

          {(tab === 'register' || tab === 'claim') && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Full Name {tab === 'claim' ? '(Owner)' : ''}
              </label>
              <input
                type="text"
                required={tab === 'register'}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Otto Kagl"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#B91C2B] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seller@yourstore.pg"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#B91C2B] focus:outline-none"
            />
          </div>

          {tab === 'register' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                WhatsApp Phone Number
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+675 7123 4490"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#B91C2B] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={tab === 'register' ? 8 : 6}
                autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={tab === 'register' ? '8+ chars with upper, lower, number' : '••••••••'}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:border-[#B91C2B] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {tab === 'register' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Confirm Password
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#B91C2B] focus:outline-none"
              />
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              {error}
            </div>
          )}

          {success && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          {pendingVerificationEmail && (
            <button
              type="button"
              disabled={resendBusy}
              onClick={() => handleResendVerification(pendingVerificationEmail)}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60 cursor-pointer"
            >
              {resendBusy
                ? 'Sending verification email...'
                : `Resend verification email to ${pendingVerificationEmail}`}
            </button>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-[#B91C2B] py-2.5 text-sm font-semibold text-white hover:bg-[#991B26] disabled:opacity-60 cursor-pointer"
          >
            {busy
              ? 'Authenticating...'
              : tab === 'claim'
                ? 'Claim Ownership & Enter'
                : tab === 'register'
                  ? 'Create Account & Continue'
                  : 'Sign In to Workspace'}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
          <Link href="/" className="hover:text-slate-800 hover:underline">
            ← Back to KinaMall Marketplace
          </Link>
          {requestedSlug && (
            <Link
              href={`/store/${encodeURIComponent(requestedSlug)}`}
              className="font-medium text-[#B91C2B] hover:underline"
            >
              View Public Storefront →
            </Link>
          )}
        </div>
      </div>
    </div>
  );
};
