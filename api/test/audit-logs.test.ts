import { once } from 'node:events';
import type { Server } from 'node:http';
import jwt from 'jsonwebtoken';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { signToken, type Role } from '../src/lib/auth.js';
import { manilaToday, parseAuditQuery } from '../src/routes/audit-logs.js';

const mocks = vi.hoisted(() => ({ user: vi.fn(), count: vi.fn(), rows: vi.fn(), teams: vi.fn() }));
vi.mock('../src/db.js', () => ({ prisma: {
  user: { findUnique: mocks.user }, team: { findMany: mocks.teams },
  personalInfoAuditLog: { count: mocks.count, findMany: mocks.rows },
} }));

const record = { id: 9007199254740993n, viewerId: 9, employeeId: 20, viewerRole: 'admin',
  accessLevel: 'MASKED', endpoint: 'GET /employees', accessedAt: new Date('2026-12-20T15:59:59Z') };
let server: Server;
let url: string;

function request(path = '', role: Role = 'admin') {
  return fetch(url + path, { headers: { Authorization: 'Bearer ' + signToken({ userId: 9, employeeId: 1, role }) } });
}

beforeAll(async () => {
  server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server has no port');
  url = `http://127.0.0.1:${address.port}/audit-logs`;
});
afterAll(() => server.close());
beforeEach(() => {
  vi.resetAllMocks();
  mocks.user.mockResolvedValue({ id: 9, employeeId: 1, role: 'admin', isActive: true });
  mocks.count.mockResolvedValue(1);
  mocks.rows.mockResolvedValue([record]);
  mocks.teams.mockResolvedValue([]);
});

describe('audit dashboard access', () => {
  it('rejects unauthenticated and invalid tokens', async () => {
    expect((await fetch(url)).status).toBe(401);
    expect((await fetch(url, { headers: { Authorization: 'Bearer invalid' } })).status).toBe(401);
    expect(mocks.rows).not.toHaveBeenCalled();
  });
  it('rejects expired authentication', async () => {
    const token = jwt.sign({ employeeId: 1, role: 'admin' }, process.env.JWT_SECRET!,
      { subject: '9', expiresIn: -1 });
    expect((await fetch(url, { headers: { Authorization: `Bearer ${token}` } })).status).toBe(401);
    expect(mocks.rows).not.toHaveBeenCalled();
  });
  it.each(['hr', 'team_lead', 'employee', 'unknown'])('denies current %s role', async role => {
    mocks.user.mockResolvedValue({ id: 9, employeeId: 1, role, isActive: true });
    expect((await request('', 'admin')).status).toBe(403);
    expect(mocks.count).not.toHaveBeenCalled();
  });
  it('denies inactive, missing and revoked admin accounts', async () => {
    for (const account of [null, { id: 9, employeeId: 1, role: 'admin', isActive: false },
      { id: 9, employeeId: 1, role: 'employee', isActive: true }]) {
      mocks.user.mockResolvedValue(account);
      expect((await request()).status).toBe(403);
    }
    expect(mocks.rows).not.toHaveBeenCalled();
  });
  it('does not expose an inactive account role to the application navigation', async () => {
    mocks.user.mockResolvedValue({ id: 9, employeeId: 1, role: 'admin', isActive: false });
    const token = signToken({ userId: 9, employeeId: 1, role: 'admin' });
    const response = await fetch(new URL('/auth/me', url), { headers: { Authorization: `Bearer ${token}` } });
    expect(response.status).toBe(401);
    expect(await response.json()).not.toHaveProperty('role');
  });
  it('uses the current database role despite a stale token role', async () => {
    expect((await request('', 'employee')).status).toBe(200);
    expect(mocks.user).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 9 } }));
  });
});

describe('audit dashboard query', () => {
  it('uses Manila dates across the UTC boundary', () => {
    expect(manilaToday(new Date('2026-12-20T15:59:59Z'))).toBe('2026-12-20');
    expect(manilaToday(new Date('2026-12-20T16:00:00Z'))).toBe('2026-12-21');
    expect(parseAuditQuery({ dateFrom: '2026-12-20', dateTo: '2026-12-20' })?.where.accessedAt)
      .toEqual({ gte: new Date('2026-12-19T16:00:00Z'), lt: new Date('2026-12-20T16:00:00Z') });
  });
  it('matches exact numeric viewer or employee IDs and combines filters', () => {
    expect(parseAuditQuery({ search: '20', viewerRole: 'hr', accessLevel: 'FULL',
      endpoint: 'GET /employees/:id' })?.where).toEqual({
      OR: [{ viewerId: 20 }, { employeeId: 20 }], viewerRole: 'hr',
      accessLevel: 'FULL', endpoint: 'GET /employees/:id',
    });
    expect(parseAuditQuery({ search: '' })?.where).toEqual({});
  });
  it.each([{ page: '0' }, { page: '-1' }, { limit: '101' }, { limit: '0' },
    { viewerRole: 'manager' }, { accessLevel: 'DENIED' }, { endpoint: '/private' },
    { dateFrom: '2026-02-30' }, { dateFrom: '2026-12-21', dateTo: '2026-12-20' },
    { search: '12abc' }, { search: '1'.repeat(33) }, { search: '9007199254740992' },
    { page: ['1', '2'] }, { sort: 'random' }, { unknown: 'yes' }])('rejects invalid parameters %j', params => {
    expect(parseAuditQuery(params)).toBeNull();
  });
  it('returns a selected safe envelope, stable order and counts beyond the page', async () => {
    mocks.count.mockResolvedValueOnce(45).mockResolvedValueOnce(3).mockResolvedValueOnce(10).mockResolvedValueOnce(35);
    const response = await request('?page=2&limit=20&viewerRole=admin');
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toContain('no-store');
    const body = await response.json();
    expect(body).toMatchObject({ total: 45, page: 2, limit: 20, pageCount: 3,
      summary: { totalDisclosures: 45, todayDisclosures: 3, fullAccess: 10, maskedAccess: 35 } });
    expect(body.data[0]).toEqual({ ...record, id: '9007199254740993', accessedAt: record.accessedAt.toISOString() });
    expect(mocks.rows).toHaveBeenCalledWith(expect.objectContaining({
      skip: 20, take: 20, orderBy: [{ accessedAt: 'desc' }, { id: 'desc' }],
      select: { id: true, viewerId: true, employeeId: true, viewerRole: true,
        accessLevel: true, endpoint: true, accessedAt: true },
    }));
    expect(JSON.stringify(body)).not.toMatch(/password|personalEmail|ciphertext|token|bankAccount/i);
  });
  it('clamps out-of-range pages and returns zeros for empty results', async () => {
    mocks.count.mockResolvedValue(0);
    mocks.rows.mockResolvedValue([]);
    const body = await (await request('?page=999')).json();
    expect(body).toMatchObject({ data: [], total: 0, page: 1, pageCount: 1,
      summary: { totalDisclosures: 0, todayDisclosures: 0, fullAccess: 0, maskedAccess: 0 } });
    expect(mocks.rows).toHaveBeenCalledWith(expect.objectContaining({ skip: 0, take: 20 }));
  });
  it('does not create employee disclosure audit rows while reading audit history', async () => {
    expect((await request()).status).toBe(200);
    expect(mocks.rows).toHaveBeenCalledTimes(1);
  });
  it('offers no mutation endpoints', async () => {
    const token = signToken({ userId: 9, employeeId: 1, role: 'admin' });
    for (const method of ['POST', 'PATCH', 'DELETE']) {
      expect((await fetch(url, { method, headers: { Authorization: `Bearer ${token}` } })).status).toBe(404);
    }
  });
});
