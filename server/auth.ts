import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '../src/types/storefront.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');
const MIN_PRODUCTION_SESSION_SECRET_LEN = 32;
const MIN_DEV_SESSION_SECRET_LEN = 16;

export class SessionConfigError extends Error {
  readonly statusCode = 503;
  readonly code = 'SESSION_SECRET_MISSING';

  constructor(message: string) {
    super(message);
    this.name = 'SessionConfigError';
  }
}

export function isStrictProductionSession(): boolean {
  return Boolean(process.env.VERCEL) || process.env.NODE_ENV === 'production';
}

export function isSessionSecretConfigured(): boolean {
  const secret = typeof process.env.SESSION_SECRET === 'string' ? process.env.SESSION_SECRET.trim() : '';
  if (isStrictProductionSession()) {
    return secret.length >= MIN_PRODUCTION_SESSION_SECRET_LEN;
  }
  return true;
}

function resolveSigningSecretOrNull(): string | null {
  const secret = typeof process.env.SESSION_SECRET === 'string' ? process.env.SESSION_SECRET.trim() : '';
  if (isStrictProductionSession()) {
    return secret.length >= MIN_PRODUCTION_SESSION_SECRET_LEN ? secret : null;
  }
  return secret.length >= MIN_DEV_SESSION_SECRET_LEN ? secret : EPHEMERAL_SECRET;
}

function getSessionSecretOrThrow(): string {
  const resolved = resolveSigningSecretOrNull();
  if (!resolved) {
    throw new SessionConfigError(
      `SESSION_SECRET (at least ${MIN_PRODUCTION_SESSION_SECRET_LEN} characters) must be configured in production.`
    );
  }
  return resolved;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export interface SessionClaims {
  userId: string;
  email: string;
  role: UserRole;
  sellerSlug?: string;
  exp: number;
}

export function signSessionToken(claims: Omit<SessionClaims, 'exp'>): string {
  const secret = getSessionSecretOrThrow();
  const payload: SessionClaims = {
    ...claims,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', secret)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionClaims | null {
  const secret = resolveSigningSecretOrNull();
  if (!secret) {
    // Fail closed without throwing if production SESSION_SECRET is unset
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(encoded)
    .digest('base64url');
  if (!timingSafeEqualStrings(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as SessionClaims;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export const KINAMALL_SESSION_COOKIE = 'kinamall_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export function parseSessionCookie(req: Request): string | null {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(';');
  for (const part of pairs) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === KINAMALL_SESSION_COOKIE) {
      try {
        return decodeURIComponent(part.slice(eqIdx + 1).trim()) || null;
      } catch {
        return null;
      }
    }
  }
  return null;
}

function isHttpsRequest(req: Request): boolean {
  const forwardedProto = req.headers['x-forwarded-proto'];
  if (typeof forwardedProto === 'string') {
    const first = forwardedProto.split(',')[0]?.trim().toLowerCase();
    if (first === 'https') return true;
    if (first === 'http') return false;
  }
  return req.secure || process.env.NODE_ENV === 'production';
}

export function setSessionCookie(res: Response, req: Request, token: string): void {
  const secure = isHttpsRequest(req);
  const parts = [
    `${KINAMALL_SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${SESSION_MAX_AGE_SECONDS}`,
    'HttpOnly',
    secure ? 'SameSite=None' : 'SameSite=Lax',
    ...(secure ? ['Secure', 'Partitioned'] : []),
  ];
  res.append('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res: Response, req: Request): void {
  const secure = isHttpsRequest(req);
  const parts = [
    `${KINAMALL_SESSION_COOKIE}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
    secure ? 'SameSite=None' : 'SameSite=Lax',
    ...(secure ? ['Secure', 'Partitioned'] : []),
  ];
  res.append('Set-Cookie', parts.join('; '));
}

function isTrustedCookieMutationRequest(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }
  const requestedWith = req.headers['x-requested-with'];
  if (typeof requestedWith === 'string' && requestedWith.trim().length > 0) {
    return true;
  }
  const expectedHost = (
    (typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0]
      : req.headers.host) || ''
  )
    .trim()
    .toLowerCase();

  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
  if (originHeader && expectedHost) {
    try {
      const originHost = new URL(originHeader).host.toLowerCase();
      if (originHost === expectedHost) return true;
    } catch {
      return false;
    }
  }
  const refererHeader = typeof req.headers.referer === 'string' ? req.headers.referer.trim() : '';
  if (refererHeader && expectedHost) {
    try {
      const refHost = new URL(refererHeader).host.toLowerCase();
      if (refHost === expectedHost) return true;
    } catch {
      return false;
    }
  }
  return false;
}

export interface AuthenticatedRequest extends Request {
  auth?: SessionClaims;
}

export function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const claims = verifySessionToken(authHeader.slice(7).trim());
    if (claims) {
      req.auth = claims;
    }
    next();
    return;
  }

  const cookieToken = parseSessionCookie(req);
  if (cookieToken && isTrustedCookieMutationRequest(req)) {
    const claims = verifySessionToken(cookieToken);
    if (claims) {
      req.auth = claims;
    }
  }
  next();
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const claims = verifySessionToken(authHeader.slice(7).trim());
    if (!claims) {
      res.status(401).json({ error: 'Invalid or expired session token.' });
      return;
    }
    req.auth = claims;
    next();
    return;
  }

  const cookieToken = parseSessionCookie(req);
  if (!cookieToken) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  if (!isTrustedCookieMutationRequest(req)) {
    res.status(403).json({ error: 'Cross-origin request verification failed.' });
    return;
  }

  const claims = verifySessionToken(cookieToken);
  if (!claims) {
    res.status(401).json({ error: 'Invalid or expired session token.' });
    return;
  }
  req.auth = claims;
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.auth.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this action.' });
      return;
    }
    next();
  };
}
