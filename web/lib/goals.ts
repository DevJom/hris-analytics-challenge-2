export type GoalRole = 'employee' | 'team_lead' | 'hr' | 'admin';
export type GoalView = 'self' | 'team';
export type GoalStatus = 'on_track' | 'behind' | 'no_data';

export const goalMetrics = [
  { code: 'attendance_rate', name: 'Attendance rate', shortName: 'Attendance', unit: '%', higherIsBetter: true, perMember: false },
  { code: 'late_days', name: 'Late days', shortName: 'Late days', unit: 'days', higherIsBetter: false, perMember: true },
  { code: 'avg_reply_time', name: 'Average reply time', shortName: 'Reply time', unit: 'sec', higherIsBetter: false, perMember: false },
  { code: 'active_hours', name: 'Active hours per worked day', shortName: 'Active hours', unit: 'hrs / day', higherIsBetter: true, perMember: false },
  { code: 'restricted_messages', name: 'Restricted messages', shortName: 'Restricted messages', unit: 'messages', higherIsBetter: false, perMember: true },
  { code: 'restricted_app_minutes', name: 'Restricted app usage', shortName: 'Restricted apps', unit: 'min', higherIsBetter: false, perMember: true },
  { code: 'approved_overtime_hours', name: 'Approved overtime', shortName: 'Approved OT', unit: 'hrs', higherIsBetter: false, perMember: true },
] as const;

export type GoalMetricCode = typeof goalMetrics[number]['code'];

/** Frontend handoff shape. Actuals, targets and assessment come from M4's API. */
export interface GoalResult {
  metric: GoalMetricCode;
  target: number;
  actual: number | null;
  status: GoalStatus;
  attendance?: { workedDays: number; expectedDays: number };
}

export interface GoalMember {
  employeeNo: string;
  name: string;
  position?: string;
  goals: GoalResult[];
}

export interface GoalTeam {
  id: number;
  name: string;
  department?: string;
  memberCount?: number;
  goals: GoalResult[];
  members?: GoalMember[];
}

export interface GoalsResponse {
  month: string;
  availableMonths: string[];
  personal: GoalMember | null;
  /** Only teams authorized by the API. Do not derive lead access from teamId alone. */
  teams: GoalTeam[];
}

export type GoalDataState =
  | { state: 'not-connected' }
  | { state: 'error' }
  | { state: 'ready'; data: GoalsResponse };

export interface GoalViewer {
  name: string;
  initials: string;
  employeeNo: string;
  role: GoalRole;
}

export interface GoalFilters {
  month: string;
  view: GoalView;
  teamId: number | null;
}

export function isGoalRole(role: string): role is GoalRole {
  return ['employee', 'team_lead', 'hr', 'admin'].includes(role);
}

export function canViewTeams(role: GoalRole): boolean { return role !== 'employee'; }
export function canViewMembers(role: GoalRole): boolean { return role === 'hr' || role === 'team_lead'; }

export function validGoalMonth(value: string): boolean {
  return /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function manilaGoalMonth(date: Date): string {
  const parts = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit' }).formatToParts(date);
  return `${parts.find(part => part.type === 'year')!.value}-${parts.find(part => part.type === 'month')!.value}`;
}

export function goalMonthLabel(month: string): string {
  if (!validGoalMonth(month)) return 'Selected month';
  const [year, value] = month.split('-').map(Number);
  const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${names[value - 1]} ${year}`;
}

export function parseGoalFilters(params: Record<string, string | string[] | undefined>, role: GoalRole, fallbackMonth: string): GoalFilters {
  const month = typeof params.month === 'string' && validGoalMonth(params.month) ? params.month : fallbackMonth;
  const teamValue = typeof params.team === 'string' && /^[1-9]\d*$/.test(params.team) ? Number(params.team) : null;
  return {
    month,
    view: canViewTeams(role) && params.view === 'team' ? 'team' : 'self',
    teamId: canViewTeams(role) && teamValue !== null && Number.isSafeInteger(teamValue) ? teamValue : null,
  };
}

export function goalsHref(filters: GoalFilters): string {
  const params = new URLSearchParams({ month: filters.month });
  if (filters.view === 'team') params.set('view', 'team');
  if (filters.teamId !== null) params.set('team', String(filters.teamId));
  return `/goals?${params}`;
}

export function personalGoalResults(data: GoalsResponse, viewer: GoalViewer): GoalResult[] {
  return data.personal?.employeeNo === viewer.employeeNo ? data.personal.goals : [];
}

/** Presentation filtering is defense in depth; backend authorization remains required. */
export function visibleGoalTeams(data: GoalsResponse, role: GoalRole): GoalTeam[] {
  if (!canViewTeams(role)) return [];
  return canViewMembers(role) ? data.teams : data.teams.map(team => { const visible = { ...team }; delete visible.members; return visible; });
}

export function selectedGoalTeam(teams: GoalTeam[], teamId: number | null): GoalTeam | undefined {
  if (teamId !== null) return teams.find(team => team.id === teamId);
  return teams.length === 1 ? teams[0] : undefined;
}

export function goalStatus(goal: GoalResult): GoalStatus {
  return goal.actual === null || !Number.isFinite(goal.actual) ? 'no_data' : goal.status;
}

export function goalStatusLabel(goal: GoalResult): string {
  const labels: Record<GoalStatus, string> = { on_track: 'On track', behind: 'Behind', no_data: 'No data' };
  return labels[goalStatus(goal)];
}

export function summarizeGoals(goals: GoalResult[]) {
  return goals.reduce((result, goal) => {
    result[goalStatus(goal)]++;
    result.total++;
    return result;
  }, { on_track: 0, behind: 0, no_data: 0, total: 0 });
}

export function goalNumber(value: number): string {
  return new Intl.NumberFormat('en-PH', { maximumFractionDigits: 1 }).format(value);
}

export function goalUnit(code: GoalMetricCode, team = false, value?: number): string {
  const metric = goalMetrics.find(item => item.code === code)!;
  const singular: Record<string, string> = { days: 'day', messages: 'message', hrs: 'hr' };
  const unit = value === 1 ? singular[metric.unit] ?? metric.unit : metric.unit;
  return unit + (team && metric.perMember ? ' / member' : '');
}

export function goalValue(goal: GoalResult, team = false): string {
  if (goalStatus(goal) === 'no_data' || goal.actual === null) return '—';
  return goal.metric === 'attendance_rate' ? `${goalNumber(goal.actual)}%`
    : `${goalNumber(goal.actual)} ${goalUnit(goal.metric, team, goal.actual)}`;
}

export function goalTarget(goal: GoalResult, team = false): string {
  if (!Number.isFinite(goal.target)) return '—';
  const metric = goalMetrics.find(item => item.code === goal.metric)!;
  return `${metric.higherIsBetter ? '≥' : '≤'} ${goalNumber(goal.target)}${metric.unit === '%' ? '%' : ` ${goalUnit(goal.metric, team, goal.target)}`}`;
}

export function goalContext(goal: GoalResult, team = false): string {
  if (goal.metric === 'attendance_rate' && goal.attendance) {
    return `${goalNumber(goal.attendance.workedDays)} of ${goalNumber(goal.attendance.expectedDays)} expected workdays attended`;
  }
  if (goal.metric === 'avg_reply_time') return goalStatus(goal) === 'no_data' ? 'No eligible replies in this month' : 'Replies to coworkers while clocked in';
  const metric = goalMetrics.find(item => item.code === goal.metric)!;
  if (team && metric.perMember) return 'Average per team member';
  return metric.higherIsBetter ? 'At least the monthly target' : 'At most the monthly target';
}
