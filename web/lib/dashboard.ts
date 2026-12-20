export interface DashboardRange {
  from: string;
  to: string;
}

export interface Activity {
  messagesSent: number;
  activeHours: number;
  idleHours: number;
  restrictedMessages: number;
  restrictedAppMinutes: number;
}

export interface Metrics extends Activity {
  members: number;
  workedDays: number;
  avgReplySeconds: number | null;
  activeHoursPerWorkedDay: number | null;
}

export interface Report {
  id: number;
  name: string;
  summary: Metrics;
  trend: (Metrics & { date: string })[];
}

export interface Team extends Report {
  department: { id: number; name: string };
  people: Report[];
}

export interface DashboardData extends DashboardRange {
  bucket: 'day' | 'month';
  data: Team[];
}

// Last complete month of the supplied data. Dates are inclusive Manila calendar keys.
export const defaultRange: DashboardRange = { from: '2026-11-01', to: '2026-11-30' };
const dayMs = 86400000;
function validDay(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !value.startsWith('0000') &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
}

export function rangeError({ from, to }: DashboardRange) {
  if (!validDay(from) || !validDay(to)) return 'Choose a valid start and end date.';
  if (from > to) return 'The end date must be on or after the start date.';
  if (Date.parse(to) - Date.parse(from) > 365 * dayMs) return 'Choose a range of 366 days or fewer.';
  return '';
}

export function dashboardRange(params: Record<string, string | string[] | undefined>) {
  const { from, to } = params;
  if (from === undefined && to === undefined) return defaultRange;
  if (typeof from !== 'string' || typeof to !== 'string' || rangeError({ from, to })) return null;
  return { from, to };
}

export function bucketFor({ from, to }: DashboardRange) {
  return Date.parse(to) - Date.parse(from) >= 62 * dayMs ? 'month' : 'day';
}

export function dashboardPath(range: DashboardRange) {
  return '/dashboard?from=' + range.from + '&to=' + range.to;
}

const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
export function rangeLabel({ from, to }: DashboardRange) {
  // Chrome and Node use different spaces around date-range separators.
  return dateFormat.formatRange(new Date(from), new Date(to)).replace(/\s+/g, ' ');
}

const numberFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
export function display(value: number | null) {
  if (value === null) return '—';
  return value > 0 && value < 0.005 ? '<0.01' : numberFormat.format(value);
}

export function activePercent({ activeHours, idleHours }: Activity) {
  const hours = activeHours + idleHours;
  return hours > 0 ? Math.round(activeHours / hours * 1000) / 10 : null;
}

function emptyActivity(): Activity {
  return { messagesSent: 0, activeHours: 0, idleHours: 0, restrictedMessages: 0, restrictedAppMinutes: 0 };
}

function add(target: Activity, source: Activity) {
  target.messagesSent += source.messagesSent;
  target.activeHours += source.activeHours;
  target.idleHours += source.idleHours;
  target.restrictedMessages += source.restrictedMessages;
  target.restrictedAppMinutes += source.restrictedAppMinutes;
}

// Only person rows contain additive restricted activity. The API's team values
// are per-member averages. Reply averages are already pooled for each report.
export function activityTotals(people: Report[]) {
  const totals = emptyActivity();
  const buckets = new Map<string, Activity>();
  for (const person of people) {
    add(totals, person.summary);
    for (const point of person.trend) {
      const bucket = buckets.get(point.date) ?? emptyActivity();
      add(bucket, point);
      buckets.set(point.date, bucket);
    }
  }
  const trend = Array.from(buckets, ([date, values]) => ({ date, ...values }))
    .sort((a, b) => a.date.localeCompare(b.date));
  return { totals, trend };
}

export type SortKey = 'name' | 'messagesSent' | 'avgReplySeconds' | 'activeHours' | 'idleHours' |
  'restrictedMessages' | 'restrictedAppMinutes';

export function compareRows(rows: Report[], search: string, key: SortKey, descending: boolean) {
  const term = search.trim().toLowerCase();
  return rows.filter(row => row.name.toLowerCase().includes(term))
    .sort((a, b) => {
      const direction = descending ? -1 : 1;
      if (key === 'name') return direction * a.name.localeCompare(b.name, 'en');
      const left = a.summary[key], right = b.summary[key];
      if (left === null || right === null) return Number(left === null) - Number(right === null);
      return direction * (left - right) || a.name.localeCompare(b.name, 'en');
    });
}
