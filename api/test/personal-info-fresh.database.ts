import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { expect, it } from 'vitest';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { decryptPersonalInfo } from '../src/lib/encryption.js';
import { importPersonalInfo } from '../src/scripts/import-personal-info.js';

const url = process.env.PRIVACY_FRESH_TEST_DATABASE_URL;

it('applies all Prisma migrations to an empty database and imports encrypted personal records', async () => {
  if (!url || !/privacy_fresh_test/i.test(new URL(url).pathname) || url === process.env.DATABASE_URL) {
    throw new Error('Use a separate, empty privacy_fresh_test database.');
  }
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  let database: PrismaClient | undefined;
  let directory: string | undefined;
  const oldKey = process.env.PERSONAL_INFO_ENCRYPTION_KEY;
  try {
    const result = await client.query<{ name: string | null }>("SELECT to_regclass('public.employees')::text AS name");
    if (result.rows[0]?.name !== null) throw new Error('Fresh test requires an empty database.');
    const apiRoot = fileURLToPath(new URL('../', import.meta.url));
    const prismaCli = fileURLToPath(new URL('../node_modules/prisma/build/index.js', import.meta.url));
    const migration = spawnSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
      cwd: apiRoot, env: { ...process.env, DATABASE_URL: url }, encoding: 'utf8',
    });
    if (migration.status !== 0) throw new Error('Fresh Prisma migration failed.');
    const applied = await client.query('SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL');
    expect(applied.rows.map(row => row.migration_name)).toEqual(expect.arrayContaining([
      '20260601000000_init', '20261220000000_protect_personal_info',
      '20261220010000_personal_info_audit',
    ]));
    await client.query("INSERT INTO departments(id,code,name) VALUES (1,'FRESH','Fresh test')");
    await client.query("INSERT INTO shifts(id,code,name,start_time,end_time,break_start,break_minutes,paid_hours) VALUES (1,'FRESH','Fresh test','09:00','18:00','12:00',60,8)");
    await client.query("INSERT INTO positions(id,title,level) VALUES (1,'Fresh test','test')");
    await client.query("INSERT INTO teams(id,department_id,name,default_shift_id) VALUES (1,1,'Fresh test',1)");
    await client.query("INSERT INTO employees(id,employee_no,first_name,last_name,work_email,team_id,position_id,employment_type,hire_date,status,monthly_salary) VALUES (1,'FRESH-1','Fresh','Person','fresh@example.test',1,1,'full_time','2026-01-01','active',10000)");
    directory = mkdtempSync(join(tmpdir(), 'hris-privacy-fresh-'));
    const path = join(directory, 'personal.csv.gz');
    writeFileSync(path, gzipSync([
      'employee_id,birth_date,sex,civil_status,mobile_number,personal_email,home_address,sss_number,philhealth_number,pagibig_number,tin,bank_name,bank_account_number',
      '1,1998-04-09,F,single,09170000042,private@example.test,Sample Street,00-0000000-1,00-000000000-2,0000-0000-0003,000-000-000-004,Example Bank,000000000005',
    ].join('\n') + '\n'));
    process.env.PERSONAL_INFO_ENCRYPTION_KEY = randomBytes(32).toString('base64');
    database = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
    expect(await importPersonalInfo(path, database)).toBe(1);
    const row = await database.employeePersonalInfo.findUniqueOrThrow({
      where: { employeeId: 1 }, include: { employee: true },
    });
    expect(row.isEncrypted).toBe(true);
    expect(row.employee.id).toBe(1);
    expect(row.birthDate).toMatch(/^v1:/);
    expect(decryptPersonalInfo(row).bankAccountNumber).toBe('000000000005');
  } finally {
    if (database) await database.$disconnect();
    await client.end();
    if (directory) rmSync(directory, { recursive: true, force: true });
    if (oldKey === undefined) delete process.env.PERSONAL_INFO_ENCRYPTION_KEY;
    else process.env.PERSONAL_INFO_ENCRYPTION_KEY = oldKey;
  }
});
