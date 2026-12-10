import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { SupportRequest, UserAccount, UserRole } from '../src/types';
import type { StoredUser } from './seed';
import type { DatabaseStore } from './store';

export interface AuthTokenPayload {
  sub: string;
  role: UserRole;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  user?: UserAccount;
}

export function toPublicUser(u: StoredUser): UserAccount {
  const { password: _pw, ...pub } = u;
  return pub;
}

export function signToken(user: UserAccount, secret: string, ttlSeconds = 86400): string {
  const payload: AuthTokenPayload = {
    sub: user.id,
    role: user.role,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyToken(token: string, secret: string): AuthTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as AuthTokenPayload;
    if (!payload.sub || !payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function createAuthMiddleware(store: DatabaseStore, secret: string) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    const payload = verifyToken(token, secret);
    if (!payload) {
      res.status(401).json({ error: 'Invalid or expired session token.' });
      return;
    }
    const user = store.state.users.find((u) => u.id === payload.sub);
    if (!user) {
      res.status(401).json({ error: 'User account not found.' });
      return;
    }
    req.user = toPublicUser(user);
    next();
  };
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: `Forbidden: requires role ${roles.join(' or ')}.` });
      return;
    }
    next();
  };
}

export function getEffectiveDepartmentId(req: SupportRequest): string {
  return req.assignedDepartmentId || req.triage.departmentId;
}

export function canAccessRequest(user: UserAccount, req: SupportRequest): boolean {
  if (user.role === 'admin') return true;
  if (user.role === 'staff') {
    return Boolean(user.departmentId && getEffectiveDepartmentId(req) === user.departmentId);
  }
  return req.studentId === user.id;
}

export function sanitizeRequestForUser(user: UserAccount, req: SupportRequest): SupportRequest {
  if (user.role !== 'student') return req;
  // Never leak internal staff notes or internal timeline items to students
  const { internalNotes: _hiddenNotes, ...rest } = req;
  return {
    ...rest,
    timeline: req.timeline.filter((t) => t.visibility !== 'internal'),
  };
}
