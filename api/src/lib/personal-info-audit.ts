import { prisma } from '../db.js';
import { AccessLevel, type PersonalInfoViewer } from './personal-info-access.js';

export type PersonalInfoEndpoint = 'GET /employees' | 'GET /employees/:id';
export interface PersonalInfoDisclosure {
  employeeId: number;
  accessLevel: typeof AccessLevel.FULL | typeof AccessLevel.MASKED;
}

function auditRow(viewer: PersonalInfoViewer, disclosure: PersonalInfoDisclosure, endpoint: PersonalInfoEndpoint) {
  return {
    viewerId: viewer.userId,
    employeeId: disclosure.employeeId,
    viewerRole: viewer.role,
    accessLevel: disclosure.accessLevel,
    endpoint,
  };
}

/** The caller awaits persistence before sending any protected response. */
export async function logPersonalInfoAccess(
  viewer: PersonalInfoViewer,
  disclosure: PersonalInfoDisclosure,
  endpoint: PersonalInfoEndpoint,
  database: Pick<typeof prisma, 'personalInfoAuditLog'> = prisma,
): Promise<void> {
  await database.personalInfoAuditLog.create({ data: auditRow(viewer, disclosure, endpoint) });
}

/** One database insert accounts for every personal record included in a list. */
export async function logMultiplePersonalInfoAccess(
  viewer: PersonalInfoViewer,
  disclosures: readonly PersonalInfoDisclosure[],
  endpoint: PersonalInfoEndpoint,
  database: Pick<typeof prisma, 'personalInfoAuditLog'> = prisma,
): Promise<void> {
  if (!disclosures.length) return;
  const result = await database.personalInfoAuditLog.createMany({
    data: disclosures.map((disclosure) => auditRow(viewer, disclosure, endpoint)),
  });
  if (result.count !== disclosures.length) throw new Error('Personal information audit failed.');
}
