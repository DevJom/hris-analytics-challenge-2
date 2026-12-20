import { getViewer } from '@/lib/page-data';
import { fullName, initials } from '@/lib/format';
import { isGoalRole, manilaGoalMonth, parseGoalFilters, type GoalDataState } from '@/lib/goals';
import { LoadFailure } from '../load-failure';
import { GoalWorkspace } from './goal-workspace';

export const metadata = { title: 'Goals | Kalinaw HRIS' };

export default async function GoalsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const viewer = await getViewer();
  if (!viewer?.employee || !viewer.role) return <LoadFailure />;
  if (!isGoalRole(viewer.role)) return <p role="alert">Goals are unavailable for this account.</p>;
  const filters = parseGoalFilters(await searchParams, viewer.role, manilaGoalMonth(new Date()));

  // TODO: Connect M4's Goals API through web/lib/api.ts and remove this temporary placeholder.
  // Keep goal actuals, targets, assessments and team authorization in that API.
  const result: GoalDataState = { state: 'not-connected' };

  return <GoalWorkspace key={viewer.employee.employeeNo} viewer={{ name: fullName(viewer.employee), initials: initials(viewer.employee), employeeNo: viewer.employee.employeeNo, role: viewer.role }} initialFilters={filters} result={result} />;
}
