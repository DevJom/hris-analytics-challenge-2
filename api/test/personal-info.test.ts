import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import type { Server } from 'node:http';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { signToken, type Role } from '../src/lib/auth.js';
import { decryptPersonalInfo, encryptPersonalInfo, type PlainPersonalInfo } from '../src/lib/encryption.js';
import {
  AccessLevel, isInLedTeam, personalInfoAccessLevel, resolveCurrentViewer, type PersonalInfoViewer,
} from '../src/lib/personal-info-access.js';

const mocks = vi.hoisted(() => ({
  findUser: vi.fn(), findTeams: vi.fn(), findEmployees: vi.fn(), findEmployee: vi.fn(),
  findPersonal: vi.fn(), findPersonalMany: vi.fn(), search: vi.fn(),
  createAudit: vi.fn(), createAuditMany: vi.fn(),
}));
vi.mock('../src/db.js', () => ({ prisma: {
  user: { findUnique: mocks.findUser }, team: { findMany: mocks.findTeams },
  employee: { findMany: mocks.findEmployees, findUnique: mocks.findEmployee },
  employeePersonalInfo: { findMany: mocks.findPersonalMany, findUnique: mocks.findPersonal },
  personalInfoAuditLog: { create: mocks.createAudit, createMany: mocks.createAuditMany },
  $queryRaw: mocks.search,
} }));

const key = randomBytes(32);
const oldKey = process.env.PERSONAL_INFO_ENCRYPTION_KEY;
const work = (id: number, teamId: number | null) => ({
  id, teamId, employeeNo: `TEST-${id}`, firstName: 'Test', lastName: `Person ${id}`,
  workEmail: `person${id}@example.test`, status: 'active',
  team: { name: `Team ${teamId}` }, position: { title: 'Agent' },
});
const people = [work(1, 10), work(2, 10), work(3, 20)];
const personal = (employeeId: number) => {
  const info: PlainPersonalInfo = {
    employeeId, birthDate: new Date('1998-04-09T00:00:00.000Z'), sex: 'F', civilStatus: 'single',
    mobileNumber: '0917 000 0042', personalEmail: 'private@example.test', homeAddress: 'Sample street',
    sssNumber: '00-0000000-1', philhealthNumber: '00-000000000-2', pagibigNumber: '0000-0000-0003',
    tin: '000-000-000-004', bankName: 'Example Bank', bankAccountNumber: '000000000005',
  };
  return { ...encryptPersonalInfo(info, key), isEncrypted: true };
};

function viewer(role: Role, employeeId = 1, ledTeams: number[] = [10]): PersonalInfoViewer {
  return { userId: 90, employeeId, role, ledTeamIds: new Set(ledTeams) };
}

describe('personal information access policy', () => {
  it('round trips all twelve protected fields with fresh ciphertext', () => {
    const first = personal(1);
    const second = personal(1);
    expect(first.birthDate).not.toBe(second.birthDate);
    expect(first.bankAccountNumber).not.toBe(second.bankAccountNumber);
    expect(decryptPersonalInfo(first, key)).toEqual({
      employeeId: 1, birthDate: new Date('1998-04-09T00:00:00.000Z'),
      sex: 'F', civilStatus: 'single', mobileNumber: '0917 000 0042',
      personalEmail: 'private@example.test', homeAddress: 'Sample street',
      sssNumber: '00-0000000-1', philhealthNumber: '00-000000000-2',
      pagibigNumber: '0000-0000-0003', tin: '000-000-000-004',
      bankName: 'Example Bank', bankAccountNumber: '000000000005',
    });
  });

  it('gives HR full access and Admin masked access, including Admin self-view', () => {
    expect(personalInfoAccessLevel(viewer('hr'), people[2])).toBe(AccessLevel.FULL);
    expect(personalInfoAccessLevel(viewer('admin'), people[2])).toBe(AccessLevel.MASKED);
    expect(personalInfoAccessLevel(viewer('admin'), people[0])).toBe(AccessLevel.MASKED);
  });

  it('uses led team membership and gives leads full self-view', () => {
    const lead = viewer('team_lead');
    expect(isInLedTeam(lead, people[1])).toBe(true);
    expect(personalInfoAccessLevel(lead, people[1])).toBe(AccessLevel.MASKED);
    expect(personalInfoAccessLevel(lead, people[2])).toBe(AccessLevel.DENIED);
    expect(personalInfoAccessLevel(lead, people[0])).toBe(AccessLevel.FULL);
    expect(personalInfoAccessLevel(viewer('team_lead', 1, []), people[1])).toBe(AccessLevel.DENIED);
    expect(personalInfoAccessLevel(viewer('team_lead', 1, []), work(2, null))).toBe(AccessLevel.DENIED);
  });

  it('allows an employee only their own full record', () => {
    expect(personalInfoAccessLevel(viewer('employee'), people[0])).toBe(AccessLevel.FULL);
    expect(personalInfoAccessLevel(viewer('employee'), people[1])).toBe(AccessLevel.DENIED);
  });

  it('rechecks current role, active status and team assignments', async () => {
    mocks.findUser.mockResolvedValue({ id: 90, employeeId: 1, role: 'team_lead', isActive: true });
    mocks.findTeams.mockResolvedValue([{ id: 10 }]);
    const resolved = await resolveCurrentViewer({ locals: { user: { userId: 90, employeeId: 999, role: 'admin' } } } as never);
    expect(resolved?.role).toBe('team_lead');
    expect(resolved?.employeeId).toBe(1);
    expect(resolved?.ledTeamIds.has(10)).toBe(true);
    expect(mocks.findTeams).toHaveBeenCalledWith({ where: { leadEmployeeId: 1 }, select: { id: true } });
    mocks.findUser.mockResolvedValue({ id: 90, employeeId: 1, role: 'unknown', isActive: true });
    expect(await resolveCurrentViewer({ locals: { user: { userId: 90 } } } as never)).toBeNull();
  });
});

describe('employee personal information routes', () => {
  let server: Server;
  let url: string;

  beforeAll(async () => {
    process.env.PERSONAL_INFO_ENCRYPTION_KEY = key.toString('base64');
    server = createApp().listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Test server has no port');
    url = `http://127.0.0.1:${address.port}/employees`;
  });
  afterAll(() => {
    server.close();
    if (oldKey === undefined) delete process.env.PERSONAL_INFO_ENCRYPTION_KEY;
    else process.env.PERSONAL_INFO_ENCRYPTION_KEY = oldKey;
  });
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.findUser.mockResolvedValue({ id: 90, employeeId: 1, role: 'employee', isActive: true });
    mocks.findTeams.mockResolvedValue([{ id: 10 }]);
    mocks.findEmployees.mockResolvedValue(people);
    mocks.findEmployee.mockImplementation(async ({ where }: { where: { id: number } }) => people.find(p => p.id === where.id) ?? null);
    mocks.findPersonalMany.mockImplementation(async ({ where }: { where: { employeeId: { in: number[] } } }) =>
      where.employeeId.in.map(personal));
    mocks.findPersonal.mockImplementation(async ({ where }: { where: { employeeId: number } }) => personal(where.employeeId));
    mocks.createAudit.mockResolvedValue({ id: 1n, accessedAt: new Date('2026-12-20T00:00:00Z') });
    mocks.createAuditMany.mockImplementation(async ({ data }: { data: unknown[] }) => ({ count: data.length }));
  });

  function request(path = '', sessionRole: Role = 'employee') {
    return fetch(url + path, { headers: { Authorization: 'Bearer ' + signToken({
      userId: 90, employeeId: 1, role: sessionRole,
    }) } });
  }

  it('rejects unauthenticated, missing, inactive and unknown accounts', async () => {
    expect((await fetch(url)).status).toBe(401);
    mocks.findUser.mockResolvedValue(null);
    expect((await request()).status).toBe(403);
    mocks.findUser.mockResolvedValue({ id: 90, employeeId: 1, role: 'employee', isActive: false });
    expect((await request('/1')).status).toBe(403);
    mocks.findUser.mockResolvedValue({ id: 90, employeeId: 1, role: 'unknown', isActive: true });
    expect((await request('/1')).status).toBe(403);
    expect(mocks.findPersonal).not.toHaveBeenCalled();
  });

  it('batches permitted list reads and keeps other teams without personal fields', async () => {
    mocks.findUser.mockResolvedValue({ id: 90, employeeId: 1, role: 'team_lead', isActive: true });
    const response = await request('', 'admin'); // The token role is intentionally stale.
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(body.data).toHaveLength(3);
    expect(body.data[0].personalInfo.bankAccountNumber).toBe('000000000005');
    expect(body.data[1].personalInfo.bankAccountNumber).toBe('********0005');
    expect(body.data[2]).not.toHaveProperty('personalInfo');
    expect(mocks.findPersonalMany).toHaveBeenCalledTimes(1);
    expect(mocks.findPersonalMany).toHaveBeenCalledWith({ where: { employeeId: { in: [1, 2] } } });
    expect(mocks.findTeams).toHaveBeenCalledTimes(1);
    expect(mocks.createAuditMany).toHaveBeenCalledWith({ data: [
      { viewerId: 90, employeeId: 1, viewerRole: 'team_lead', accessLevel: 'FULL', endpoint: 'GET /employees' },
      { viewerId: 90, employeeId: 2, viewerRole: 'team_lead', accessLevel: 'MASKED', endpoint: 'GET /employees' },
    ] });
  });

  it('returns a work-only directory without reading or auditing protected fields', async () => {
    mocks.findUser.mockResolvedValue({ id: 90, employeeId: 1, role: 'hr', isActive: true });
    const response = await request('?includePersonalInfo=false');
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data).toHaveLength(3);
    expect(body.data.every((row: { personalInfo?: object }) => !('personalInfo' in row))).toBe(true);
    expect(mocks.findPersonalMany).not.toHaveBeenCalled();
    expect(mocks.createAuditMany).not.toHaveBeenCalled();
  });

  it('returns full list fields for HR, own fields for employees, and masked fields for Admin', async () => {
    mocks.findUser.mockResolvedValue({ id: 90, employeeId: 1, role: 'hr', isActive: true });
    expect((await (await request()).json()).data.every((row: { personalInfo?: object }) => row.personalInfo)).toBe(true);
    mocks.findUser.mockResolvedValue({ id: 90, employeeId: 1, role: 'admin', isActive: true });
    const admin = await (await request()).json();
    expect(admin.data.every((row: { personalInfo?: object }) => row.personalInfo)).toBe(true);
    expect(admin.data[0].personalInfo.sssNumber).toBe('**-*******-1');
    expect(admin.data[0].personalInfo.birthDate).toBe('****-**-**');
    expect(admin.data[0].personalInfo).toEqual({
      employeeId: 1,
      birthDate: '****-**-**', sex: '*', civilStatus: '******',
      mobileNumber: '*******0042', personalEmail: 'p******@example.test',
      homeAddress: '********', sssNumber: '**-*******-1',
      philhealthNumber: '**-*********-2', pagibigNumber: '****-****-0003',
      tin: '***-***-***-004', bankName: '********', bankAccountNumber: '********0005',
    });
    expect(admin.data[0].personalInfo).not.toHaveProperty('isEncrypted');
    expect(JSON.stringify(admin)).not.toContain('v1:');
    expect(mocks.createAuditMany).toHaveBeenLastCalledWith({ data: [1, 2, 3].map(employeeId => ({
      viewerId: 90, employeeId, viewerRole: 'admin', accessLevel: 'MASKED', endpoint: 'GET /employees',
    })) });
    mocks.findUser.mockResolvedValue({ id: 90, employeeId: 1, role: 'employee', isActive: true });
    const body = await (await request()).json();
    expect(body.data[0]).toHaveProperty('personalInfo');
    expect(body.data[1]).not.toHaveProperty('personalInfo');
  });

  it('returns work detail without sensitive contacts for denied and masked roles', async () => {
    const denied = await (await request('/2')).json();
    expect(denied.employeeNo).toBe('TEST-2');
    expect(denied).not.toHaveProperty('personalInfo');
    expect(denied).not.toHaveProperty('emergencyContacts');
    mocks.findUser.mockResolvedValue({ id: 90, employeeId: 1, role: 'admin', isActive: true });
    const masked = await (await request('/2')).json();
    expect(masked.personalInfo.bankAccountNumber).toBe('********0005');
    expect(masked).not.toHaveProperty('emergencyContacts');
    expect(mocks.findPersonal).toHaveBeenCalledTimes(1);
    expect(mocks.createAudit).toHaveBeenCalledWith({ data: {
      viewerId: 90, employeeId: 2, viewerRole: 'admin', accessLevel: 'MASKED', endpoint: 'GET /employees/:id',
    } });
  });

  it('returns masked same-team lead detail and withholds cross-team personal detail', async () => {
    mocks.findUser.mockResolvedValue({ id: 90, employeeId: 1, role: 'team_lead', isActive: true });
    const sameTeam = await (await request('/2')).json();
    const otherTeam = await (await request('/3')).json();
    expect(sameTeam.employeeNo).toBe('TEST-2');
    expect(sameTeam.personalInfo.sssNumber).toBe('**-*******-1');
    expect(sameTeam.personalInfoAccessLevel).toBe('MASKED');
    expect(otherTeam.employeeNo).toBe('TEST-3');
    expect(otherTeam.personalInfoAccessLevel).toBe('DENIED');
    expect(otherTeam).not.toHaveProperty('personalInfo');
    expect(mocks.findPersonal).toHaveBeenCalledTimes(1);
    expect(mocks.createAudit).toHaveBeenCalledWith({ data: {
      viewerId: 90, employeeId: 2, viewerRole: 'team_lead', accessLevel: 'MASKED', endpoint: 'GET /employees/:id',
    } });
  });

  it('loads only work directory fields for a denied employee', async () => {
    const body = await (await request()).json();
    expect(body.data).toHaveLength(3);
    expect(body.data[0]).toHaveProperty('personalInfo');
    expect(body.data[1]).not.toHaveProperty('personalInfo');
    expect(mocks.findEmployees).toHaveBeenCalledWith(expect.objectContaining({
      select: expect.not.objectContaining({ personalInfo: true, emergencyContacts: true, monthlySalary: true }),
    }));
  });

  it('returns decrypted detail for HR, lead self-view and employee self-view', async () => {
    for (const role of ['hr', 'team_lead', 'employee'] as const) {
      mocks.findUser.mockResolvedValue({ id: 90, employeeId: 1, role, isActive: true });
      const body = await (await request('/1')).json();
      expect(body.personalInfo.sssNumber).toBe('00-0000000-1');
      expect(body.personalInfoAccessLevel).toBe('FULL');
      expect(body.personalInfo.birthDate).toBe('1998-04-09T00:00:00.000Z');
      expect(JSON.stringify(body)).not.toContain('v1:');
      expect(mocks.createAudit).toHaveBeenLastCalledWith({ data: {
        viewerId: 90, employeeId: 1, viewerRole: role, accessLevel: 'FULL', endpoint: 'GET /employees/:id',
      } });
    }
  });

  it('audits HR and employee list views only for records actually displayed', async () => {
    mocks.findUser.mockResolvedValue({ id: 90, employeeId: 1, role: 'hr', isActive: true });
    expect((await request()).status).toBe(200);
    expect(mocks.createAuditMany).toHaveBeenCalledWith({ data: [1, 2, 3].map(employeeId => ({
      viewerId: 90, employeeId, viewerRole: 'hr', accessLevel: 'FULL', endpoint: 'GET /employees',
    })) });
    mocks.findUser.mockResolvedValue({ id: 90, employeeId: 1, role: 'employee', isActive: true });
    expect((await request()).status).toBe(200);
    expect(mocks.createAuditMany).toHaveBeenLastCalledWith({ data: [{
      viewerId: 90, employeeId: 1, viewerRole: 'employee', accessLevel: 'FULL', endpoint: 'GET /employees',
    }] });
  });

  it('does not log denied, missing or failed decryption views', async () => {
    expect((await request('/2')).status).toBe(200);
    expect(mocks.createAudit).not.toHaveBeenCalled();
    mocks.findPersonal.mockResolvedValue(null);
    expect((await request('/1')).status).toBe(200);
    expect(mocks.createAudit).not.toHaveBeenCalled();
    mocks.findPersonal.mockResolvedValue({ ...personal(1), isEncrypted: true, sssNumber: 'invalid' });
    expect((await request('/1')).status).toBe(500);
    expect(mocks.createAudit).not.toHaveBeenCalled();
  });

  it('withholds protected detail and list responses when mandatory audit storage fails', async () => {
    mocks.createAudit.mockRejectedValue(new Error('database unavailable'));
    const detail = await request('/1');
    expect(detail.status).toBe(503);
    expect(await detail.json()).toEqual({ error: 'Personal information is temporarily unavailable.' });
    mocks.createAuditMany.mockRejectedValue(new Error('database unavailable'));
    const list = await request();
    expect(list.status).toBe(503);
    expect(await list.text()).not.toContain('private@example.test');
  });

  it('does not write personal fields or ciphertext into audit entries', async () => {
    expect((await request('/1')).status).toBe(200);
    const detailData = mocks.createAudit.mock.calls[0][0].data;
    expect(Object.keys(detailData).sort()).toEqual(['accessLevel', 'employeeId', 'endpoint', 'viewerId', 'viewerRole']);
    expect(JSON.stringify(detailData)).not.toMatch(/private@example|v1:|000000000005|token|password|key/i);
  });

  it('withholds malformed encrypted records and never serializes their storage metadata', async () => {
    mocks.findUser.mockResolvedValue({ id: 90, employeeId: 1, role: 'admin', isActive: true });
    mocks.findPersonal.mockResolvedValue({ ...personal(1), sssNumber: 'malformed', isEncrypted: true });
    const response = await request('/1');
    expect(response.status).toBe(500);
    const body = await response.text();
    expect(body).not.toContain('malformed');
    expect(body).not.toContain('v1:');
    expect(body).not.toContain('private@example.test');
  });

  it('withholds an unconverted database row without creating a view audit', async () => {
    mocks.findUser.mockResolvedValue({ id: 90, employeeId: 1, role: 'hr', isActive: true });
    mocks.findPersonal.mockResolvedValue({
      ...personal(1), birthDate: '1998-04-09', personalEmail: 'private@example.test', isEncrypted: false,
    });
    const response = await request('/1');
    expect(response.status).toBe(500);
    const body = await response.text();
    expect(body).not.toContain('private@example.test');
    expect(body).not.toContain('1998-04-09');
    expect(mocks.createAudit).not.toHaveBeenCalled();
  });

  it('preserves the work-only export and its current-account restrictions', async () => {
    mocks.findUser.mockResolvedValue({ id: 90, employeeId: 1, role: 'admin', isActive: true });
    mocks.findEmployees.mockResolvedValue([{ employeeNo: 'TEST-1', firstName: 'Test', lastName: 'Person',
      workEmail: 'test@example.test', status: 'active', team: { name: 'Team' }, position: { title: 'Agent' } }]);
    const response = await request('/export');
    expect(response.status).toBe(200);
    expect((await response.json()).data[0]).not.toHaveProperty('personalInfo');
    mocks.findUser.mockResolvedValue({ id: 90, employeeId: 1, role: 'employee', isActive: true });
    expect((await request('/export', 'admin')).status).toBe(403);
  });
});
