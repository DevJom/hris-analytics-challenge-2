import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Network, UserRoundCheck, UsersRound } from 'lucide-react';
import { SummaryCards } from '@/components/ui/summary-cards';
import { TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { DirectoryOptions, getDirectoryView, SortColumn } from '@/lib/employee-directory';
import { cn } from '@/lib/utils';
import { PageTitle } from '../page-title';
import { EmployeeNavigation } from './employee-navigation';
import styles from './directory.module.css';

export function DirectoryFrame({ children, summary, actions }: { children: ReactNode; summary?: ReactNode; actions?: ReactNode }) {
  return (
    <section aria-labelledby="employees-heading" className={cn(styles.directory, '@container flex max-h-full flex-col gap-(--directory-gap)')}>
      <EmployeeNavigation>
        <header className="flex shrink-0 items-start justify-between gap-3">
          <div className="min-w-0">
            <PageTitle id="employees-heading">Employees</PageTitle>
            <p className="mt-1 text-sm text-muted-foreground">Find employees and view their work profiles.</p>
          </div>
          {actions}
        </header>
        {summary}
        <div id="employee-results" className="flex min-h-0 scroll-mt-[calc(var(--bar-height)+1rem)] flex-col rounded-xl border bg-card px-3 py-(--directory-gap) shadow-sm @5xl:px-5">
          {children}
        </div>
      </EmployeeNavigation>
    </section>
  );
}

export function DirectorySummary({ metrics }: { metrics?: ReturnType<typeof getDirectoryView>['metrics'] }) {
  const loadingValue = (
    <span aria-hidden="true" className="flex h-[1lh] items-center">
      <span className="h-3 w-8 rounded-sm bg-white/25 motion-safe:animate-pulse" />
    </span>
  );
  return (
    <SummaryCards label="Employee directory totals"
      className="grid-cols-3 @max-sm:[&_div]:px-2 @max-sm:[&_dt]:gap-1.5 @max-[21rem]:[&_dt_svg]:hidden"
      cards={[
        { label: 'Employees', icon: UsersRound, value: metrics?.employees ?? loadingValue },
        { label: 'Active', icon: UserRoundCheck, value: metrics?.active ?? loadingValue },
        { label: 'No. of Teams', icon: Network, value: metrics?.teams ?? loadingValue },
      ]}
    />
  );
}

const sortableColumns: { column: SortColumn; label: string }[] = [
  { column: 'name', label: 'Employee' },
  { column: 'team', label: 'Team' },
  { column: 'position', label: 'Position' },
];

export function DirectoryTableHeader({ options = {}, loading = false }: { options?: DirectoryOptions; loading?: boolean }) {
  return (
    <TableHeader className="sticky top-0 z-10 bg-linear-to-r from-brand-teal to-brand-deep text-brand-foreground [&_th]:font-semibold [&_th]:text-inherit">
      <TableRow className="hover:bg-transparent">
        {sortableColumns.map(({ column, label }) => {
          const active = options.sort === column;
          const descending = options.order === 'desc';
          const Icon = !active ? ArrowUpDown : descending ? ArrowDown : ArrowUp;
          return (
            <TableHead
              key={column}
              scope="col"
              aria-sort={active ? (descending ? 'descending' : 'ascending') : undefined}
              className={column === 'name' ? 'pl-3 @2xl:pl-4' : 'hidden @2xl:table-cell'}
            >
              <button
                type="submit"
                disabled={loading}
                form="directory-filters"
                name="sort"
                value={column}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 hover:text-brand-mint focus-visible:outline-2 focus-visible:-outline-offset-2"
              >
                {label}
                <Icon aria-hidden="true" className={cn('size-3.5', active ? 'text-brand-mint' : 'opacity-70')} />
              </button>
            </TableHead>
          );
        })}
        <TableHead scope="col" className="hidden @4xl:table-cell">Work email</TableHead>
        <TableHead scope="col" className="hidden text-center @lg:table-cell">Status</TableHead>
        <TableHead scope="col"><span className="sr-only">Actions</span></TableHead>
      </TableRow>
    </TableHeader>
  );
}
