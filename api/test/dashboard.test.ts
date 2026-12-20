import { once } from 'node:events';
import type { Server } from 'node:http';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { signToken } from '../src/lib/auth.js';

process.env.JWT_SECRET = 'test-only-jwt-secret';

const { account, roster, query } = vi.hoisted(() => ({
  account: vi.fn(), roster: vi.fn(), query: vi.fn(),
}));
vi.mock('../src/db.js', () => ({
  prisma: { user: { findUnique: account }, employee: { findMany: roster },
    $transaction: (run: (tx: object) => unknown) => run({ $executeRaw: vi.fn(), $queryRaw: query }) },
}));

describe('GET /dashboard', () => {
  let server: Server;
  let url: string;
  const token = signToken({ userId: 1, employeeId: 7, role: 'admin' });
  const dates = 'from=2026-06-01&to=2026-06-02';
  const team = { id: 2, name: 'A', department: { id: 3, name: 'B' } };
  const person = { id: 7, firstName: 'Test', lastName: 'One', team };
  const row = { id: 7, day: '2026-06-01', sent: 5, replies: 3, seconds: 60,
    worked: 1, clock: 32400, idle: 3600, restricted: 3, app: 90 };
  const get = (params = dates) => fetch(url + params, { headers: { Authorization: 'Bearer ' + token } });

  beforeAll(async () => {
    server = createApp().listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw Error('Missing port');
    url = 'http://127.0.0.1:' + address.port + '/dashboard?';
  });
  afterAll(() => { server.close(); });
  beforeEach(() => {
    vi.resetAllMocks();
    account.mockResolvedValue({ role: 'hr', isActive: true, employeeId: 7 });
    roster.mockResolvedValue([person]);
    query.mockResolvedValue([row]);
  });

  it('pools replies and worked days and divides counts by distinct members per bucket', async () => {
    roster.mockResolvedValue([person, { ...person, id: 8 }]);
    query.mockResolvedValue([row, { ...row, id: 8, replies: 1, seconds: 100, restricted: 0, app: 0 },
      { ...row, day: '2026-06-02', replies: 0, seconds: 0, clock: 18000 }]);
    const response = await get();
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toContain('no-store');
    const { data: [result] } = await response.json();
    expect(result.summary).toEqual({ members: 2, messagesSent: 15, avgReplySeconds: 40,
      activeHours: 20, idleHours: 3, workedDays: 3, activeHoursPerWorkedDay: 20 / 3,
      restrictedMessages: 3, restrictedAppMinutes: 1.5 });
    expect(result.trend[0]).toMatchObject({ date: '2026-06-01', restrictedMessages: 1.5 });
    expect(result.trend[1]).toMatchObject({ members: 1, avgReplySeconds: null });
    expect(result.people[0].summary).toMatchObject({ avgReplySeconds: 20, activeHoursPerWorkedDay: 6 });
  });

  it('supports one day, intersecting filters and monthly grouping', async () => {
    const response = await get('from=2026-06-01&to=2026-06-01&bucket=month&departmentId=3&teamId=2&employeeId=7');
    expect((await response.json()).data[0].trend[0].date).toBe('2026-06');
    expect(roster.mock.calls[0][0].where.AND).toContainEqual({ id: 7, teamId: 2, team: { departmentId: 3 } });
  });

  it('returns null averages and zero time without work or replies', async () => {
    query.mockResolvedValue([{ ...row, worked: 0, replies: 0, clock: 0, idle: 0 }]);
    expect((await (await get()).json()).data[0].summary).toMatchObject({
      activeHoursPerWorkedDay: null, avgReplySeconds: null, activeHours: 0,
    });
  });
  it('returns empty data outside employment', async () => {
    query.mockResolvedValue([]);
    expect((await (await get()).json()).data).toEqual([]);
  });
  it('requires authentication', async () => {
    expect((await fetch(url + dates)).status).toBe(401);
    expect(account).not.toHaveBeenCalled();
  });
  it.each(['', 'from=2026-02-29&to=2026-03-01', 'from=2026-06-02&to=2026-06-01',
    'from=2025-01-01&to=2026-01-02', ...['bucket=week','departmentId=0','employeeId=1.2',
      'teamId=2147483648','teamId=1&teamId=2','extra=1'].map(x => dates + '&' + x)])('rejects %s', async params => {
    expect((await get(params)).status).toBe(400);
    expect(roster).not.toHaveBeenCalled();
  });
  it.each([{ role: 'admin', isActive: false }, { role: 'unknown', isActive: true }])('denies %o', async user => {
    account.mockResolvedValue(user);
    expect((await get()).status).toBe(403);
    expect(roster).not.toHaveBeenCalled();
  });
  it.each([
    ['employee', 'employeeId=8', { id: 7 }],
    ['team_lead', 'teamId=99', { team: { leadEmployeeId: 7 } }],
    ['employee', 'departmentId=99', { id: 7 }],
  ] as const)('restricts stale admin tokens to current %s scope for %s', async (role, filter, scope) => {
    account.mockResolvedValue({ role, isActive: true, employeeId: 7 });
    roster.mockResolvedValue([]);
    expect((await get(dates + '&' + filter)).status).toBe(404);
    expect(roster.mock.calls[0][0].where.AND).toContainEqual(scope);
    expect(query).not.toHaveBeenCalled();
  });
  it('keeps database errors private', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      query.mockRejectedValue(Error('fixture failure'));
      const response = await get();
      expect(response.status).toBe(500);
      expect(await response.json()).toEqual({ error: 'Something went wrong.' });
    } finally { log.mockRestore(); }
  });
});
