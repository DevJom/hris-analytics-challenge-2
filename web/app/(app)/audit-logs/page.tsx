import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ClipboardList, Eye, ShieldCheck, ShieldHalf } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { api, ApiError } from '@/lib/api';
import { auditActivities, auditRoles, auditTime, type AuditResponse } from '@/lib/audit-logs';
import { getViewer } from '@/lib/page-data';
import { LoadFailure } from '../load-failure';
import { AuditRefresh } from './audit-controls';
import { AuditDetails } from './audit-details';
import { AuditPagination } from './audit-pagination';

export const metadata = { title: 'Audit Logs | Kalinaw HRIS' };

type Params = Record<string, string | string[] | undefined>;
const selectClass = 'h-9 min-w-0 rounded-md border border-input bg-card px-3 text-sm focus-visible:ring-2 focus-visible:ring-ring';

export default async function AuditLogsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const viewer = await getViewer();
  if (!viewer) redirect('/login');
  if (viewer.role !== 'admin') redirect('/employees');
  const raw = await searchParams;
  const params = Object.fromEntries(Object.entries(raw).filter((entry): entry is [string, string] =>
    typeof entry[1] === 'string'));
  const query = new URLSearchParams(params);
  let result: AuditResponse;
  try {
    result = await api<AuditResponse>(`/audit-logs?${query}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect('/login?expired=1');
    if (error instanceof ApiError && error.status === 403) redirect('/employees');
    if (error instanceof ApiError && error.status === 400) {
      return <section className="rounded-xl border bg-card p-8 text-center" role="alert">
        <h1 className="font-semibold text-brand-deep">Invalid audit log filters</h1>
        <p className="mt-2 text-sm text-muted-foreground">Check the URL filters or reset them to view audit logs.</p>
        <Button asChild variant="outline" className="mt-4"><Link href="/audit-logs">Reset filters</Link></Button>
      </section>;
    }
    return <LoadFailure />;
  }
  const cards = [
    { label: 'Total Disclosures', value: result.summary.totalDisclosures, icon: ClipboardList },
    { label: "Today's Disclosures", value: result.summary.todayDisclosures, icon: Eye },
    { label: 'Full Access', value: result.summary.fullAccess, icon: ShieldCheck },
    { label: 'Masked Access', value: result.summary.maskedAccess, icon: ShieldHalf },
  ];
  const filtered = Object.entries(params).some(([key, value]) =>
    !['page', 'limit', 'sort'].includes(key) && Boolean(value));
  const first = result.total ? (result.page - 1) * result.limit + 1 : 0;
  const last = Math.min(result.page * result.limit, result.total);
  return <section className="@container space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-2xl font-semibold text-brand-deep">Audit Logs</h1>
        <p className="mt-1 text-sm text-muted-foreground">Monitor access to protected employee information.</p></div>
      <AuditRefresh />
    </header>
    <dl className="grid grid-cols-2 gap-2 @2xl:grid-cols-4 @4xl:gap-4" aria-label="Disclosure totals">
      {cards.map(({ label, value, icon: Icon }) => <div key={label}
        className="rounded-xl border border-brand-teal bg-linear-to-r from-brand-teal to-brand-deep px-3 py-3 text-white shadow-sm @4xl:px-5 @4xl:py-4">
        <dt className="flex items-center gap-2 text-xs font-medium @lg:text-sm"><Icon aria-hidden="true" className="size-4 text-brand-mint" />{label}</dt>
        <dd className="mt-1 text-lg font-semibold tabular-nums @4xl:text-2xl">{value.toLocaleString('en-PH')}</dd>
      </div>)}
    </dl>
    <form action="/audit-logs" method="get" className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-medium">Viewer or employee ID
          <Input name="search" inputMode="numeric" maxLength={32} defaultValue={params.search ?? ''} placeholder="Search numeric ID" className="mt-1" />
        </label>
        <label className="text-xs font-medium">Role
          <select name="viewerRole" defaultValue={params.viewerRole ?? ''} className={`${selectClass} mt-1 w-full`}>
            <option value="">All Roles</option>{Object.entries(auditRoles).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="text-xs font-medium">Access level
          <select name="accessLevel" defaultValue={params.accessLevel ?? ''} className={`${selectClass} mt-1 w-full`}>
            <option value="">All Access Levels</option><option value="FULL">Full</option><option value="MASKED">Masked</option>
          </select>
        </label>
        <label className="text-xs font-medium">Activity
          <select name="endpoint" defaultValue={params.endpoint ?? ''} className={`${selectClass} mt-1 w-full`}>
            <option value="">All Activities</option>{Object.entries(auditActivities).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="text-xs font-medium">Start date <Input type="date" name="dateFrom" defaultValue={params.dateFrom ?? ''} className="mt-1" /></label>
        <label className="text-xs font-medium">End date <Input type="date" name="dateTo" defaultValue={params.dateTo ?? ''} className="mt-1" /></label>
        <label className="text-xs font-medium">Rows per page
          <select name="limit" defaultValue={params.limit ?? '20'} className={`${selectClass} mt-1 w-full`}>
            {[10, 20, 50, 100].map(size => <option key={size} value={size}>{size}</option>)}
          </select>
        </label>
        <label className="text-xs font-medium">Order
          <select name="sort" defaultValue={params.sort ?? 'newest'} className={`${selectClass} mt-1 w-full`}>
            <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
          </select>
        </label>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="submit" className="cursor-pointer bg-brand-teal text-white hover:bg-brand-deep">Apply filters</Button>
        <Button variant="outline" asChild><Link href="/audit-logs">Reset filters</Link></Button>
      </div>
    </form>
    <section className="overflow-hidden rounded-xl border bg-card shadow-sm" aria-label="Audit records">
      {result.data.length ? <Table>
        <TableHeader><TableRow>
          {['Date and Time', 'Viewer ID', 'Role', 'Employee ID', 'Activity', 'Access Level', 'Actions'].map(label =>
            <TableHead key={label}>{label}</TableHead>)}
        </TableRow></TableHeader>
        <TableBody>{result.data.map(record => <TableRow key={record.id} className="hover:bg-brand-mint/15">
          <TableCell>{auditTime(record.accessedAt)}</TableCell>
          <TableCell className="tabular-nums">{record.viewerId}</TableCell>
          <TableCell>{auditRoles[record.viewerRole] ?? record.viewerRole}</TableCell>
          <TableCell className="tabular-nums">{record.employeeId}</TableCell>
          <TableCell>{auditActivities[record.endpoint] ?? record.endpoint}</TableCell>
          <TableCell><Badge variant="outline" className="rounded-full border-brand-mint bg-brand-mint/25 text-brand-teal">
            {record.accessLevel === 'FULL' ? 'Full' : 'Masked'}</Badge></TableCell>
          <TableCell><AuditDetails record={record} /></TableCell>
        </TableRow>)}</TableBody>
      </Table> : <div className="px-5 py-12 text-center">
        <ClipboardList aria-hidden="true" className="mx-auto mb-3 size-8 text-brand-teal" />
        <h2 className="font-semibold text-brand-deep">{filtered ? 'No audit records match your filters.' : 'No audit records available.'}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{filtered ? 'Try different filters or reset them.' : 'Records appear when protected employee information is viewed.'}</p>
        {filtered && <Button asChild variant="outline" className="mt-4"><Link href="/audit-logs">Reset filters</Link></Button>}
      </div>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-sm text-muted-foreground">
        <p>Showing {first.toLocaleString('en-PH')}–{last.toLocaleString('en-PH')} of {result.total.toLocaleString('en-PH')} records</p>
        <AuditPagination page={result.page} pageCount={result.pageCount} params={params} />
      </div>
    </section>
  </section>;
}
