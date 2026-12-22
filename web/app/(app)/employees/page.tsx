import Link from 'next/link';
import { UserRoundSearch } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableCaption, TableCell, TableRow } from '@/components/ui/table';
import { getViewer, pageData } from '@/lib/page-data';
import {
  employeeDirectoryHref, employeeStatusLabel, getDirectoryView,
  type DirectoryEmployee, type DirectoryMember, type DirectoryParams,
} from '@/lib/employee-directory';
import { fullName, initials } from '@/lib/format';
import { cn } from '@/lib/utils';
import { LoadFailure } from '../load-failure';
import { EmployeeActions } from './employee-actions';
import { EmployeeExportButton } from './employee-export-button';
import { EmployeePageSizeControl } from './employee-page-size';
import { EmployeePagination } from './employee-pagination';
import { EmployeeSearch } from './employee-search';
import { DirectoryFrame, DirectorySummary, DirectoryTableHeader } from './directory-layout';
import { EmployeeRows } from './employee-navigation';

const avatarColors = [
  'bg-emerald-100 text-emerald-800', 'bg-cyan-100 text-cyan-800',
  'bg-amber-100 text-amber-800', 'bg-violet-100 text-violet-800',
  'bg-sky-100 text-sky-800', 'bg-orange-100 text-orange-800',
  'bg-indigo-100 text-indigo-800', 'bg-rose-100 text-rose-800',
];

function Avatar({ employee, compact = false }: { employee: DirectoryEmployee; compact?: boolean }) {
  // Use the employee number so sorting and filtering never change the color.
  const index = Array.from(employee.employeeNo).reduce((hash, char) =>
    (hash * 31 + char.charCodeAt(0)) % avatarColors.length, 0);

  return (
    <span aria-hidden="true" className={cn(
      'grid shrink-0 place-items-center rounded-full',
      compact ? 'size-8 text-[11px] font-medium' : 'size-9 text-[13px] font-semibold',
      avatarColors[index],
    )}>
      {initials(employee)}
    </span>
  );
}

function Status({ status }: { status: string }) {
  const label = employeeStatusLabel(status);
  return (
    <Badge variant="outline" className={cn(
      'gap-1.5 rounded-full px-2.5 py-0.5 font-medium',
      label === 'Active'
        ? 'border-brand-mint/70 bg-brand-mint/25 text-brand-teal'
        : 'border-slate-200 bg-slate-50 text-slate-600',
    )}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {label}
    </Badge>
  );
}

function EmployeeRow({ employee }: { employee: DirectoryMember }) {
  const name = fullName(employee);
  return (
    <TableRow className="border-brand-teal/10 even:bg-brand-teal/3 hover:bg-brand-mint/15">
      <th scope="row" className="w-full p-2 text-left align-middle font-normal @2xl:w-[38%] @2xl:pl-4 @4xl:w-auto">
        <div className="flex items-center gap-2.5">
          <Avatar employee={employee} compact />
          <div className="min-w-0 wrap-anywhere">
            <p className="text-sm font-medium text-brand-deep">{name}</p>
            <div className="mt-px flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
              {employee.employeeNo}
              <span className="@lg:hidden"><Status status={employee.status} /></span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground @2xl:hidden">{employee.position.title} &middot; {employee.team.name}</p>
            <p className="mt-1 text-xs text-muted-foreground @4xl:hidden">{employee.workEmail}</p>
          </div>
        </div>
      </th>
      <TableCell className="hidden whitespace-normal @2xl:table-cell">{employee.team.name}</TableCell>
      <TableCell className="hidden whitespace-normal @2xl:table-cell">{employee.position.title}</TableCell>
      <TableCell className="hidden wrap-anywhere whitespace-normal text-muted-foreground @4xl:table-cell">{employee.workEmail}</TableCell>
      <TableCell className="hidden text-center @lg:table-cell"><Status status={employee.status} /></TableCell>
      <TableCell className="w-10 p-0 text-right @2xl:pr-2">
        <EmployeeActions employeeId={employee.id} name={name} email={employee.workEmail}>
          <div className="space-y-5 wrap-anywhere">
            <div className="flex items-center gap-3">
              <Avatar employee={employee} />
              <div>
                <h3 className="text-lg font-semibold text-brand-deep">{name}</h3>
                <p className="text-muted-foreground">{employee.employeeNo}</p>
              </div>
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-3 border-t pt-4 [&_dt]:text-muted-foreground">
              <dt>Team</dt><dd>{employee.team.name}</dd>
              <dt>Position</dt><dd>{employee.position.title}</dd>
              <dt>Work email</dt>
              <dd><a className="text-primary underline underline-offset-2" href={`mailto:${employee.workEmail}`}>{employee.workEmail}</a></dd>
              <dt>Status</dt><dd><Status status={employee.status} /></dd>
            </dl>
          </div>
        </EmployeeActions>
      </TableCell>
    </TableRow>
  );
}

export default async function EmployeesPage({ searchParams }: { searchParams: Promise<DirectoryParams> }) {
  const [directory, viewer] = await Promise.all([
    pageData<{ data: DirectoryMember[] }>('/employees?includePersonalInfo=false'),
    getViewer(),
  ]);
  if (!viewer?.role || !Array.isArray(directory?.data)) {
    return <DirectoryFrame><LoadFailure /></DirectoryFrame>;
  }

  const { data, total, page, pageCount, pageSize, first, last, search, options, teams, positions, statuses, metrics } =
    getDirectoryView(directory.data, await searchParams);
  const filtered = search || options.team || options.position || options.status;
  const canExport = viewer.role === 'admin' || viewer.role === 'hr';

  return (
    <DirectoryFrame summary={<DirectorySummary metrics={metrics} />} actions={canExport && (
      <EmployeeExportButton key={employeeDirectoryHref(search, 1, undefined, options)} search={search} options={options} total={total} />
    )}>
      <EmployeeSearch
        search={search} pageSize={pageSize} options={options} teams={teams} positions={positions} statuses={statuses} total={total}
      />
      {total === 0 ? (
        <div className="flex flex-col items-center px-5 py-4 text-center [@media(min-height:45rem)]:py-14">
          <div className="mb-4 grid size-12 place-items-center rounded-xl bg-brand-mint/20 text-brand-teal">
            <UserRoundSearch aria-hidden="true" className="size-5" />
          </div>
          <h2 className="font-semibold">{filtered ? 'No matching employees' : 'No employees yet'}</h2>
          {filtered && (
            <>
              <p className="mt-1 text-sm text-muted-foreground">Try a different search or change the filters.</p>
              <Button asChild variant="outline" className="mt-5 h-11">
                <Link href={employeeDirectoryHref('', 1, pageSize)} scroll={false}>Show all employees</Link>
              </Button>
            </>
          )}
        </div>
      ) : (
        <Table key={employeeDirectoryHref(search, page, pageSize, options)} className="text-[13px] leading-5 [&_thead]:text-sm">
          <TableCaption className="sr-only">Employee directory</TableCaption>
          <DirectoryTableHeader options={options} />
          <EmployeeRows count={data.length}>
            {data.map((employee) => <EmployeeRow key={employee.employeeNo} employee={employee} />)}
          </EmployeeRows>
        </Table>
      )}

      <footer className={total ? 'mt-2 flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-t pt-2 text-brand-deep' : 'sr-only'}>
        <p role="status" className="text-sm tabular-nums">
          {total ? <>{first}&ndash;{last} of {total} {total === 1 ? 'employee' : 'employees'}</>
            : (filtered ? 'No matching employees' : 'No employees yet')}
        </p>
        {total > 0 && <EmployeePageSizeControl search={search} pageSize={pageSize} options={options} />}
        <EmployeePagination search={search} page={page} pageCount={pageCount} pageSize={pageSize} options={options} />
      </footer>
    </DirectoryFrame>
  );
}
