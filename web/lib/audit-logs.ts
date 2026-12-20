export interface AuditRecord {
  id: string;
  viewerId: number;
  employeeId: number;
  viewerRole: string;
  accessLevel: 'FULL' | 'MASKED';
  endpoint: string;
  accessedAt: string;
}

export interface AuditResponse {
  data: AuditRecord[];
  total: number;
  page: number;
  limit: number;
  pageCount: number;
  summary: { totalDisclosures: number; todayDisclosures: number; fullAccess: number; maskedAccess: number };
}

export const auditRoles: Record<string, string> = {
  admin: 'Admin', hr: 'HR', team_lead: 'Team Lead', employee: 'Employee',
};
export const auditActivities: Record<string, string> = {
  'GET /employees': 'Employee List', 'GET /employees/:id': 'Employee Details',
};

export function auditTime(value: string): string {
  return new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'medium' })
    .format(new Date(value));
}

export function auditHref(params: Record<string, string>, page: number): string {
  const query = new URLSearchParams({ ...params, page: String(page) });
  return `/audit-logs?${query}`;
}
