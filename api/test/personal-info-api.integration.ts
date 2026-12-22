import 'dotenv/config';
import { once } from 'node:events';
import type { Server } from 'node:http';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db.js';
import { signToken, type Role } from '../src/lib/auth.js';
import { validateEncryptionKey } from '../src/lib/encryption.js';
import { manilaToday } from '../src/routes/audit-logs.js';

let server: Server;
let base: string;

function session(user: { id: number; employeeId: number; role: string }) {
  return { Authorization: 'Bearer ' + signToken({
    userId: user.id, employeeId: user.employeeId, role: user.role as Role,
  }) };
}

beforeAll(async () => {
  const target = process.env.PRIVACY_SEEDED_TEST_DATABASE_URL;
  if (!target || !/\/privacy_seeded_test(?:\?|$)/i.test(target) || target !== process.env.DATABASE_URL) {
    throw new Error('Use the explicit disposable privacy_seeded_test database.');
  }
  validateEncryptionKey();
  await prisma.$connect();
  if (await prisma.employeePersonalInfo.count() !== 100) throw new Error('Encrypted synthetic seed is required.');
  server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server has no port.');
  base = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => { server?.close(); await prisma.$disconnect(); });

it('returns full and masked records with persisted audit entries for HR and Admin', async () => {
  for (const role of ['hr', 'admin'] as const) {
    const user = await prisma.user.findFirstOrThrow({ where: { role, isActive: true } });
    const subject = await prisma.employee.findFirstOrThrow({ where: { id: { not: user.employeeId } } });
    const before = await prisma.personalInfoAuditLog.count({ where: { viewerId: user.id, employeeId: subject.id } });
    const response = await fetch(`${base}/employees/${subject.id}`, { headers: session(user) });
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toContain('no-store');
    const body = await response.json();
    expect(body.personalInfo.employeeId).toBe(subject.id);
    expect(body.personalInfo).not.toHaveProperty('isEncrypted');
    expect(body).not.toHaveProperty('monthlySalary');
    expect(JSON.stringify(body)).not.toContain('v1:');
    if (role === 'hr') expect(body.personalInfo.birthDate).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    else expect(body.personalInfo.birthDate).toBe('****-**-**');
    expect(body.personalInfoAccessLevel).toBe(role === 'hr' ? 'FULL' : 'MASKED');
    const audits = await prisma.personalInfoAuditLog.findMany({
      where: { viewerId: user.id, employeeId: subject.id }, orderBy: { id: 'desc' }, take: 1,
    });
    expect(await prisma.personalInfoAuditLog.count({ where: { viewerId: user.id, employeeId: subject.id } })).toBe(before + 1);
    expect(audits[0]).toMatchObject({ viewerRole: role, accessLevel: role === 'hr' ? 'FULL' : 'MASKED',
      endpoint: 'GET /employees/:id' });
  }
});

it('enforces lead team and employee self access using current database relationships', async () => {
  const team = await prisma.team.findFirstOrThrow({ where: { leadEmployeeId: { not: null } } });
  const lead = await prisma.user.findFirstOrThrow({ where: { employeeId: team.leadEmployeeId!, role: 'team_lead' } });
  const member = await prisma.employee.findFirstOrThrow({ where: { teamId: team.id, id: { not: lead.employeeId } } });
  const outsider = await prisma.employee.findFirstOrThrow({ where: { teamId: { not: team.id } } });
  const leadAuditBefore = await prisma.personalInfoAuditLog.count({ where: { viewerId: lead.id } });
  const memberView = await (await fetch(`${base}/employees/${member.id}`, { headers: session(lead) })).json();
  expect(memberView.personalInfo.birthDate).toBe('****-**-**');
  expect(memberView.personalInfoAccessLevel).toBe('MASKED');
  const outsideView = await (await fetch(`${base}/employees/${outsider.id}`, { headers: session(lead) })).json();
  expect(outsideView).not.toHaveProperty('personalInfo');
  expect(outsideView.personalInfoAccessLevel).toBe('DENIED');
  const selfView = await (await fetch(`${base}/employees/${lead.employeeId}`, { headers: session(lead) })).json();
  expect(selfView.personalInfo.birthDate).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  expect(selfView.personalInfoAccessLevel).toBe('FULL');
  const leadAudits = await prisma.personalInfoAuditLog.findMany({
    where: { viewerId: lead.id }, orderBy: { id: 'desc' }, take: 2,
  });
  expect(await prisma.personalInfoAuditLog.count({ where: { viewerId: lead.id } })).toBe(leadAuditBefore + 2);
  expect(leadAudits.map(({ employeeId, viewerRole, accessLevel }) => ({ employeeId, viewerRole, accessLevel })))
    .toEqual([
      { employeeId: lead.employeeId, viewerRole: 'team_lead', accessLevel: 'FULL' },
      { employeeId: member.id, viewerRole: 'team_lead', accessLevel: 'MASKED' },
    ]);

  const employee = await prisma.user.findFirstOrThrow({ where: { role: 'employee', isActive: true } });
  const employeeAuditBefore = await prisma.personalInfoAuditLog.count({ where: { viewerId: employee.id } });
  const employeeSelf = await (await fetch(`${base}/employees/${employee.employeeId}`, { headers: session(employee) })).json();
  expect(employeeSelf.personalInfo.employeeId).toBe(employee.employeeId);
  const employeeOther = await (await fetch(`${base}/employees/${outsider.id === employee.employeeId ? member.id : outsider.id}`,
    { headers: session(employee) })).json();
  expect(employeeOther).not.toHaveProperty('personalInfo');
  expect(await prisma.personalInfoAuditLog.count({ where: { viewerId: employee.id } }))
    .toBe(employeeAuditBefore + 1);
  const employeeAudit = await prisma.personalInfoAuditLog.findFirstOrThrow({
    where: { viewerId: employee.id }, orderBy: { id: 'desc' },
  });
  expect(employeeAudit).toMatchObject({
    employeeId: employee.employeeId, viewerRole: 'employee', accessLevel: 'FULL',
  });
});

it('audits every displayed personal record in a list and keeps export work only', async () => {
  const admin = await prisma.user.findFirstOrThrow({ where: { role: 'admin', isActive: true } });
  const before = await prisma.personalInfoAuditLog.count({ where: { viewerId: admin.id } });
  const response = await fetch(`${base}/employees`, { headers: session(admin) });
  expect(response.status).toBe(200);
  const body = await response.json();
  const disclosed = body.data.filter((row: { personalInfo?: object }) => Boolean(row.personalInfo));
  expect(disclosed).toHaveLength(100);
  expect(disclosed.every((row: { personalInfo: { birthDate: string } }) => row.personalInfo.birthDate === '****-**-**')).toBe(true);
  expect(await prisma.personalInfoAuditLog.count({ where: { viewerId: admin.id } })).toBe(before + disclosed.length);
  const exported = await (await fetch(`${base}/employees/export`, { headers: session(admin) })).json();
  expect(exported.data[0]).not.toHaveProperty('personalInfo');
  expect(await prisma.personalInfoAuditLog.count({ where: { viewerId: admin.id } })).toBe(before + disclosed.length);
});

it('loads the work directory without a hidden personal disclosure, then audits one opened profile', async () => {
  const admin = await prisma.user.findFirstOrThrow({ where: { role: 'admin', isActive: true } });
  const before = await prisma.personalInfoAuditLog.count({ where: { viewerId: admin.id } });
  const list = await fetch(`${base}/employees?includePersonalInfo=false`, { headers: session(admin) });
  expect(list.status).toBe(200);
  const directory = await list.json();
  expect(directory.data).toHaveLength(100);
  expect(directory.data.every((row: { personalInfo?: object }) => !('personalInfo' in row))).toBe(true);
  expect(await prisma.personalInfoAuditLog.count({ where: { viewerId: admin.id } })).toBe(before);
  const detail = await fetch(`${base}/employees/${directory.data[0].id}`, { headers: session(admin) });
  expect(detail.status).toBe(200);
  const profile = await detail.json();
  expect(profile.personalInfoAccessLevel).toBe('MASKED');
  expect(profile.personalInfo.birthDate).toBe('****-**-**');
  expect(await prisma.personalInfoAuditLog.count({ where: { viewerId: admin.id } })).toBe(before + 1);
});

it('preserves employee search and audits only the matching personal record', async () => {
  const hr = await prisma.user.findFirstOrThrow({ where: { role: 'hr', isActive: true } });
  const employee = await prisma.employee.findFirstOrThrow({ select: { id: true, employeeNo: true } });
  const before = await prisma.personalInfoAuditLog.count({ where: { viewerId: hr.id } });
  const response = await fetch(`${base}/employees?search=${encodeURIComponent(employee.employeeNo)}`,
    { headers: session(hr) });
  expect(response.status).toBe(200);
  const body = await response.json();
  expect(body.total).toBe(1);
  expect(body.data[0].id).toBe(employee.id);
  expect(body.data[0].personalInfo.employeeId).toBe(employee.id);
  expect(await prisma.personalInfoAuditLog.count({ where: { viewerId: hr.id } })).toBe(before + 1);
});

it('serves real audit history only to current administrators without recursive logging', async () => {
  const admin = await prisma.user.findFirstOrThrow({ where: { role: 'admin', isActive: true } });
  const hr = await prisma.user.findFirstOrThrow({ where: { role: 'hr', isActive: true } });
  const before = await prisma.personalInfoAuditLog.count();
  const response = await fetch(`${base}/audit-logs?limit=10&viewerRole=admin`, { headers: session(admin) });
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toContain('no-store');
  const body = await response.json();
  expect(body.limit).toBe(10);
  expect(body.total).toBe(await prisma.personalInfoAuditLog.count({ where: { viewerRole: 'admin' } }));
  const today = manilaToday(new Date());
  const start = new Date(`${today}T00:00:00+08:00`);
  const end = new Date(start.getTime() + 86400000);
  expect(body.summary).toEqual({
    totalDisclosures: body.total,
    todayDisclosures: await prisma.personalInfoAuditLog.count({ where: {
      viewerRole: 'admin', accessedAt: { gte: start, lt: end },
    } }),
    fullAccess: await prisma.personalInfoAuditLog.count({ where: { viewerRole: 'admin', accessLevel: 'FULL' } }),
    maskedAccess: await prisma.personalInfoAuditLog.count({ where: { viewerRole: 'admin', accessLevel: 'MASKED' } }),
  });
  expect(body.data.every((row: { viewerRole: string }) => row.viewerRole === 'admin')).toBe(true);
  expect(body.data[0].id).toMatch(/^\d+$/);
  expect(JSON.stringify(body)).not.toMatch(/personalEmail|bankAccountNumber|v1:/);
  expect(await prisma.personalInfoAuditLog.count()).toBe(before);
  expect((await fetch(`${base}/audit-logs`, { headers: session(hr) })).status).toBe(403);
  expect((await fetch(`${base}/audit-logs`)).status).toBe(401);
});
