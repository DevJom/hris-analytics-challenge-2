'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useOptimistic, useRef } from 'react';
import { ArrowUpDown, Briefcase, ListFilter, LoaderCircle, Search, Users, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SearchableSelect } from '@/components/ui/searchable-select';
import {
  employeeDirectoryHref, employeeStatusLabel, nextSort, resolveSortColumn,
  type DirectoryOptions, type EmployeePageSize,
} from '@/lib/employee-directory';
import { cn } from '@/lib/utils';
import { useEmployeeNavigation } from './employee-navigation';

interface EmployeeSearchProps {
  search: string;
  pageSize: EmployeePageSize;
  options: DirectoryOptions;
  total?: number;
  teams: string[];
  positions: string[];
  statuses: string[];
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

export function EmployeeSearch({ search, pageSize, options, teams, positions, statuses, total }: EmployeeSearchProps) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const { active, navigate } = useEmployeeNavigation();
  const pending = active === 'filter';
  const loading = total === undefined;
  const [filters, setFilters] = useOptimistic(options);
  const sortIndex = sorts.findIndex((item) => item.sort === filters.sort && item.order === filters.order);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    // Restore URL state on navigation without overwriting a newer draft while typing.
    if (pending || timer.current !== undefined) return;
    if (input.current && input.current.value.trim() !== search) input.current.value = search;
  }, [search, pending]);

  function apply(changes: DirectoryOptions = {}) {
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

  const SearchIcon = pending ? LoaderCircle : Search;

  return (
    <form
      id="directory-filters"
      action="/employees"
      role="search"
      aria-label="Employee directory"
      aria-busy={loading || pending}
      inert={loading}
      className="grid shrink-0 grid-cols-2 gap-2 pb-(--directory-gap) @2xl:grid-cols-[minmax(0,1.65fr)_repeat(3,minmax(0,1fr))] @2xl:gap-x-3"
      onSubmit={(event) => {
        event.preventDefault();
        submit((event.nativeEvent as SubmitEvent).submitter);
      }}
    >
      {/* Make Enter search without triggering the first external sort button. */}
      <button hidden type="submit">Search</button>
      <div className="relative col-span-full min-w-0 @2xl:col-span-1">
        <SearchIcon aria-hidden="true" className={cn('pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-brand-teal', pending && 'motion-safe:animate-spin')} />
        <Input
          ref={input}
          type="search"
          name="search"
          defaultValue={search}
          placeholder="Search by name, ID, or email"
          aria-label="Search employees"
          autoComplete="off"
          spellCheck={false}
          className="peer h-11 rounded-lg pl-9 pr-11 placeholder-shown:pr-2 [&::-webkit-search-cancel-button]:hidden"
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
        icon={Users}
        onChange={(team) => apply({ team })}
      />
      <SearchableSelect
        name="position"
        label="Filter by position"
        allLabel="All positions"
        searchLabel="Search positions"
        choices={positions}
        value={filters.position ?? ''}
        icon={Briefcase}
        onChange={(position) => apply({ position })}
      />
      <SearchableSelect
        name="status"
        label="Filter by status"
        allLabel="All statuses"
        searchLabel="Search statuses"
        choices={statuses}
        value={filters.status ?? ''}
        icon={ListFilter}
        formatOption={employeeStatusLabel}
        onChange={(status) => apply({ status: status || undefined })}
      />
      <label className="relative flex min-w-0 items-center @2xl:hidden">
        <ArrowUpDown aria-hidden="true" className="pointer-events-none absolute left-3 size-4 text-brand-teal" />
        <select
          aria-label="Sort employees"
          value={sortIndex}
          onChange={(event) => {
            const { sort, order } = sorts[event.currentTarget.selectedIndex];
            apply({ sort, order });
          }}
          className="h-11 w-full cursor-pointer truncate rounded-lg border border-input bg-card pr-2 pl-9 text-sm focus-visible:outline-2 focus-visible:outline-ring"
        >
          {sorts.map(({ label }, index) => <option key={label} value={index}>{label}</option>)}
        </select>
      </label>
    </form>
  );
}
