import type { EmployeePersonalInfo } from '../generated/prisma/client.js';
import { decryptPersonalInfo, type PlainPersonalInfo } from './encryption.js';
import { maskPersonalInfo, type MaskedPersonalInfo } from './masking.js';
import { AccessLevel, type AccessLevel as PersonalAccessLevel } from './personal-info-access.js';

export type SerializedPersonalInfo = PlainPersonalInfo | MaskedPersonalInfo;

/** Only the twelve approved fields and employee ID cross the API boundary. */
export function serializePersonalInfo(
  access: PersonalAccessLevel,
  stored: EmployeePersonalInfo | null | undefined,
): SerializedPersonalInfo | undefined {
  if (access === AccessLevel.DENIED || !stored) return undefined;
  if (!stored.isEncrypted) throw new Error('Personal information is unavailable.');
  const info = decryptPersonalInfo(stored);
  if (access === AccessLevel.MASKED) return maskPersonalInfo(info);
  if (access === AccessLevel.FULL) return {
    employeeId: info.employeeId,
    birthDate: info.birthDate,
    sex: info.sex,
    civilStatus: info.civilStatus,
    mobileNumber: info.mobileNumber,
    personalEmail: info.personalEmail,
    homeAddress: info.homeAddress,
    sssNumber: info.sssNumber,
    philhealthNumber: info.philhealthNumber,
    pagibigNumber: info.pagibigNumber,
    tin: info.tin,
    bankName: info.bankName,
    bankAccountNumber: info.bankAccountNumber,
  };
  return undefined;
}

interface WorkEmployee {
  id: number;
  employeeNo: string;
  firstName: string;
  lastName: string;
  workEmail: string;
  teamId: number;
  positionId?: number;
  employmentType?: string;
  hireDate?: Date;
  endDate?: Date | null;
  status: string;
  team: { name: string };
  position: { title: string };
  manager?: { id: number; employeeNo: string; firstName: string; lastName: string } | null;
}

export function serializeEmployee(employee: WorkEmployee, personalInfo?: SerializedPersonalInfo) {
  return {
    id: employee.id,
    employeeNo: employee.employeeNo,
    firstName: employee.firstName,
    lastName: employee.lastName,
    workEmail: employee.workEmail,
    teamId: employee.teamId,
    positionId: employee.positionId,
    employmentType: employee.employmentType,
    hireDate: employee.hireDate,
    endDate: employee.endDate,
    status: employee.status,
    team: { name: employee.team.name },
    position: { title: employee.position.title },
    ...('manager' in employee && { manager: employee.manager }),
    ...(personalInfo && { personalInfo }),
  };
}
