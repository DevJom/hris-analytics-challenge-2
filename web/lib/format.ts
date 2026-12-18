export interface PersonName {
  firstName: string;
  lastName: string;
}

export function fullName(p: PersonName): string {
  return `${p.firstName} ${p.lastName}`;
}

const ROLE_LABELS: Record<string, string> = {
  employee: 'Employee',
  team_lead: 'Team lead',
  hr: 'HR',
  admin: 'Admin',
};

export function roleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role;
}

export function initials(p: PersonName): string {
  return `${p.firstName[0] ?? ''}${p.lastName[0] ?? ''}`.toUpperCase();
}
