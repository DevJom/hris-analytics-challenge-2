import type { PlainPersonalInfo } from './encryption.js';

const REDACTED = '********';

function characters(value: string): string[] {
  return Array.from(value);
}

function redact(value: string): string {
  return '*'.repeat(Math.max(1, characters(value).length));
}

function revealLast(value: string, count: number, minimum: number): string {
  const parts = characters(value);
  return parts.length >= minimum ? '*'.repeat(parts.length - count) + parts.slice(-count).join('') : redact(value);
}

function governmentId(value: string, digits: number, groups: number[], visible: number): string {
  const normalized = value.replace(/[-\s]/g, '');
  if (!/^\d+$/.test(normalized) || normalized.length !== digits) return REDACTED;
  const hidden = '*'.repeat(digits - visible) + normalized.slice(-visible);
  let offset = 0;
  return groups.map((length) => {
    const group = hidden.slice(offset, offset + length);
    offset += length;
    return group;
  }).join('-');
}

export function maskBirthDate(_value: Date): string { return '****-**-**'; }
export function maskSex(value: string): string { return redact(value); }
export function maskCivilStatus(value: string): string { return redact(value); }
export function maskMobileNumber(value: string): string {
  const digits = value.replace(/[-\s]/g, '');
  return /^\d{11}$/.test(digits) ? revealLast(digits, 4, 11) : REDACTED;
}
export function maskPersonalEmail(value: string): string {
  const at = value.indexOf('@');
  if (at <= 0 || at !== value.lastIndexOf('@')) return REDACTED;
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  if (characters(local).length < 2 || !/^[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(domain) ||
    domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) return REDACTED;
  return characters(local)[0] + '*'.repeat(characters(local).length - 1) + '@' + domain;
}
export function maskHomeAddress(_value: string): string { return REDACTED; }
export function maskSSS(value: string): string { return governmentId(value, 10, [2, 7, 1], 1); }
export function maskPhilHealth(value: string): string { return governmentId(value, 12, [2, 9, 1], 1); }
export function maskPagIBIG(value: string): string { return governmentId(value, 12, [4, 4, 4], 4); }
export function maskTIN(value: string): string { return governmentId(value, 12, [3, 3, 3, 3], 3); }
export function maskBankName(_value: string): string { return REDACTED; }
export function maskBankAccount(value: string): string {
  return /^\d{8,}$/.test(value) ? revealLast(value, 4, 8) : REDACTED;
}

export type MaskedPersonalInfo = { employeeId: number } & Record<Exclude<keyof PlainPersonalInfo, 'employeeId'>, string>;

export function maskPersonalInfo(info: PlainPersonalInfo): MaskedPersonalInfo {
  return {
    employeeId: info.employeeId,
    birthDate: maskBirthDate(info.birthDate),
    sex: maskSex(info.sex),
    civilStatus: maskCivilStatus(info.civilStatus),
    mobileNumber: maskMobileNumber(info.mobileNumber),
    personalEmail: maskPersonalEmail(info.personalEmail),
    homeAddress: maskHomeAddress(info.homeAddress),
    sssNumber: maskSSS(info.sssNumber),
    philhealthNumber: maskPhilHealth(info.philhealthNumber),
    pagibigNumber: maskPagIBIG(info.pagibigNumber),
    tin: maskTIN(info.tin),
    bankName: maskBankName(info.bankName),
    bankAccountNumber: maskBankAccount(info.bankAccountNumber),
  };
}
