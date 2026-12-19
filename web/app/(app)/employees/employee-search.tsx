'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useOptimistic, useRef, useState, useTransition } from 'react';
import { ArrowUpDown, Download, LoaderCircle, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SearchableSelect } from '@/components/ui/searchable-select';
import {
  employeeDirectoryHref, nextSort, resolveSortColumn,
  type DirectoryOptions, type EmployeePageSize,
} from '@/lib/employee-directory';
import { exportEmployees } from './export';
import { Skeleton } from './employee-skeleton';
import { useEmployeeNavigation } from './employee-navigation';
import styles from './directory.module.css';

interface EmployeeSearchProps {
  search: string;
  pageSize: EmployeePageSize;
  options: DirectoryOptions;
  counts?: { all: number; active: number; resigned: number };
  canExport: boolean;
  teams: string[];
  positions: string[];
}

const sorts = [
  { label: 'Employee ID', sort: undefined, order: 'asc' },
  { label: 'Name A–Z', sort: 'name', order: 'asc' },
  { label: 'Name Z–A', sort: 'name', order: 'desc' },
  { label: 'Team A–Z', sort: 'team', order: 'asc' },
  { label: 'Team Z–A', sort: 'team', order: 'desc' },
  { label: 'Position A–Z', sort: 'position', order: 'asc' },
  { label: 'Position Z–A', sort: 'position', order: 'desc' },
] as const;

export function EmployeeSearch({ search, pageSize, options, teams, positions, counts, canExport }: EmployeeSearchProps) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const { active, navigate } = useEmployeeNavigation();
  const pending = active === 'filter';
  const [exporting, startExport] = useTransition();
  const [exportError, setExportError] = useState('');
  const [filters, setFilters] = useOptimistic(options);
  const sortIndex = sorts.findIndex((item) => item.sort === filters.sort && item.order === filters.order);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    // Restore URL state on navigation without overwriting a newer draft while typing.
    if (pending || timer.current !== undefined) return;
    if (input.current && input.current.value.trim() !== search) input.current.value = search;
  }, [search, pending]);

  function apply(changes: DirectoryOptions = {}) {
    setExportError('');
    window.clearTimeout(timer.current);
    timer.current = undefined;
    const next = { ...filters, ...changes };
    const href = employeeDirectoryHref(input.current?.value.trim() ?? '', 1, pageSize, next);
    navigate('filter', () => {
      setFilters(next);
      router.replace(href, { scroll: false });
    });
  }

  function clear() {
    if (!input.current) return;
    input.current.value = '';
    input.current.focus();
    apply();
  }

  function submit(submitter: HTMLElement | null) {
    // Column buttons submit the live form, including any text still waiting on the debounce.
    const column = submitter instanceof HTMLButtonElement ? resolveSortColumn(submitter.value) : undefined;
    apply(column ? nextSort(filters, column) : {});
  }

  function downloadCsv() {
    setExportError('');
    startExport(async () => {
      try {
        const result = await exportEmployees(input.current?.value.trim() ?? search, filters);
        if (result.csv === undefined) {
          setExportError(result.error);
          return;
        }
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([result.csv], { type: 'text/csv;charset=utf-8' }));
        link.download = 'employees.csv';
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      } catch {
        setExportError('Could not download the CSV. Please try again.');
      }
    });
  }

  const SearchIcon = pending ? LoaderCircle : Search;

  return (
    <form
      id="directory-filters"
      action="/employees"
      role="search"
      aria-label="Employee directory"
      aria-busy={!counts || pending}
      inert={!counts}
      className="grid shrink-0 grid-cols-2 gap-x-2 gap-y-(--directory-gap) pb-(--directory-gap) @2xl:grid-cols-[2fr_1fr_1.1fr] @2xl:gap-x-3"
      onSubmit={(event) => {
        event.preventDefault();
        submit((event.nativeEvent as SubmitEvent).submitter);
      }}
    >
      {/* Make Enter search without triggering the first external sort button. */}
      <button hidden type="submit">Search</button>
      <div className={`${styles.toolbar} col-span-full flex items-center gap-2 border-b`}>
        <fieldset className="flex min-w-0 flex-1 justify-between @lg:justify-start @lg:gap-5">
          <legend className="sr-only">Employment status</legend>
          {(['all', 'active', 'resigned'] as const).map((status) => (
            <label
              key={status}
              className="group flex min-h-11 cursor-pointer items-center gap-1 border-b-2 border-transparent px-0.5 text-xs font-medium text-muted-foreground hover:text-primary has-checked:border-primary has-checked:font-semibold has-checked:text-primary has-focus-visible:outline-2 has-focus-visible:outline-ring @sm:gap-2 @sm:px-2 @sm:text-sm"
            >
              <input
                type="radio"
                name="status"
                value={status}
                checked={(filters.status ?? 'all') === status}
                onChange={() => apply({ status: status === 'all' ? undefined : status })}
                className="sr-only"
              />
              {status === 'all' ? <span>All<span className="@max-sm:sr-only"> employees</span></span>
                : status === 'active' ? 'Active' : 'Resigned'}
              {counts ? (
                <span className="rounded-full bg-muted px-1.5 py-0.5 text-xs tabular-nums group-has-checked:bg-brand-mint/35 group-has-checked:text-brand-ink">
                  {counts[status]}
                </span>
              ) : <Skeleton className="h-5 w-6 rounded-full" />}
            </label>
          ))}
        </fieldset>
        {canExport && counts && (
          <Button
            type="button"
            size="lg"
            onClick={downloadCsv}
            disabled={pending || exporting || counts[filters.status ?? 'all'] === 0}
            aria-busy={exporting}
            aria-label="Export employees as CSV"
            title="Export all matching employees as CSV"
            className="w-10 cursor-pointer rounded-lg bg-brand-teal font-semibold text-white hover:bg-brand-deep @xl:w-auto"
          >
            {exporting ? <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" /> : <Download aria-hidden="true" />}
            <span className="hidden @xl:inline">Export</span>
          </Button>
        )}
      </div>
      <div className="relative col-span-2 @2xl:col-span-1">
        <SearchIcon aria-hidden="true" className={`pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-brand-teal ${pending ? 'motion-safe:animate-spin' : ''}`} />
        <Input
          ref={input}
          type="search"
          name="search"
          defaultValue={search}
          placeholder="Search by name, ID, or email"
          aria-label="Search employees"
          autoComplete="off"
          spellCheck={false}
          className="peer h-11 rounded-lg pl-10 pr-11 placeholder-shown:pr-2 [&::-webkit-search-cancel-button]:hidden"
          onChange={(event) => {
            window.clearTimeout(timer.current);
            if (!event.currentTarget.value) apply();
            else timer.current = window.setTimeout(apply, 250);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && event.currentTarget.value) {
              event.preventDefault();
              clear();
            }
          }}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Clear search"
          className="absolute inset-y-0 right-0 size-11 text-muted-foreground peer-placeholder-shown:invisible"
          onClick={clear}
        >
          <X aria-hidden="true" />
        </Button>
      </div>
      <SearchableSelect
        name="team"
        label="Filter by team"
        allLabel="All teams"
        searchLabel="Search teams"
        choices={teams}
        value={filters.team ?? ''}
        onChange={(team) => apply({ team })}
      />
      <SearchableSelect
        name="position"
        label="Filter by position"
        allLabel="All positions"
        searchLabel="Search positions"
        choices={positions}
        value={filters.position ?? ''}
        onChange={(position) => apply({ position })}
      />
      <label className="relative col-span-2 flex items-center @2xl:hidden">
        <ArrowUpDown aria-hidden="true" className="pointer-events-none absolute left-3 size-4" />
        <select
          aria-label="Sort employees"
          value={sortIndex}
          onChange={(event) => {
            const { sort, order } = sorts[event.currentTarget.selectedIndex];
            apply({ sort, order });
          }}
          className="h-10 w-full cursor-pointer rounded-lg border border-input bg-card pr-2 pl-9 text-sm focus-visible:outline-2 focus-visible:outline-ring"
        >
          {sorts.map(({ label }, index) => <option key={label} value={index}>Sort by {label}</option>)}
        </select>
      </label>
      {exportError && <p role="alert" className="col-span-full text-sm text-destructive">{exportError}</p>}
    </form>
  );
}
