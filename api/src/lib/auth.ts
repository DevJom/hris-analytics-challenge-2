import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';

export type Role = 'employee' | 'team_lead' | 'hr' | 'admin';

export interface SessionUser {
  userId: number;
  employeeId: number;
  role: Role;
}

const TOKEN_TTL = '8h';

/** Authentication must not fall back to a token-signing key known from source code. */
export function validateJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is required.');
  if (Buffer.byteLength(secret, 'utf8') < 32) throw new Error('JWT_SECRET must be at least 32 bytes.');
  return secret;
}

export function assertAuthConfig(): void {
  validateJwtSecret();
}

export function signToken(user: SessionUser): string {
  return jwt.sign({ employeeId: user.employeeId, role: user.role }, validateJwtSecret(), {
    subject: String(user.userId),
    expiresIn: TOKEN_TTL,
  });
}

export function verifyToken(token: string): SessionUser {
  const payload = jwt.verify(token, validateJwtSecret()) as jwt.JwtPayload;
  return { userId: Number(payload.sub), employeeId: payload.employeeId, role: payload.role };
}

/** Rejects the request unless it has a valid `Authorization: Bearer <token>` header. */
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    res.status(401).json({ error: 'Sign in first.' });
    return;
  }
  try {
    res.locals.user = verifyToken(token);
    next();
  } catch {
    res.status(401).json({ error: 'Your session has expired. Sign in again.' });
  }
}

export function currentUser(res: Response): SessionUser {
  return res.locals.user as SessionUser;
}
