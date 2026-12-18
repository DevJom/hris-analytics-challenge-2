import { describe, expect, it } from 'vitest';
import { signToken, verifyToken } from '../src/lib/auth.js';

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
});
