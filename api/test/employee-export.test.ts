import { once } from 'node:events';
import type { Server } from 'node:http';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { signToken, type Role } from '../src/lib/auth.js';

process.env.JWT_SECRET = 'test-only-jwt-secret';

const { findUser, findEmployees } = vi.hoisted(() => ({ findUser: vi.fn(), findEmployees: vi.fn() }));
vi.mock('../src/db.js', () => ({
  prisma: { user: { findUnique: findUser }, employee: { findMany: findEmployees } },
}));

describe('GET /employees/export', () => {
  let server: Server;
  let url: string;

  beforeAll(async () => {
    server = createApp().listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Test server has no port');
    url = 'http://127.0.0.1:' + address.port + '/employees/export';
  });
  afterAll(() => { server.close(); });
  beforeEach(() => { vi.resetAllMocks(); });

  function request(role: Role) {
    const token = signToken({ userId: 8, employeeId: 5, role });
    return fetch(url, { headers: { Authorization: 'Bearer ' + token } });
  }

  it.each(['admin', 'hr'] as const)('selects only work directory fields for %s', async (role) => {
    const person = {
      employeeNo: 'DEMO-001', firstName: 'Demo', lastName: 'Tester', workEmail: 'demo@example.test',
      status: 'active', team: { name: 'Care' }, position: { title: 'Agent' },
    };
    findUser.mockResolvedValue({ isActive: true, role });
    findEmployees.mockResolvedValue([person]);
    const response = await request(role);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(await response.json()).toEqual({ data: [person] });
    expect(findUser).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 8 } }));
    expect(findEmployees).toHaveBeenCalledWith({
      select: {
        employeeNo: true, firstName: true, lastName: true, workEmail: true, status: true,
        team: { select: { name: true } }, position: { select: { title: true } },
      },
      orderBy: { employeeNo: 'asc' },
    });
  });

  it('requires authentication before looking up the account', async () => {
    expect((await fetch(url)).status).toBe(401);
    expect(findUser).not.toHaveBeenCalled();
    expect(findEmployees).not.toHaveBeenCalled();
  });

  it.each([
    { session: 'employee', role: 'employee', isActive: true },
    { session: 'team_lead', role: 'team_lead', isActive: true },
    { session: 'admin', role: 'employee', isActive: true },
    { session: 'hr', role: 'hr', isActive: false },
  ] as const)('blocks $session with current role $role and isActive=$isActive', async ({ session, role, isActive }) => {
    findUser.mockResolvedValue({ role, isActive });
    expect((await request(session)).status).toBe(403);
    expect(findEmployees).not.toHaveBeenCalled();
  });
});
