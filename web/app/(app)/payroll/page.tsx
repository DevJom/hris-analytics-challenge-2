import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getViewer } from '@/lib/page-data';
import { canViewPayroll } from '@/lib/payroll';
import { loadPayroll, periods } from '@/lib/payroll-data';
import { LoadFailure } from '../load-failure';
import { Payroll } from './payroll';

type Params = { period?: string | string[] };

export default async function PayrollPage({ searchParams }: { searchParams: Promise<Params> }) {
  const viewer = await getViewer();
  if (!viewer?.employee) return <LoadFailure />;
  if (!canViewPayroll(viewer.role)) redirect('/employees');

  const { period: id } = await searchParams;
  const period = id === undefined ? periods[0] : periods.find((item) => String(item.id) === id);
  if (!period) {
    return (
      <div className="rounded-xl border bg-card p-8 text-center">
        <h1 className="mb-3 font-semibold">Pay period unavailable</h1>
        <Link href="/payroll" className="text-primary underline">View latest period</Link>
      </div>
    );
  }
  const data = await loadPayroll(period);
  if (!data) return <LoadFailure />;
  return <Payroll key={period.id} periods={periods} period={data.period} rows={data.rows} />;
}
