import { describe, expect, it } from 'vitest';
import { assertAuthConfig, signToken, verifyToken } from '../src/lib/auth.js';

process.env.JWT_SECRET = 'test-only-jwt-secret';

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

  it('requires a configured JWT secret', () => {
    const previous = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;

    try {
      expect(assertAuthConfig).toThrow('JWT_SECRET is required.');
    } finally {
      if (previous === undefined) {
        delete process.env.JWT_SECRET;
      } else {
        process.env.JWT_SECRET = previous;
      }
    }
  });
});
