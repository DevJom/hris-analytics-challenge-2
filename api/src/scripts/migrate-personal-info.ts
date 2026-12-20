import 'dotenv/config';
import { prisma } from '../db.js';
import { decryptPersonalInfo, encryptPersonalInfo, validateEncryptionKey, type PlainPersonalInfo } from '../lib/encryption.js';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

function plaintextBirthDate(value: string): Date {
  if (!DATE_ONLY.test(value)) throw new Error('Personal information migration encountered an invalid date.');
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error('Personal information migration encountered an invalid date.');
  }
  return date;
}

/** All rows are locked and converted in one transaction, so interruption rolls back. */
export async function migratePersonalInfo(database: typeof prisma = prisma): Promise<{ migrated: number; verified: number }> {
  const key = validateEncryptionKey();
  return database.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(5072026) IS NULL AS locked`;
    const rows = await tx.employeePersonalInfo.findMany({ orderBy: { employeeId: 'asc' } });
    let migrated = 0;
    let verified = 0;
    for (const row of rows) {
      const { isEncrypted, ...fields } = row;
      if (isEncrypted) {
        decryptPersonalInfo(fields, key);
        verified++;
        continue;
      }
      if (Object.entries(fields).some(([field, value]) => field !== 'employeeId' &&
        typeof value === 'string' && value.startsWith('v1:'))) {
        throw new Error('Personal information migration found inconsistent state.');
      }
      const original: PlainPersonalInfo = { ...fields, birthDate: plaintextBirthDate(fields.birthDate) };
      const encrypted = encryptPersonalInfo(original, key);
      const restored = decryptPersonalInfo(encrypted, key);
      if (restored.birthDate.getTime() !== original.birthDate.getTime() ||
        Object.keys(original).some((field) => field !== 'birthDate' &&
          original[field as keyof PlainPersonalInfo] !== restored[field as keyof PlainPersonalInfo])) {
        throw new Error('Personal information migration verification failed.');
      }
      const { employeeId, ...data } = encrypted;
      await tx.employeePersonalInfo.update({ where: { employeeId }, data: { ...data, isEncrypted: true } });
      migrated++;
    }
    return { migrated, verified };
  }, { timeout: 60000 });
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('/migrate-personal-info.ts') ||
    process.argv[1]?.replaceAll('\\', '/').endsWith('/migrate-personal-info.js')) {
  migratePersonalInfo()
    .then(({ migrated, verified }) => console.log(`Personal information migration complete. Migrated ${migrated}, verified ${verified}.`))
    .catch(() => { console.error('Personal information migration failed. No values were logged.'); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
}
