import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { expect, it } from 'vitest';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { decryptPersonalInfo } from '../src/lib/encryption.js';
import { migratePersonalInfo } from '../src/scripts/migrate-personal-info.js';

const url = process.env.PRIVACY_UPGRADE_TEST_DATABASE_URL;

it('upgrades a populated starter schema without losing values and survives restart with the same key', async () => {
  if (!url || !/privacy_upgrade_test/i.test(new URL(url).pathname) || url === process.env.DATABASE_URL) {
    throw new Error('Use a separate, empty privacy_upgrade_test database.');
  }
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  let database: PrismaClient | undefined;
  const oldKey = process.env.PERSONAL_INFO_ENCRYPTION_KEY;
  try {
    const tables = await client.query<{ name: string | null }>("SELECT to_regclass('public.employees')::text AS name");
    if (tables.rows[0]?.name !== null) throw new Error('Upgrade test requires an empty database.');
    const initial = readFileSync(new URL('../prisma/migrations/20260601000000_init/migration.sql', import.meta.url), 'utf8');
    await client.query(initial);
    await client.query("INSERT INTO departments(id,code,name) VALUES (1,'TEST','Test')");
    await client.query("INSERT INTO shifts(id,code,name,start_time,end_time,break_start,break_minutes,paid_hours) VALUES (1,'TEST','Test','09:00','18:00','12:00',60,8)");
    await client.query("INSERT INTO positions(id,title,level) VALUES (1,'Test','test')");
    await client.query("INSERT INTO teams(id,department_id,name,default_shift_id) VALUES (1,1,'Test',1)");
    await client.query("INSERT INTO employees(id,employee_no,first_name,last_name,work_email,team_id,position_id,employment_type,hire_date,status,monthly_salary) VALUES (1,'TEST-1','Test','Person','test@example.test',1,1,'full_time','2026-01-01','active',10000)");
    await client.query("INSERT INTO employee_personal_info(employee_id,birth_date,sex,civil_status,mobile_number,personal_email,home_address,sss_number,philhealth_number,pagibig_number,tin,bank_name,bank_account_number) VALUES (1,'1998-04-09','F','single','09170000042','private@example.test','Sample, Street','00-0000000-1','00-000000000-2','0000-0000-0003','000-000-000-004','Example Bank','000000000005')");
    const originalCount = Number((await client.query('SELECT count(*) AS total FROM employee_personal_info')).rows[0].total);
    for (const name of ['20261220000000_protect_personal_info', '20261220010000_personal_info_audit']) {
      const sql = readFileSync(new URL(`../prisma/migrations/${name}/migration.sql`, import.meta.url), 'utf8');
      await client.query(sql);
    }
    process.env.PERSONAL_INFO_ENCRYPTION_KEY = randomBytes(32).toString('base64');
    database = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
    expect(await migratePersonalInfo(database)).toEqual({ migrated: 1, verified: 0 });
    const encrypted = await database.employeePersonalInfo.findUniqueOrThrow({ where: { employeeId: 1 }, include: { employee: true } });
    expect(encrypted.employee.id).toBe(1);
    expect(encrypted.isEncrypted).toBe(true);
    expect(await database.employeePersonalInfo.count()).toBe(originalCount);
    const restored = decryptPersonalInfo(encrypted);
    expect(restored.birthDate.toISOString()).toBe('1998-04-09T00:00:00.000Z');
    expect(restored.homeAddress).toBe('Sample, Street');
    expect(restored.bankAccountNumber).toBe('000000000005');
    await database.$disconnect();
    database = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
    expect(await migratePersonalInfo(database)).toEqual({ migrated: 0, verified: 1 });
    const repeated = await database.employeePersonalInfo.findUniqueOrThrow({ where: { employeeId: 1 } });
    expect(repeated).toEqual(expect.objectContaining({ birthDate: encrypted.birthDate, bankAccountNumber: encrypted.bankAccountNumber }));
    process.env.PERSONAL_INFO_ENCRYPTION_KEY = randomBytes(32).toString('base64');
    await expect(migratePersonalInfo(database)).rejects.toThrow();
    expect((await database.employeePersonalInfo.findUniqueOrThrow({ where: { employeeId: 1 } })).birthDate).toBe(encrypted.birthDate);
  } finally {
    if (database) await database.$disconnect();
    await client.end();
    if (oldKey === undefined) delete process.env.PERSONAL_INFO_ENCRYPTION_KEY;
    else process.env.PERSONAL_INFO_ENCRYPTION_KEY = oldKey;
  }
});
