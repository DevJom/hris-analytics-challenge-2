import { getViewer, pageData } from '@/lib/page-data';
import { fullName, initials } from '@/lib/format';
import { isGoalRole, manilaGoalMonth, parseGoalFilters, type GoalDataState, type GoalsResponse } from '@/lib/goals';
import { LoadFailure } from '../load-failure';
import { GoalWorkspace } from './goal-workspace';

export const metadata = { title: 'Goals | Kalinaw HRIS' };

export default async function GoalsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const viewer = await getViewer();
  if (!viewer?.employee || !viewer.role) return <LoadFailure />;
  if (!isGoalRole(viewer.role)) return <p role="alert">Goals are unavailable for this account.</p>;
  const params = await searchParams;
  const filters = parseGoalFilters(params, viewer.role, manilaGoalMonth(new Date()));
  // Team switching is local to the authorized teams in this monthly response.
  const data = await pageData<GoalsResponse>(params.month === undefined ? '/goals' : '/goals?month=' + filters.month);
  if (data) filters.month = data.month;
  const result: GoalDataState = data ? { state: 'ready', data } : { state: 'error' };

  return <GoalWorkspace key={viewer.employee.employeeNo} viewer={{ name: fullName(viewer.employee), initials: initials(viewer.employee), employeeNo: viewer.employee.employeeNo, role: viewer.role }} initialFilters={filters} result={result} />;
}
