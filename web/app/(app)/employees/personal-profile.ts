'use server';

import { api, ApiError } from '@/lib/api';
import { personalFields, type EmployeePersonalInfo, type PersonalProfileResult } from '@/lib/employee-personal-info';
import { clearSession } from '@/lib/session';

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Fetch one permitted profile only when its dialog opens. Never return the full API object. */
export async function loadPersonalProfile(employeeId: number): Promise<PersonalProfileResult> {
  if (!Number.isSafeInteger(employeeId) || employeeId <= 0) return { status: 'error' };
  try {
    const detail = await api<unknown>(`/employees/${employeeId}`);
    if (!isRecord(detail) || detail.id !== employeeId) return { status: 'error' };
    if (detail.personalInfoAccessLevel === 'DENIED') return { status: 'restricted' };
    if (detail.personalInfoAccessLevel !== 'FULL' && detail.personalInfoAccessLevel !== 'MASKED') {
      return { status: 'error' };
    }
    if (detail.personalInfo == null) return { status: 'missing' };
    if (!isRecord(detail.personalInfo) || detail.personalInfo.employeeId !== employeeId) return { status: 'error' };
    const info = { employeeId } as EmployeePersonalInfo;
    for (const { key } of personalFields) {
      const value = detail.personalInfo[key];
      if (typeof value !== 'string' || value.startsWith('v1:')) return { status: 'error' };
      info[key] = value;
    }
    return { status: 'ready', accessLevel: detail.personalInfoAccessLevel, info };
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      await clearSession();
      return { status: 'signed-out' };
    }
    if (error instanceof ApiError && error.status === 404) return { status: 'missing' };
    return { status: 'error' };
  }
}
