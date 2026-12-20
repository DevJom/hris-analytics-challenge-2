import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { decryptPersonalInfo } from '../src/lib/encryption.js';
import { logMultiplePersonalInfoAccess, logPersonalInfoAccess } from '../src/lib/personal-info-audit.js';
import { importPersonalInfo } from '../src/scripts/import-personal-info.js';
import { migratePersonalInfo } from '../src/scripts/migrate-personal-info.js';

const testUrl = process.env.PRIVACY_TEST_DATABASE_URL;
const baseUrl = process.env.DATABASE_URL;
const id = 920005;
const sample = {
  employeeId: id, birthDate: '1998-04-09', sex: 'F', civilStatus: 'single',
  mobileNumber: '0917 000 0042', personalEmail: 'test@example.test',
  homeAddress: 'Sample, Street', sssNumber: '00-0000000-1',
  philhealthNumber: '00-000000000-2', pagibigNumber: '0000-0000-0003',
  tin: '000-000-000-004', bankName: 'Example Bank', bankAccountNumber: '000000000005',
};

let database: PrismaClient;
let tempDirectory: string;
let originalKey: string | undefined;
let testKey: string;
let fixtureCreated = false;

beforeAll(async () => {
  if (!testUrl || !/privacy_test/i.test(new URL(testUrl).pathname) || testUrl === baseUrl) {
    throw new Error('PRIVACY_TEST_DATABASE_URL must name a separate disposable privacy_test database.');
  }
  originalKey = process.env.PERSONAL_INFO_ENCRYPTION_KEY;
  testKey = randomBytes(32).toString('base64');
  process.env.PERSONAL_INFO_ENCRYPTION_KEY = testKey;
  database = new PrismaClient({ adapter: new PrismaPg({ connectionString: testUrl }) });
  await database.$connect();
  if (await database.employeePersonalInfo.count()) throw new Error('Disposable privacy test database must start empty.');
  await database.department.create({ data: { id, code: `PRIV${id}`, name: 'Privacy test' } });
  await database.shift.create({ data: {
    id, code: `PRIV${id}`, name: 'Privacy test',
    startTime: new Date('1970-01-01T09:00:00Z'), endTime: new Date('1970-01-01T18:00:00Z'),
    breakStart: new Date('1970-01-01T12:00:00Z'), breakMinutes: 60, paidHours: 8,
  } });
  await database.position.create({ data: { id, title: 'Privacy test', level: 'test' } });
  await database.team.create({ data: { id, departmentId: id, defaultShiftId: id, name: 'Privacy test' } });
  await database.employee.create({ data: {
    id, employeeNo: `PRIV${id}`, firstName: 'Sample', lastName: 'Person',
    workEmail: `privacy-${id}@example.test`, teamId: id, positionId: id,
    employmentType: 'full_time', hireDate: new Date('2026-01-01T00:00:00Z'),
    status: 'active', monthlySalary: 10000,
  } });
  fixtureCreated = true;
  tempDirectory = mkdtempSync(join(tmpdir(), 'hris-privacy-test-'));
});

afterAll(async () => {
  if (database) {
    if (fixtureCreated) {
      await database.employeePersonalInfo.deleteMany({ where: { employeeId: id } });
      await database.employee.delete({ where: { id } });
      await database.team.delete({ where: { id } });
      await database.position.delete({ where: { id } });
      await database.shift.delete({ where: { id } });
      await database.department.delete({ where: { id } });
    }
    await database.$disconnect();
  }
  if (tempDirectory) rmSync(tempDirectory, { recursive: true, force: true });
  if (originalKey === undefined) delete process.env.PERSONAL_INFO_ENCRYPTION_KEY;
  else process.env.PERSONAL_INFO_ENCRYPTION_KEY = originalKey;
});

it('upgrades a populated row, preserves all values and relationships, and repeats safely', async () => {
  await database.employeePersonalInfo.create({ data: { ...sample, isEncrypted: false } });
  const before = await database.employeePersonalInfo.count({ where: { employeeId: id } });
  expect(await migratePersonalInfo(database)).toEqual({ migrated: 1, verified: 0 });
  const row = await database.employeePersonalInfo.findUniqueOrThrow({ where: { employeeId: id }, include: { employee: true } });
  expect(row.isEncrypted).toBe(true);
  expect(row.employee.id).toBe(id);
  expect(await database.employeePersonalInfo.count({ where: { employeeId: id } })).toBe(before);
  for (const field of Object.keys(sample).filter(field => field !== 'employeeId')) {
    expect(row[field as keyof typeof row]).toMatch(/^v1:/);
  }
  const restored = decryptPersonalInfo(row);
  expect(restored.birthDate.toISOString().slice(0, 10)).toBe(sample.birthDate);
  for (const field of Object.keys(sample).filter(field => field !== 'employeeId' && field !== 'birthDate')) {
    expect(restored[field as keyof typeof restored]).toBe(sample[field as keyof typeof sample]);
  }
  expect(await migratePersonalInfo(database)).toEqual({ migrated: 0, verified: 1 });

  const encryptedBefore = await database.employeePersonalInfo.findUniqueOrThrow({ where: { employeeId: id } });
  process.env.PERSONAL_INFO_ENCRYPTION_KEY = randomBytes(32).toString('base64');
  await expect(migratePersonalInfo(database)).rejects.toThrow();
  expect(await database.employeePersonalInfo.findUniqueOrThrow({ where: { employeeId: id } })).toEqual(encryptedBefore);
  process.env.PERSONAL_INFO_ENCRYPTION_KEY = testKey;
});

it('recovers after a failed conversion without changing the original row', async () => {
  await database.employeePersonalInfo.delete({ where: { employeeId: id } });
  const secondId = id + 1;
  await database.employee.create({ data: {
    id: secondId, employeeNo: `PRIV${secondId}`, firstName: 'Second', lastName: 'Person',
    workEmail: `privacy-${secondId}@example.test`, teamId: id, positionId: id,
    employmentType: 'full_time', hireDate: new Date('2026-01-01T00:00:00Z'),
    status: 'active', monthlySalary: 10000,
  } });
  try {
    await database.employeePersonalInfo.create({ data: { ...sample, isEncrypted: false } });
    await database.employeePersonalInfo.create({ data: {
      ...sample, employeeId: secondId, birthDate: 'invalid', isEncrypted: false,
    } });
    await expect(migratePersonalInfo(database)).rejects.toThrow();
    expect((await database.employeePersonalInfo.findUniqueOrThrow({ where: { employeeId: id } })).birthDate)
      .toBe(sample.birthDate);
    expect((await database.employeePersonalInfo.findUniqueOrThrow({ where: { employeeId: secondId } })).birthDate)
      .toBe('invalid');
    await database.employeePersonalInfo.update({ where: { employeeId: secondId }, data: { birthDate: sample.birthDate } });
    expect((await migratePersonalInfo(database)).migrated).toBe(2);
  } finally {
    await database.employeePersonalInfo.deleteMany({ where: { employeeId: secondId } });
    await database.employee.delete({ where: { id: secondId } });
  }
});

it('imports a fresh CSV record already encrypted', async () => {
  await database.employeePersonalInfo.delete({ where: { employeeId: id } });
  const header = Object.keys(sample).map(name => name.replace(/[A-Z]/g, letter => '_' + letter.toLowerCase()));
  const cells = Object.values(sample).map(value => String(value).includes(',') ? `"${String(value)}"` : String(value));
  const path = join(tempDirectory, 'personal.csv.gz');
  writeFileSync(path, gzipSync([header.join(','), cells.join(',')].join('\n') + '\n'));
  expect(await importPersonalInfo(path, database)).toBe(1);
  const row = await database.employeePersonalInfo.findUniqueOrThrow({ where: { employeeId: id } });
  expect(row.isEncrypted).toBe(true);
  expect(decryptPersonalInfo(row).bankAccountNumber).toBe(sample.bankAccountNumber);
});

it('persists full and masked audit events with database timestamps and no protected values', async () => {
  const viewer = { userId: 810005, employeeId: id, role: 'hr' as const, ledTeamIds: new Set<number>() };
  const before = new Date();
  await logPersonalInfoAccess(viewer, { employeeId: id, accessLevel: 'FULL' }, 'GET /employees/:id', database);
  await logMultiplePersonalInfoAccess(viewer, [
    { employeeId: id, accessLevel: 'MASKED' },
    { employeeId: id + 1, accessLevel: 'FULL' },
  ], 'GET /employees', database);
  const rows = await database.personalInfoAuditLog.findMany({ where: { viewerId: viewer.userId }, orderBy: { id: 'asc' } });
  expect(rows).toHaveLength(3);
  expect(rows.map(row => [row.employeeId, row.accessLevel, row.endpoint])).toEqual([
    [id, 'FULL', 'GET /employees/:id'], [id, 'MASKED', 'GET /employees'],
    [id + 1, 'FULL', 'GET /employees'],
  ]);
  for (const row of rows) {
    expect(row.viewerRole).toBe('hr');
    expect(row.accessedAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
    expect(row.accessedAt.getTime()).toBeLessThanOrEqual(Date.now());
    expect(Object.keys(row).sort()).toEqual([
      'accessLevel', 'accessedAt', 'employeeId', 'endpoint', 'id', 'viewerId', 'viewerRole',
    ]);
  }
  // Audit history is intentionally independent of employee foreign-key cascades.
  await database.personalInfoAuditLog.deleteMany({ where: { viewerId: viewer.userId } });
});
