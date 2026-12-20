import { describe, expect, it } from 'vitest';
import jwt from 'jsonwebtoken';
import { assertAuthConfig, signToken, verifyToken } from '../src/lib/auth.js';
import { validateJwtSecret } from '../src/lib/auth.js';

describe('auth tokens', () => {
  it('round-trips the signed-in user', () => {
    const token = signToken({ userId: 7, employeeId: 7, role: 'hr' });
    expect(verifyToken(token)).toEqual({ userId: 7, employeeId: 7, role: 'hr' });
  });

  it('rejects a changed token', () => {
    const token = signToken({ userId: 7, employeeId: 7, role: 'employee' });
    const [header, , signature] = token.split('.');
    const forged = Buffer.from(JSON.stringify({ sub: '7', employeeId: 7, role: 'admin' })).toString('base64url');
    expect(() => verifyToken(`${header}.${forged}.${signature}`)).toThrow();
  });

  it('fails closed when the signing secret is missing', () => {
    const configured = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;
    try {
      expect(() => validateJwtSecret()).toThrow('JWT_SECRET is required.');
      expect(assertAuthConfig).toThrow('JWT_SECRET is required.');
      expect(() => signToken({ userId: 7, employeeId: 7, role: 'hr' })).toThrow('JWT_SECRET is required.');
      process.env.JWT_SECRET = 'too-short';
      expect(() => validateJwtSecret()).toThrow('JWT_SECRET must be at least 32 bytes.');
      expect(assertAuthConfig).toThrow('JWT_SECRET must be at least 32 bytes.');
    } finally {
      if (configured === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = configured;
    }
  });

  it('rejects a token signed with the former public fallback', () => {
    const token = jwt.sign({ employeeId: 7, role: 'hr' }, 'kalinaw-hris-secret', { subject: '7' });
    expect(() => verifyToken(token)).toThrow();
  });
});
