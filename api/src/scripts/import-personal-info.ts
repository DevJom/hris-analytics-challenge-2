import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { prisma } from '../db.js';
import { encryptPersonalInfo, validateEncryptionKey, type PlainPersonalInfo } from '../lib/encryption.js';

const headers = [
  'employee_id', 'birth_date', 'sex', 'civil_status', 'mobile_number', 'personal_email',
  'home_address', 'sss_number', 'philhealth_number', 'pagibig_number', 'tin', 'bank_name',
  'bank_account_number',
];

/** Parse RFC-style quoted CSV cells, including embedded commas, quotes and newlines. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  let closedQuote = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (char === '"') { quoted = false; closedQuote = true; }
      else cell += char;
    } else if (char === '"') {
      if (cell !== '' || closedQuote) throw new Error('Invalid personal information CSV.');
      quoted = true;
    } else if (char === ',' || char === '\n') {
      row.push(cell);
      cell = '';
      closedQuote = false;
      if (char === '\n') { rows.push(row); row = []; }
    } else if (char === '\r' && text[i + 1] === '\n') {
      continue;
    } else {
      if (closedQuote) throw new Error('Invalid personal information CSV.');
      cell += char;
    }
  }
  if (quoted) throw new Error('Invalid personal information CSV.');
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

function parseRows(contents: string): PlainPersonalInfo[] {
  const [header, ...rows] = parseCsv(contents);
  if (!header || header.join(',') !== headers.join(',')) throw new Error('Invalid personal information CSV header.');
  const seen = new Set<number>();
  return rows.map((values) => {
    if (values.length !== headers.length) throw new Error('Invalid personal information CSV row.');
    const employeeId = Number(values[0]);
    if (!Number.isSafeInteger(employeeId) || employeeId <= 0 || seen.has(employeeId)) {
      throw new Error('Invalid personal information CSV employee ID.');
    }
    seen.add(employeeId);
    const date = values[1];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Invalid personal information CSV date.');
    const birthDate = new Date(`${date}T00:00:00.000Z`);
    if (!Number.isFinite(birthDate.getTime()) || birthDate.toISOString().slice(0, 10) !== date) {
      throw new Error('Invalid personal information CSV date.');
    }
    const [sex, civilStatus, mobileNumber, personalEmail, homeAddress, sssNumber,
      philhealthNumber, pagibigNumber, tin, bankName, bankAccountNumber] = values.slice(2);
    return { employeeId, birthDate, sex, civilStatus, mobileNumber, personalEmail, homeAddress,
      sssNumber, philhealthNumber, pagibigNumber, tin, bankName, bankAccountNumber };
  });
}

export async function importPersonalInfo(path: string, database: typeof prisma = prisma): Promise<number> {
  const key = validateEncryptionKey();
  const rows = parseRows(gunzipSync(readFileSync(path)).toString('utf8'));
  const encrypted = rows.map((row) => ({ ...encryptPersonalInfo(row, key), isEncrypted: true }));
  return database.$transaction(async (tx) => {
    if (await tx.employeePersonalInfo.count()) throw new Error('Personal information import requires an empty target table.');
    const result = await tx.employeePersonalInfo.createMany({ data: encrypted });
    if (result.count !== rows.length) throw new Error('Personal information import count mismatch.');
    return result.count;
  });
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('/import-personal-info.ts') ||
    process.argv[1]?.replaceAll('\\', '/').endsWith('/import-personal-info.js')) {
  const path = process.argv[2];
  const action = path === '--check-key' ? Promise.resolve().then(() => { validateEncryptionKey(); return 0; })
    : path ? importPersonalInfo(path) : Promise.reject(new Error());
  action.then((count) => console.log(path === '--check-key' ? 'Personal information key valid.' : `Encrypted ${count} personal records.`))
    .catch(() => { console.error('Personal information import failed. No values were logged.'); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
}
