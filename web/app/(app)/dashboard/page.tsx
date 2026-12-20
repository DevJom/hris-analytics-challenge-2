import Link from 'next/link';
import { bucketFor, dashboardPath, dashboardRange, type DashboardData } from '@/lib/dashboard';
import { getViewer, pageData } from '@/lib/page-data';
import { LoadFailure } from '../load-failure';
import { Dashboard } from './dashboard';

export const metadata = { title: 'Dashboard | Kalinaw HRIS' };

export default async function DashboardPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const viewer = await getViewer();
  if (!viewer?.employee || !viewer.role) return <LoadFailure />;
  if (!['admin', 'hr', 'team_lead', 'employee'].includes(viewer.role)) {
    return <p role="alert">Dashboard access is unavailable for this account.</p>;
  }
  const range = dashboardRange(await searchParams);
  if (!range) return (
    <section role="alert" className="rounded-xl border bg-card p-6">
      <h1 className="text-xl font-semibold">Invalid dashboard dates</h1>
      <p className="mt-2">Select an inclusive range of 1 to 366 days.</p>
      <Link href="/dashboard" className="mt-4 inline-block font-semibold text-primary underline">Reset dates</Link>
    </section>
  );
  // Fetch only the API-authorized roster. Department changes and drill-down
  // reuse that response so comparisons stay available without a second request.
  const bucket = bucketFor(range);
  const result = await pageData<DashboardData>(dashboardPath(range) + '&bucket=' + bucket);
  const teams = result?.from === range.from && result.to === range.to && result.bucket === bucket
    && Array.isArray(result.data) ? result.data : null;
  return <Dashboard key={viewer.employee.employeeNo + viewer.role} range={range} teams={teams} role={viewer.role} />;
}
