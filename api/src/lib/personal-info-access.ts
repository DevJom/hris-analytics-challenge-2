import type { Response } from 'express';
import { prisma } from '../db.js';
import { currentUser, type Role } from './auth.js';

export const AccessLevel = { FULL: 'FULL', MASKED: 'MASKED', DENIED: 'DENIED' } as const;
export type AccessLevel = typeof AccessLevel[keyof typeof AccessLevel];

export interface PersonalInfoViewer {
  userId: number;
  employeeId: number;
  role: Role;
  ledTeamIds: ReadonlySet<number>;
}

export interface PersonalInfoSubject {
  id: number;
  teamId: number | null;
}

function isRole(value: string): value is Role {
  return value === 'hr' || value === 'admin' || value === 'team_lead' || value === 'employee';
}

/** Treat the verified token as an account locator. Current privileges come from PostgreSQL. */
export async function resolveCurrentViewer(res: Response): Promise<PersonalInfoViewer | null> {
  const { userId } = currentUser(res);
  if (!Number.isSafeInteger(userId) || userId <= 0) return null;
  const account = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, employeeId: true, role: true, isActive: true },
  });
  if (!account?.isActive || !isRole(account.role) || !Number.isSafeInteger(account.employeeId)) return null;
  const teams = account.role === 'team_lead'
    ? await prisma.team.findMany({ where: { leadEmployeeId: account.employeeId }, select: { id: true } })
    : [];
  return {
    userId: account.id,
    employeeId: account.employeeId,
    role: account.role,
    ledTeamIds: new Set(teams.map((team) => team.id)),
  };
}

export function isInLedTeam(viewer: PersonalInfoViewer, subject: PersonalInfoSubject): boolean {
  return subject.teamId !== null && viewer.ledTeamIds.has(subject.teamId);
}

export function personalInfoAccessLevel(viewer: PersonalInfoViewer, subject: PersonalInfoSubject): AccessLevel {
  if (viewer.role === 'hr') return AccessLevel.FULL;
  if (viewer.role === 'admin') return AccessLevel.MASKED;
  if (viewer.role === 'employee') return viewer.employeeId === subject.id ? AccessLevel.FULL : AccessLevel.DENIED;
  if (viewer.role === 'team_lead') {
    // A lead may inspect their own full record. Other members of led teams get masked access.
    if (viewer.employeeId === subject.id) return AccessLevel.FULL;
    return isInLedTeam(viewer, subject) ? AccessLevel.MASKED : AccessLevel.DENIED;
  }
  return AccessLevel.DENIED;
}
