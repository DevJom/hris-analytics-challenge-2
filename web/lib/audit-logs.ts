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
  const query = new URLSearchParams(Object.entries({ ...params, page: String(page) }).filter(([, value]) => value !== ''));
  return `/audit-logs?${query}`;
}

export function auditDate(value: string): string {
  return new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium' }).format(new Date(value));
}

export function auditClock(value: string): string {
  return new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', timeStyle: 'medium' }).format(new Date(value));
}

export function auditFilterIssue(params: Record<string, string>): { field: 'search' | 'dates'; message: string } | null {
  const search = params.search?.trim();
  if (search && (!/^[1-9]\d*$/.test(search) || search.length > 32 || !Number.isSafeInteger(Number(search)))) return { field: 'search', message: 'Enter a positive numeric viewer or employee ID.' };
  const validDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  if ((params.dateFrom && !validDate(params.dateFrom)) || (params.dateTo && !validDate(params.dateTo))) return { field: 'dates', message: 'Enter a valid date range.' };
  if (params.dateFrom && params.dateTo && params.dateFrom > params.dateTo) return { field: 'dates', message: 'End date must be on or after start date.' };
  return null;
}

export function auditFilterError(params: Record<string, string>): string {
  return auditFilterIssue(params)?.message ?? '';
}

export function auditDatePreset(preset: 'today' | 'week' | 'all', now: Date): { dateFrom: string; dateTo: string } {
  if (preset === 'all') return { dateFrom: '', dateTo: '' };
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const dateTo = ['year', 'month', 'day'].map(type => parts.find(part => part.type === type)!.value).join('-');
  const start = new Date(`${dateTo}T00:00:00Z`);
  if (preset === 'week') start.setUTCDate(start.getUTCDate() - 6);
  return { dateFrom: start.toISOString().slice(0, 10), dateTo };
}
