import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Check,
  Eye,
  EyeOff,
  LogOut,
  MailCheck,
  MapPin,
  Package,
  Plus,
  Settings,
  Store,
  Truck,
  User,
} from 'lucide-react';
import { formatKina } from '../config/themes.ts';
import {
  clearRememberedUser,
  getBrowserSupabaseClient,
  getRememberedUser,
  getRememberMePreference,
  saveRememberedUser,
  setRememberMePreference,
  type RememberedUserProfile,
} from '../lib/supabase.ts';
import type {
  Order,
  Product,
  PublicUser,
  SellerTenant,
} from '../types/storefront.ts';
import type { MarketplaceSectionTab } from './MarketplaceHeader.tsx';
import { ProductVisual } from './ProductVisual.tsx';

interface CustomerAccountViewProps {
  currentUser: PublicUser | null;
  authToken: string | null;
  sessionAuthenticated?: boolean;
  tenants: SellerTenant[];
  products: Product[];
  orders: Order[];
  avatarUrl?: string | null;
  initialAuthMode?: 'login' | 'register';
  authModeRequestKey?: number;
  initialAccountTab?: AccountTab;
  accountTabRequestKey?: number;
  setupStorePrompt?: boolean;
  onAuthSuccess: (token: string, user: PublicUser, createdTenant?: SellerTenant, createdProduct?: Product) => void;
  onUserUpdated: (user: PublicUser) => void;
  onLogout: () => void;
  onAddToCart: (product: Product) => void;
  onToggleSaveProduct: (productId: string) => void;
  onNavigateTab: (tab: MarketplaceSectionTab) => void;
  onEditProfile: () => void;
  onSetupStore: (startNew?: boolean) => void;
  onOpenStoreSetup?: (slug: string) => void;
  onOpenSellerStore: (slug: string) => void;
  onVisitStorefront: (slug: string) => void;
}

export type AccountTab = 'orders' | 'saved' | 'profile' | 'settings';

function isSafeAvatarSrc(src?: string | null): src is string {
  if (!src) return false;
  return (
    src.startsWith('data:image/png;base64,') ||
    src.startsWith('data:image/jpeg;base64,') ||
    src.startsWith('data:image/webp;base64,') ||
    src.startsWith('https://')
  );
}

export const CustomerAccountView: React.FC<CustomerAccountViewProps> = ({
  currentUser,
  authToken,
  sessionAuthenticated = false,
  tenants,
  products,
  orders: allOrders,
  avatarUrl = null,
  initialAuthMode = 'login',
  authModeRequestKey = 0,
  initialAccountTab = 'orders',
  accountTabRequestKey = 0,
  setupStorePrompt = false,
  onAuthSuccess,
  onUserUpdated,
  onLogout,
  onAddToCart,
  onToggleSaveProduct,
  onNavigateTab,
  onEditProfile,
  onSetupStore,
  onOpenStoreSetup,
  onOpenSellerStore,
  onVisitStorefront,
}) => {
  const hasSessionAuth = Boolean(authToken || sessionAuthenticated);
  const [authMode, setAuthMode] = useState<'login' | 'register'>(initialAuthMode);
  const [rememberMe, setRememberMe] = useState<boolean>(() => getRememberMePreference());
  const [rememberedUser, setRememberedUser] = useState<RememberedUserProfile | null>(() =>
    getRememberedUser()
  );
  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(() => {
    if (initialAuthMode !== 'login') return '';
    return getRememberedUser()?.email || '';
  });
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [resendBusy, setResendBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);

  useEffect(() => {
    setAuthMode(initialAuthMode);
    if (initialAuthMode !== 'register') {
      const saved = getRememberedUser();
      setRememberedUser(saved);
      if (saved && !email.trim()) {
        setEmail(saved.email);
      }
    }
    setAuthError(null);
    setAuthSuccess(null);
  }, [initialAuthMode, authModeRequestKey]);

  useEffect(() => {
    if (!currentUser && authMode === 'login') {
      const saved = getRememberedUser();
      setRememberedUser(saved);
      if (saved && !email.trim()) {
        setEmail(saved.email);
      }
    }
  }, [currentUser, authMode]);

  const [accountTab, setAccountTab] = useState<AccountTab>(initialAccountTab);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [customerOrders, setCustomerOrders] = useState<Order[]>(() => {
    if (!currentUser) return [];
    const normalizedEmail = currentUser.email.toLowerCase();
    return allOrders.filter(
      (o) =>
        o.customerId === currentUser.id ||
        o.customer.email.toLowerCase() === normalizedEmail
    );
  });

  useEffect(() => {
    if (accountTabRequestKey > 0) {
      setAccountTab(initialAccountTab);
    }
  }, [initialAccountTab, accountTabRequestKey]);

  // Profile edit state
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editCity, setEditCity] = useState('Port Moresby');
  const [editProvince, setEditProvince] = useState('National Capital District');
  const [editPostal, setEditPostal] = useState('121');
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!currentUser) return;
    setEditName(currentUser.fullName);
    setEditPhone(currentUser.phone);
    setEditAddress(currentUser.defaultAddress.address);
    setEditCity(currentUser.defaultAddress.city);
    setEditProvince(currentUser.defaultAddress.province);
    setEditPostal(currentUser.defaultAddress.postalCode);
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser || !hasSessionAuth) {
      setCustomerOrders([]);
      return;
    }
    const headers: Record<string, string> = {
      'X-Requested-With': 'XMLHttpRequest',
    };
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }
    fetch('/api/customer/orders', {
      headers,
      credentials: 'same-origin',
    })
      .then((r) => (r.ok ? r.json() : { orders: [] }))
      .then((data) => {
        const list = (data.orders || []) as Order[];
        setCustomerOrders(list);
      })
      .catch(() => {
        setCustomerOrders(
          allOrders.filter(
            (o) =>
              o.customerId === currentUser.id ||
              o.customer.email.toLowerCase() === currentUser.email.toLowerCase()
          )
        );
      });
  }, [currentUser, authToken, hasSessionAuth, allOrders]);

  const validateRegistrationClient = (): string | null => {
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPhone = phone.trim();

    if (trimmedName.length < 2) {
      return 'Full name is required (at least 2 characters).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      return 'Please enter a valid email address.';
    }
    const digits = trimmedPhone.replace(/\D/g, '');
    if (!/^[+\d\s().-]{7,24}$/.test(trimmedPhone) || digits.length < 7 || digits.length > 15) {
      return 'Please enter a valid WhatsApp phone number (e.g. +675 7123 4490).';
    }
    if (password.length < 8) {
      return 'Password must be at least 8 characters long.';
    }
    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password)) {
      return 'Password must include at least one uppercase letter, one lowercase letter, and one number.';
    }
    if (!confirmPassword) {
      return 'Please confirm your password.';
    }
    if (password !== confirmPassword) {
      return 'Passwords do not match.';
    }
    return null;
  };

  const handleResendVerification = async (targetEmail: string) => {
    setResendBusy(true);
    setAuthError(null);
    const cleanedEmail = targetEmail.trim().toLowerCase();
    try {
      const supabase = getBrowserSupabaseClient();
      if (supabase) {
        const { error } = await supabase.auth.resend({
          type: 'signup',
          email: cleanedEmail,
          options: {
            emailRedirectTo: window.location.origin,
          },
        });
        if (error) throw new Error(error.message);
        setAuthSuccess('Verification email sent. Please check your inbox and spam folder.');
        return;
      }

      const res = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanedEmail }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not resend verification email.');
      setAuthSuccess(data.message || 'Verification email sent. Please check your inbox.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not resend verification email.');
    } finally {
      setResendBusy(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);

    if (authMode === 'register') {
      const validationError = validateRegistrationClient();
      if (validationError) {
        setAuthError(validationError);
        return;
      }
    }

    setAuthBusy(true);
    try {
      if (authMode === 'register') {
        const supabase = getBrowserSupabaseClient();
        if (supabase) {
          const trimmedName = fullName.trim();
          const trimmedEmail = email.trim().toLowerCase();
          const trimmedPhone = phone.trim();

          const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
            email: trimmedEmail,
            password,
            options: {
              data: {
                full_name: trimmedName,
                phone: trimmedPhone,
              },
              emailRedirectTo: window.location.origin,
            },
          });

          if (signUpError) {
            if (
              /already registered|already exists|user_already_exists/i.test(signUpError.message) ||
              signUpError.status === 422
            ) {
              throw new Error(
                'An account with this email address is already registered. Please sign in instead.'
              );
            }
            throw new Error(signUpError.message);
          }

          if (!signUpData.user) {
            throw new Error('Registration did not return a user record from Supabase Auth.');
          }

          // Supabase returns an empty identities array when confirmation is enabled for an existing email
          if (Array.isArray(signUpData.user.identities) && signUpData.user.identities.length === 0) {
            throw new Error(
              'An account with this email address is already registered. Please sign in instead.'
            );
          }

          const session = signUpData.session;
          if (rememberMe) {
            saveRememberedUser({
              email: trimmedEmail,
              fullName: trimmedName,
              phone: trimmedPhone,
              role: 'customer',
            });
            setRememberedUser(getRememberedUser());
          }
          if (!session || !signUpData.user.email_confirmed_at) {
            setPendingVerificationEmail(trimmedEmail);
            setAuthSuccess(
              'Account created! We sent a verification link to your email address. Please verify your email before signing in.'
            );
            setPassword('');
            setConfirmPassword('');
            return;
          }

          const sessionRes = await fetch('/api/auth/supabase-session', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Requested-With': 'XMLHttpRequest',
              Authorization: `Bearer ${session.access_token}`,
            },
            credentials: 'same-origin',
          });
          const sessionData = await sessionRes.json();
          if (!sessionRes.ok) {
            throw new Error(sessionData.error || 'Could not initialize customer session.');
          }

          if (rememberMe && sessionData.user) {
            saveRememberedUser(sessionData.user);
            setRememberedUser(getRememberedUser());
          }
          setPendingVerificationEmail(null);
          onAuthSuccess(sessionData.token, sessionData.user);
          setPassword('');
          setConfirmPassword('');
          if (sessionData.user?.role === 'admin') {
            onNavigateTab('admin');
          }
          return;
        }
      }

      if (authMode === 'login') {
        setRememberMePreference(rememberMe);
        if (!rememberMe) {
          clearRememberedUser();
          setRememberedUser(null);
        }

        const supabase = getBrowserSupabaseClient();
        if (supabase) {
          const trimmedEmail = email.trim().toLowerCase();
          const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
            email: trimmedEmail,
            password,
          });

          if (signInError) {
            if (/email not confirmed/i.test(signInError.message)) {
              setPendingVerificationEmail(trimmedEmail);
              throw new Error(
                'Please verify your email address before signing in. Check your inbox for the verification link.'
              );
            }
            if (/invalid login credentials|invalid email or password/i.test(signInError.message)) {
              throw new Error('Invalid email or password. Please check your credentials.');
            }
            throw new Error(signInError.message);
          }

          if (!signInData.session || !signInData.user) {
            throw new Error('Sign in did not return an active session.');
          }

          const sessionRes = await fetch('/api/auth/supabase-session', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Requested-With': 'XMLHttpRequest',
              Authorization: `Bearer ${signInData.session.access_token}`,
            },
            credentials: 'same-origin',
          });
          const sessionData = await sessionRes.json();
          if (!sessionRes.ok) {
            throw new Error(sessionData.error || 'Could not load customer profile.');
          }

          if (rememberMe && sessionData.user) {
            saveRememberedUser(sessionData.user);
            setRememberedUser(getRememberedUser());
          }
          setPendingVerificationEmail(null);
          onAuthSuccess(sessionData.token, sessionData.user);
          setPassword('');
          setConfirmPassword('');
          return;
        }
      }

      const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        authMode === 'login'
          ? { email: email.trim().toLowerCase(), password }
          : {
              fullName: fullName.trim(),
              email: email.trim().toLowerCase(),
              phone: phone.trim(),
              password,
              confirmPassword,
            };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        credentials: 'same-origin',
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.code === 'EMAIL_NOT_CONFIRMED') {
          setPendingVerificationEmail(email.trim().toLowerCase());
        }
        throw new Error(data.error || 'Authentication failed.');
      }

      if (authMode === 'register' && data.requiresEmailVerification) {
        const registeredEmail = (data.user?.email || email.trim().toLowerCase()) as string;
        if (rememberMe) {
          saveRememberedUser({
            email: registeredEmail,
            fullName: fullName.trim(),
            phone: phone.trim(),
            role: 'customer',
          });
          setRememberedUser(getRememberedUser());
        }
        setPendingVerificationEmail(registeredEmail);
        setAuthSuccess(
          data.message ||
            'Account created! Please check your email and click the verification link before signing in.'
        );
        setPassword('');
        setConfirmPassword('');
        return;
      }

      if (rememberMe && data.user) {
        saveRememberedUser(data.user);
        setRememberedUser(getRememberedUser());
      } else if (authMode === 'login' && !rememberMe) {
        clearRememberedUser();
        setRememberedUser(null);
      }
      setPendingVerificationEmail(null);
      onAuthSuccess(data.token, data.user, data.tenant, data.product);
      setPassword('');
      setConfirmPassword('');
      if (authMode === 'login' && data.user?.role === 'admin') {
        onNavigateTab('admin');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasSessionAuth) return;
    setSaveMessage(null);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const res = await fetch('/api/customer/profile', {
        method: 'PATCH',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify({
          fullName: editName,
          phone: editPhone,
          defaultAddress: {
            address: editAddress,
            city: editCity,
            province: editProvince,
            postalCode: editPostal,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update profile.');
      onUserUpdated(data.user);
      setSaveMessage('Account profile and PNG delivery address updated.');
      setTimeout(() => setSaveMessage(null), 3500);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  if (!currentUser) {
    return (
      <div className="mx-auto max-w-xl px-4 py-8 pb-24 md:px-6 md:py-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 md:p-8">
            <div className="flex items-center gap-2 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError(null);
                  setAuthSuccess(null);
                }}
                className={`flex-1 rounded-md py-2 text-xs font-semibold cursor-pointer ${
                  authMode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setAuthError(null);
                  setAuthSuccess(null);
                }}
                className={`flex-1 rounded-md py-2 text-xs font-semibold cursor-pointer ${
                  authMode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Create Account
              </button>
            </div>

            {setupStorePrompt && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-3 text-xs text-slate-800">
                Sign in or create your KinaMall account first, then set up your independent seller storefront.
              </div>
            )}

            <div className="mt-5 flex items-center gap-3">
              <img
                src="/assets/aistudio/133f538b-e12b-4b2c-92de-dc3bdbe7d20c_d52d9f98.png"
                alt="KinaMall official logo"
                className="h-12 w-12 shrink-0 rounded-xl object-contain"
              />
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  {authMode === 'login' ? 'Sign in to KinaMall' : 'Create your KinaMall account'}
                </h1>
                <p className="mt-0.5 text-xs text-slate-500">
                  One KinaMall account to shop, track orders, save items, and optionally set up your own store.
                </p>
              </div>
            </div>

            {authSuccess && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950"
              >
                <div className="flex items-start gap-2.5">
                  <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <div className="flex-1 space-y-2">
                    <p className="font-semibold">Check your email to verify your account</p>
                    <p className="text-emerald-900">{authSuccess}</p>
                    {pendingVerificationEmail && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={resendBusy}
                          onClick={() => handleResendVerification(pendingVerificationEmail)}
                          className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
                        >
                          {resendBusy ? 'Sending...' : 'Resend Verification Email'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode('login');
                            setAuthError(null);
                          }}
                          className="rounded-lg bg-emerald-700 px-3 py-1.5 font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                        >
                          Go to Sign In
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {authError && (
              <div role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                <p>{authError}</p>
                {pendingVerificationEmail && authMode === 'login' && (
                  <button
                    type="button"
                    disabled={resendBusy}
                    onClick={() => handleResendVerification(pendingVerificationEmail)}
                    className="mt-2 font-semibold text-[#B91C2B] underline hover:no-underline disabled:opacity-50 cursor-pointer"
                  >
                    {resendBusy ? 'Resending verification email...' : 'Resend verification email'}
                  </button>
                )}
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
              {authMode === 'login' && rememberedUser && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900">
                      {rememberedUser.fullName || rememberedUser.email}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {rememberedUser.email}
                      {rememberedUser.phone ? ` · ${rememberedUser.phone}` : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEmail(rememberedUser.email);
                        setTimeout(() => passwordInputRef.current?.focus(), 0);
                      }}
                      className="rounded-md bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 border border-slate-300 hover:bg-slate-100 cursor-pointer"
                    >
                      Use saved
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (email.trim().toLowerCase() === rememberedUser.email.toLowerCase()) {
                          setEmail('');
                        }
                        clearRememberedUser();
                        setRememberedUser(null);
                      }}
                      className="text-[11px] font-medium text-slate-500 hover:text-[#B91C2B] cursor-pointer"
                    >
                      Forget
                    </button>
                  </div>
                </div>
              )}

              {authMode === 'register' && (
                <div>
                  <label htmlFor="reg-full-name" className="block text-xs font-medium text-slate-700">
                    Full Name <span className="text-[#B91C2B]">*</span>
                  </label>
                  <input
                    id="reg-full-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Grace Kila"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium text-slate-700">
                  Email Address {authMode === 'register' && <span className="text-[#B91C2B]">*</span>}
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="grace.kila@example.pg"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              {authMode === 'register' && (
                <div>
                  <label htmlFor="reg-phone" className="block text-xs font-medium text-slate-700">
                    Phone Number (WhatsApp) <span className="text-[#B91C2B]">*</span>
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    required
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+675 7123 4490"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Used for PNG order confirmations and WhatsApp delivery updates.
                  </p>
                </div>
              )}

              <div>
                <label htmlFor="auth-password" className="block text-xs font-medium text-slate-700">
                  Password {authMode === 'register' && <span className="text-[#B91C2B]">*</span>}
                </label>
                <div className="relative mt-1">
                  <input
                    ref={passwordInputRef}
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={authMode === 'register' ? 8 : 6}
                    autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      authMode === 'register'
                        ? 'At least 8 chars, upper, lower & number'
                        : 'Enter your password'
                    }
                    className="w-full rounded-lg border border-slate-300 py-2 pl-3 pr-10 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-2 flex items-center px-1 text-slate-500 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {authMode === 'register' && (
                  <p className="mt-1 text-[11px] text-slate-500">
                    Must be 8+ characters with an uppercase letter, lowercase letter, and number.
                  </p>
                )}
              </div>

              {authMode === 'register' && (
                <div>
                  <label htmlFor="reg-confirm-password" className="block text-xs font-medium text-slate-700">
                    Confirm Password <span className="text-[#B91C2B]">*</span>
                  </label>
                  <div className="relative mt-1">
                    <input
                      id="reg-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      className="w-full rounded-lg border border-slate-300 py-2 pl-3 pr-10 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      className="absolute inset-y-0 right-2 flex items-center px-1 text-slate-500 hover:text-slate-700 cursor-pointer"
                    >
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {confirmPassword.length > 0 && password !== confirmPassword && (
                    <p className="mt-1 text-[11px] text-rose-600">Passwords do not match.</p>
                  )}
                </div>
              )}

              {authMode === 'login' && (
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="auth-remember-me"
                    className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none"
                  >
                    <input
                      id="auth-remember-me"
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => {
                        const next = e.target.checked;
                        setRememberMe(next);
                        setRememberMePreference(next);
                        if (!next) {
                          clearRememberedUser();
                          setRememberedUser(null);
                        }
                      }}
                      className="h-4 w-4 rounded border-slate-300 accent-[#B91C2B] cursor-pointer"
                    />
                    <span>Remember me for faster login later</span>
                  </label>
                </div>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full rounded-lg bg-[#B91C2B] py-2.5 text-sm font-semibold text-white hover:bg-[#991522] disabled:opacity-50 cursor-pointer"
              >
                {authBusy
                  ? 'Processing...'
                  : authMode === 'login'
                    ? 'Sign In'
                    : 'Create My Account'}
              </button>

              <p className="text-center text-xs text-slate-600">
                {authMode === 'register' ? (
                  <>
                    Already have a KinaMall account?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('login');
                        setAuthError(null);
                        setAuthSuccess(null);
                      }}
                      className="font-semibold text-[#B91C2B] hover:underline cursor-pointer"
                    >
                      Sign in
                    </button>
                  </>
                ) : (
                  <>
                    New to KinaMall?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('register');
                        setAuthError(null);
                        setAuthSuccess(null);
                      }}
                      className="font-semibold text-[#B91C2B] hover:underline cursor-pointer"
                    >
                      Create My Account
                    </button>
                  </>
                )}
              </p>
            </form>
        </div>
      </div>
    );
  }

  const savedProducts = products.filter((p) => currentUser.savedProductIds.includes(p.id));
  const ownedTenants = tenants.filter(
    (t) =>
      t.ownerUserId === currentUser.id ||
      (currentUser.role === 'seller' && !t.ownerUserId && currentUser.sellerSlug === t.slug)
  );
  const canOpenSellerDashboard = ownedTenants.length > 0 || currentUser.role === 'seller';

  const userInitials = currentUser.fullName
    ? currentUser.fullName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'KM';

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-24 md:px-6 md:py-8">
      {/* 1. Personal Profile Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3.5">
          {isSafeAvatarSrc(avatarUrl ?? currentUser.avatarUrl ?? null) ? (
            <img
              src={(avatarUrl ?? currentUser.avatarUrl) || ''}
              alt={`${currentUser.fullName} profile photo`}
              referrerPolicy="no-referrer"
              className="h-14 w-14 shrink-0 rounded-2xl border border-slate-200 object-cover shadow-sm"
            />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#B91C2B] text-base font-bold text-white shadow-sm">
              {userInitials}
            </div>
          )}
          <div>
            <h1 className="text-xl font-bold text-slate-900">{currentUser.fullName}</h1>
            <p className="text-xs text-slate-500">
              {currentUser.email}
              {ownedTenants.length > 0
                ? ` · ${ownedTenants.length} ${ownedTenants.length === 1 ? 'Store' : 'Stores'}`
                : currentUser.sellerSlug
                  ? ` · ${currentUser.sellerSlug}.kinamall.com`
                  : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onEditProfile}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <MapPin className="h-3.5 w-3.5" />
            <span>Edit Profile</span>
          </button>
          {canOpenSellerDashboard && (
            <button
              type="button"
              onClick={() => {
                const targetSlug = ownedTenants[0]?.slug || currentUser.sellerSlug;
                if (targetSlug) {
                  onOpenSellerStore(targetSlug);
                } else {
                  onNavigateTab('seller');
                }
              }}
              className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
            >
              Seller Dashboard
            </button>
          )}
          {currentUser.role === 'admin' && (
            <button
              type="button"
              onClick={() => onNavigateTab('admin')}
              className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
            >
              Admin Console
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* 4. Compact Account Overview Summary Grid */}
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div
          onClick={() => setAccountTab('orders')}
          className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-white p-4 transition-all hover:border-slate-300 hover:shadow-xs"
        >
          <div>
            <p className="text-xs font-medium text-slate-500">My Orders</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{customerOrders.length}</p>
            <p className="mt-0.5 text-[11px] font-semibold text-[#B91C2B]">View order history &rarr;</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-[#B91C2B]">
            <Package className="h-5 w-5" />
          </div>
        </div>

        <div
          onClick={() => setAccountTab('saved')}
          className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-white p-4 transition-all hover:border-slate-300 hover:shadow-xs"
        >
          <div>
            <p className="text-xs font-medium text-slate-500">Saved Products</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{savedProducts.length}</p>
            <p className="mt-0.5 text-[11px] font-semibold text-[#B91C2B]">View wishlist &rarr;</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-[#B91C2B]">
            <Bookmark className="h-5 w-5" />
          </div>
        </div>

        <div
          onClick={() => {
            if (ownedTenants.length > 0) {
              const first = ownedTenants[0];
              if (first.publishedConfig?.isPublished === false && onOpenStoreSetup) {
                onOpenStoreSetup(first.slug);
              } else {
                onOpenSellerStore(first.slug);
              }
            } else {
              onSetupStore(false);
            }
          }}
          className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-white p-4 transition-all hover:border-slate-300 hover:shadow-xs"
        >
          <div>
            <p className="text-xs font-medium text-slate-500">My Stores</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{ownedTenants.length}</p>
            <p className="mt-0.5 text-[11px] font-semibold text-[#B91C2B]">
              {ownedTenants.length > 0 ? 'Manage storefronts \u2192' : 'Setup My Store \u2192'}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-[#B91C2B]">
            <Store className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* 2. Sell on KinaMall Section */}
      <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 sm:p-5">
        {ownedTenants.length > 0 ? (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Your Seller Storefronts</h2>
                <p className="text-xs text-slate-500">
                  Manage inventory, orders, and storefront design using this KinaMall account.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSetupStore(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Setup Another Store</span>
              </button>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {ownedTenants.map((store) => {
                const isDraftOnly = store.publishedConfig?.isPublished === false;
                return (
                <div
                  key={store.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-bold text-slate-900">{store.name}</p>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                          isDraftOnly
                            ? 'bg-slate-100 text-slate-700'
                            : store.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {isDraftOnly ? 'Draft' : store.status === 'active' ? 'Active' : 'Suspended'}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
                      {store.slug}.kinamall.com
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      {store.category} · {store.location}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    {isDraftOnly && onOpenStoreSetup ? (
                      <button
                        type="button"
                        onClick={() => onOpenStoreSetup(store.slug)}
                        className="flex-1 rounded-lg bg-[#B91C2B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#991522] cursor-pointer"
                      >
                        Finish Store Setup
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onOpenSellerStore(store.slug)}
                          className="flex-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                        >
                          Seller Dashboard
                        </button>
                        <button
                          type="button"
                          onClick={() => onVisitStorefront(store.slug)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <span>View</span>
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Sell on KinaMall</h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Launch your own independent PNG online storefront using this same KinaMall account—no second account required.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSetupStore(false)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#B91C2B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#991522] cursor-pointer"
            >
              <Store className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Setup My Store</span>
            </button>
          </div>
        )}
      </div>

      {/* Sub-navigation */}
      <div className="mt-5 flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1 overflow-x-auto">
        {(
          [
            ['orders', `Orders & Tracking (${customerOrders.length})`, Package],
            ['saved', `Saved (${savedProducts.length})`, Bookmark],
            ['profile', 'Profile & Address', MapPin],
            ['settings', 'Account Settings', Settings],
          ] as Array<[AccountTab, string, React.FC<{ className?: string }>]>
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setAccountTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer ${
              accountTab === id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {saveMessage && (
        <div role="status" className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          <Check className="h-4 w-4" />
          <span>{saveMessage}</span>
        </div>
      )}

      {/* ORDERS & TRACKING */}
      {accountTab === 'orders' && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className={`space-y-3 ${customerOrders.length === 0 ? 'lg:col-span-12' : 'lg:col-span-7'}`}>
            {customerOrders.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-10 text-center">
                <Package className="mx-auto h-10 w-10 text-slate-400" />
                <p className="mt-3 text-sm font-semibold text-slate-900">No orders placed yet</p>
                <p className="mt-1 text-xs text-slate-500">
                  Your orders will appear here once you start shopping on KinaMall.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateTab('home')}
                  className="mt-4 rounded-lg bg-[#B91C2B] px-5 py-2.5 text-xs font-semibold text-white cursor-pointer"
                >
                  Browse KinaMall
                </button>
              </div>
            ) : (
              customerOrders.map((order) => (
                <div
                  key={order.id}
                  className={`rounded-xl border p-4 transition-colors ${
                    selectedOrder?.id === order.id
                      ? 'border-[#B91C2B] bg-red-50/30'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        Order #{order.orderNumber}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {new Date(order.createdAt).toLocaleDateString()} · {order.items.length} items
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="tabular-nums text-sm font-bold text-slate-900">
                        {formatKina(order.totalAmount)}
                      </span>
                      <p className="mt-0.5 text-xs font-semibold text-[#B91C2B]">{order.status}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                    <span className="text-xs text-slate-600">
                      {order.sellerSubtotals.map((s) => s.sellerName).join(', ')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedOrder(order)}
                      className="text-xs font-semibold text-[#B91C2B] hover:underline cursor-pointer"
                    >
                      Track &amp; Details
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {customerOrders.length > 0 && (
            <div className="lg:col-span-5">
              {selectedOrder ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Tracking #{selectedOrder.orderNumber}
                      </h2>
                      <p className="text-xs text-slate-500">
                        Deliver to {selectedOrder.customer.address}, {selectedOrder.customer.city}
                      </p>
                    </div>
                    <Truck className="h-5 w-5 text-[#B91C2B]" />
                  </div>

                  <div className="mt-4 space-y-3">
                    {selectedOrder.trackingHistory.map((ev, idx) => (
                      <div key={`${ev.status}-${idx}`} className="flex items-start gap-3 text-xs">
                        <span className="mt-1 h-2 w-2 rounded-full bg-[#B91C2B] shrink-0" />
                        <div>
                          <p className="font-semibold text-slate-900">{ev.status}</p>
                          <p className="text-slate-600">{ev.note}</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs">
                    <p className="font-semibold text-slate-900">Items</p>
                    {selectedOrder.items.map((item) => (
                      <div key={item.productId} className="flex justify-between text-slate-700">
                        <span>
                          {item.quantity}× {item.title}
                        </span>
                        <span className="tabular-nums font-medium">
                          {formatKina(item.price * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                  Select an order to inspect itemized details and live tracking timeline.
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* SAVED PRODUCTS */}
      {accountTab === 'saved' && (
        <div className="mt-6">
          {savedProducts.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center text-xs text-slate-500">
              No saved products yet. Tap the bookmark icon on any product in KinaMall to save it here.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {savedProducts.map((product) => (
                <div
                  key={product.id}
                  className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white"
                >
                  <div className="aspect-[4/3] bg-slate-50">
                    <ProductVisual product={product} className="h-full w-full" />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-3">
                    <div>
                      <p className="text-[11px] text-slate-500">{product.sellerName}</p>
                      <p className="mt-0.5 text-xs font-semibold text-slate-900 line-clamp-2">
                        {product.title}
                      </p>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="tabular-nums text-sm font-bold text-slate-900">
                        {formatKina(product.price)}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onToggleSaveProduct(product.id)}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] text-slate-600 cursor-pointer"
                        >
                          Remove
                        </button>
                        <button
                          type="button"
                          onClick={() => onAddToCart(product)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#B91C2B] px-2.5 py-1 text-[11px] font-medium text-white cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                          Cart
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* PROFILE & DELIVERY ADDRESS */}
      {(accountTab === 'profile' || accountTab === 'settings') && (
        <form
          onSubmit={handleProfileSave}
          className="mt-6 max-w-xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">
              {accountTab === 'profile' ? 'Profile & PNG Delivery Address' : 'Account Preferences'}
            </h2>
            <button
              type="button"
              onClick={onEditProfile}
              className="text-xs font-semibold text-[#B91C2B] hover:underline cursor-pointer"
            >
              Open Full Edit Profile &rarr;
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Full Name</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Phone</label>
              <input
                type="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Street / Lot / Section</label>
            <input
              type="text"
              value={editAddress}
              onChange={(e) => setEditAddress(e.target.value)}
              placeholder="Section 44, Lot 12, Waigani"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Town / City</label>
              <input
                type="text"
                value={editCity}
                onChange={(e) => setEditCity(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Province</label>
              <input
                type="text"
                value={editProvince}
                onChange={(e) => setEditProvince(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Postal Code</label>
              <input
                type="text"
                value={editPostal}
                onChange={(e) => setEditPostal(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="rounded-lg bg-[#B91C2B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#991522] cursor-pointer"
          >
            Save Account Changes
          </button>
        </form>
      )}
    </div>
  );
};
