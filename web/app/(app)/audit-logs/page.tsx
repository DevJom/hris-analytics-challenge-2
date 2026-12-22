import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ClipboardList, Clock3, Eye, ShieldCheck, ShieldHalf, UserRound, UsersRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { api, ApiError } from '@/lib/api';
import { auditActivities, auditClock, auditDate, auditRoles, type AuditResponse } from '@/lib/audit-logs';
import { cn } from '@/lib/utils';
import { getViewer } from '@/lib/page-data';
import { LoadFailure } from '../load-failure';
import { PageTitle } from '../page-title';
import { AuditAccessTabs, AuditFilters, AuditNavigation, AuditPageSize, AuditRefresh, AuditSort } from './audit-controls';
import { AuditDetails } from './audit-details';
import { AuditPagination } from './audit-pagination';
import styles from './audit.module.css';

export const metadata = { title: 'Audit Logs | Kalinaw HRIS' };

type Params = Record<string, string | string[] | undefined>;

export default async function AuditLogsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const viewer = await getViewer();
  if (!viewer) redirect('/login');
  if (viewer.role !== 'admin') redirect('/employees');
  const raw = await searchParams;
  const params: Record<string, string> = { limit: '10', ...Object.fromEntries(Object.entries(raw).filter((entry): entry is [string, string] =>
    typeof entry[1] === 'string')) };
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
    { label: 'Recorded accesses', value: result.summary.totalDisclosures, icon: ClipboardList },
    { label: "Today's accesses", value: result.summary.todayDisclosures, icon: Clock3 },
    { label: 'Masked access', value: result.summary.maskedAccess, icon: ShieldHalf },
    { label: 'Full access', value: result.summary.fullAccess, icon: Eye },
  ];
  const filtered = Object.entries(params).some(([key, value]) =>
    !['page', 'limit', 'sort'].includes(key) && Boolean(value));
  const first = result.total ? (result.page - 1) * result.limit + 1 : 0;
  const last = Math.min(result.page * result.limit, result.total);
  return <AuditNavigation params={params}><section className="@container space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><PageTitle>Audit Logs</PageTitle>
        <p className="mt-1 text-sm text-muted-foreground">Review access to protected employee information.</p></div>
      <AuditRefresh />
    </header>
    <dl className="grid grid-cols-2 gap-2 @2xl:grid-cols-4 @4xl:gap-4" aria-label="Filtered disclosure totals">
      {cards.map(({ label, value, icon: Icon }) => <div key={label}
        className="rounded-xl border border-brand-teal bg-linear-to-r from-brand-teal to-brand-deep px-3 py-2 text-white shadow-sm @lg:py-3 @4xl:px-5 @4xl:py-4">
        <dt className="flex items-center gap-2 text-xs font-medium @lg:text-sm"><Icon aria-hidden="true" className="size-4 text-brand-mint" />{label}</dt>
        <dd className="mt-1 text-lg font-semibold tracking-tight tabular-nums @4xl:text-2xl">{value.toLocaleString('en-PH')}</dd>
      </div>)}
    </dl>
    <section className={styles.panel} aria-labelledby="audit-history-heading">
      <div className={styles.heading}><div className={styles.title}><h2 id="audit-history-heading" className="text-lg font-semibold text-brand-deep">Access history</h2>
        <span className={styles.count}>{result.total.toLocaleString('en-PH')} records</span></div><AuditAccessTabs /></div>
      <AuditFilters />
      <div className={styles['table-zone']}>
      {result.data.length ? <Table>
        <TableHeader className="bg-linear-to-r from-brand-teal to-brand-deep text-brand-foreground [&_th]:font-semibold [&_th]:text-inherit"><TableRow className="hover:bg-transparent">
          <TableHead className="pl-4" scope="col" aria-sort={params.sort === 'oldest' ? 'ascending' : 'descending'}><AuditSort /></TableHead>
          <TableHead scope="col">Viewer</TableHead><TableHead scope="col">Employee</TableHead><TableHead scope="col">Activity</TableHead><TableHead scope="col">Access level</TableHead><TableHead scope="col"><span className="sr-only">Record details</span></TableHead>
        </TableRow></TableHeader>
        <TableBody>{result.data.map(record => <TableRow key={record.id} className="border-brand-teal/10 even:bg-brand-teal/3 focus-within:bg-brand-mint/15 hover:bg-brand-mint/15">
          <TableCell className={cn(styles.when, 'pl-4')}><time dateTime={record.accessedAt}>{auditClock(record.accessedAt)}</time><small>{auditDate(record.accessedAt)}</small></TableCell>
          <TableCell><div className={styles.viewer}><span aria-hidden="true" className={cn(styles['viewer-icon'], record.viewerRole === 'hr' && styles['viewer-hr'], record.viewerRole === 'team_lead' && styles['viewer-lead'])}><UserRound /></span>
            <div><strong>Viewer #{record.viewerId}</strong><small>{auditRoles[record.viewerRole] ?? record.viewerRole}</small></div></div></TableCell>
          <TableCell className="text-brand-deep tabular-nums"><span className="mr-1 text-xs text-muted-foreground">ID</span> {record.employeeId}</TableCell>
          <TableCell><span className={styles.activity}>{record.endpoint === 'GET /employees/:id' ? <UserRound aria-hidden="true" /> : <UsersRound aria-hidden="true" />}{auditActivities[record.endpoint] ?? record.endpoint}</span></TableCell>
          <TableCell><span className={cn(styles.access, record.accessLevel === 'FULL' && styles.full)}>{record.accessLevel === 'FULL' ? <Eye aria-hidden="true" /> : <ShieldHalf aria-hidden="true" />}{record.accessLevel === 'FULL' ? 'Full access' : 'Masked'}</span></TableCell>
          <TableCell className="pr-3 text-right"><AuditDetails record={record} /></TableCell>
        </TableRow>)}</TableBody>
      </Table> : <div className="px-5 py-12 text-center">
        <ClipboardList aria-hidden="true" className="mx-auto mb-3 size-8 text-brand-teal" />
        <h2 className="font-semibold text-brand-deep">{filtered ? 'No audit records match your filters.' : 'No audit records available.'}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{filtered ? 'Try different filters or reset them.' : 'Records appear when protected employee information is viewed.'}</p>
        {filtered && <Button asChild variant="outline" className="mt-4"><Link href="/audit-logs">Reset filters</Link></Button>}
      </div>}
      </div>
      <footer className={styles.footer}><p role="status" className="tabular-nums">{first.toLocaleString('en-PH')}–{last.toLocaleString('en-PH')} of {result.total.toLocaleString('en-PH')} records</p>
        {result.total > 0 && <AuditPageSize limit={result.limit} />}
        <AuditPagination page={result.page} pageCount={result.pageCount} />
      </footer>
    </section>
    <p className={styles.footnote}><ShieldCheck aria-hidden="true" />Personal field values are not stored in these records.</p>
  </section></AuditNavigation>;
}
