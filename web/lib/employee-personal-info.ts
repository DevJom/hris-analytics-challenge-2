export const personalFields = [
  { key: 'birthDate', label: 'Birth date' },
  { key: 'sex', label: 'Sex' },
  { key: 'civilStatus', label: 'Civil status' },
  { key: 'mobileNumber', label: 'Mobile number' },
  { key: 'personalEmail', label: 'Personal email' },
  { key: 'homeAddress', label: 'Home address' },
  { key: 'sssNumber', label: 'SSS number' },
  { key: 'philhealthNumber', label: 'PhilHealth number' },
  { key: 'pagibigNumber', label: 'Pag-IBIG number' },
  { key: 'tin', label: 'TIN' },
  { key: 'bankName', label: 'Bank name' },
  { key: 'bankAccountNumber', label: 'Bank account number' },
] as const;

export type PersonalField = (typeof personalFields)[number]['key'];
export type EmployeePersonalInfo = { employeeId: number } & Record<PersonalField, string>;

export type PersonalProfileResult =
  | { status: 'ready'; accessLevel: 'FULL' | 'MASKED'; info: EmployeePersonalInfo }
  | { status: 'restricted' | 'missing' | 'error' | 'signed-out' };

export function displayPersonalValue(field: PersonalField, value: string): string {
  if (!value) return 'Not provided';
  // The API serializes a date-only birth date at UTC midnight. Keep its calendar day.
  return field === 'birthDate' && /^\d{4}-\d{2}-\d{2}T/.test(value) ? value.slice(0, 10) : value;
}
