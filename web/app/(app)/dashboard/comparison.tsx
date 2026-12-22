'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight, Search, UsersRound } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { activePercent, compareRows, display, type Metrics, type Report, type SortKey } from '@/lib/dashboard';
import { cn } from '@/lib/utils';

function reply(metrics: Metrics) {
  return metrics.avgReplySeconds === null ? '—' : display(metrics.avgReplySeconds) + ' s';
}

export function PersonDetails({ person }: { person: Report }) {
  const metrics = person.summary;
  return (
    <section className="rounded-xl border bg-card p-4 shadow-sm @lg:p-5">
      <h2 className="font-semibold text-brand-deep">Employee details</h2>
      <dl className="mt-4 grid grid-cols-2 gap-4 text-sm @2xl:grid-cols-4">
        {[
          ['Average reply time', metrics.avgReplySeconds === null ? 'No qualifying replies' : reply(metrics)],
          ['Worked days', display(metrics.workedDays)],
          ['Active per worked day', metrics.activeHoursPerWorkedDay === null ? 'No worked days' : display(metrics.activeHoursPerWorkedDay) + ' h'],
          ['Idle hours', display(metrics.idleHours) + ' h'],
        ].map(([label, value]) => (
          <div key={label}><dt className="text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-base font-semibold text-brand-deep tabular-nums">{value}</dd></div>
        ))}
      </dl>
    </section>
  );
}

const columns: { key: SortKey; label: string }[] = [
  { key: 'name', label: 'Team' },
  { key: 'messagesSent', label: 'Messages' },
  { key: 'avgReplySeconds', label: 'Avg. reply' },
  { key: 'activeHours', label: 'Active vs. idle' },
  { key: 'restrictedMessages', label: 'Restricted messages' },
  { key: 'restrictedAppMinutes', label: 'Restricted apps' },
];

export interface Selection {
  id: number;
  search: string;
  sort: SortKey;
  descending: boolean;
}

export function Comparison({ rows, members, restore, onOpen }: {
  rows: Report[];
  members: boolean;
  restore?: Selection;
  onOpen: (selection: Selection) => void;
}) {
  const [search, setSearch] = useState(restore?.search ?? '');
  const [sort, setSort] = useState<SortKey>(restore?.sort ?? 'messagesSent');
  const [descending, setDescending] = useState(restore?.descending ?? true);
  const previousRow = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const button = previousRow.current;
    if (!button) return;
    button.focus({ preventScroll: true });
    button.scrollIntoView({ block: 'center' });
  }, []);
  const results = compareRows(rows, search, sort, descending);
  const noun = members ? 'employee' : 'team';
  const heading = members ? 'Team members' : 'Team performance';
  const label = (key: SortKey, text: string) => key === 'name' && members ? 'Employee' : text;
  const unit = members ? '' : ' / member';

  return (
    <section aria-label={heading} className="min-w-0 rounded-xl border bg-card p-3 shadow-sm @lg:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-semibold text-brand-deep">
            {heading} <span className="rounded-md bg-brand-mint/30 px-2 py-0.5 text-xs">{results.length}</span>
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
              {members ? 'Select an employee to view their activity.' : 'Select a team to compare its members. Restricted activity is per member.'}
          </p>
        </div>
        <div className="relative w-full @2xl:w-64">
          <Search aria-hidden className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-brand-teal" />
          <Input type="search" className="h-10 rounded-lg pl-9" value={search} onChange={e => setSearch(e.target.value)}
            aria-label={'Search ' + noun + 's'} placeholder={'Search ' + noun + 's'} />
        </div>
      </div>
      <div className="mb-3 flex items-center gap-2 text-sm @4xl:hidden">
        <select aria-label="Sort by" className="h-10 min-w-0 grow rounded-lg border bg-card px-2"
          value={sort} onChange={e => setSort(e.target.value as SortKey)}>
          {columns.map(c => <option key={c.key} value={c.key}>{label(c.key, c.label)}</option>)}
        </select>
        <button type="button" className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg border text-brand-teal"
          onClick={() => setDescending(!descending)} aria-label={descending ? 'Sort ascending' : 'Sort descending'}>
          {descending ? <ArrowDown size={16} /> : <ArrowUp size={16} />}
        </button>
      </div>
      <div className="overflow-hidden rounded-lg">
        <table className="block w-full text-sm @4xl:table">
          <caption className="sr-only">{heading} by activity. Active vs. idle sorts by active hours.</caption>
          <thead className="hidden bg-linear-to-r from-brand-teal to-brand-deep text-xs text-brand-foreground @4xl:table-header-group @6xl:text-sm">
            <tr>
              {columns.map(({ key, label: text }) => {
                const Icon = sort === key ? (descending ? ArrowDown : ArrowUp) : ArrowUpDown;
                return (
                  <th key={key} aria-sort={sort === key ? descending ? 'descending' : 'ascending' : undefined} scope="col"
                    className="px-2 py-2 first:pl-4 last:pr-9 @6xl:px-3">
                    <button className={cn('flex min-h-8 w-full cursor-pointer items-center justify-end gap-1 text-right font-semibold hover:underline',
                      key === 'name' && 'justify-start text-left')}
                      title={key === 'activeHours' ? 'Sort by active hours' : undefined}
                      onClick={() => { setDescending(key === sort ? !descending : key !== 'name'); setSort(key); }}>
                      {label(key, text)}<Icon aria-hidden className={cn('size-3.5 shrink-0', key !== sort && 'opacity-65')} />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="grid gap-3 @xl:grid-cols-2 @4xl:table-row-group">
            {results.map(row => {
              const open = () => onOpen({ id: row.id, search, sort, descending });
              const m = row.summary;
              const percent = activePercent(m);
              const count = m.members + (m.members === 1 ? ' member' : ' members');
              const values = [
                display(m.messagesSent), reply(m), null,
                display(m.restrictedMessages), display(m.restrictedAppMinutes) + ' min',
              ];
              return (
                <tr key={row.id} onClick={open}
                  className="group grid cursor-pointer gap-2 rounded-xl border p-3 text-brand-deep hover:bg-accent focus-within:bg-accent @4xl:table-row @4xl:border-x-0 @4xl:border-t-0 @4xl:p-0 @4xl:last:border-b-0 @4xl:even:bg-muted/45 @4xl:even:hover:bg-accent">
                  <th scope="row" className="border-b pb-2 text-left font-medium @4xl:border-0 @4xl:px-4 @4xl:py-3">
                    <button type="button" ref={restore?.id === row.id ? previousRow : undefined}
                      onClick={event => { event.stopPropagation(); open(); }}
                      className="flex w-full cursor-pointer items-center gap-2 text-left outline-offset-2 group-hover:text-primary"
                      aria-label={'View ' + row.name}>
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-mint/30 text-xs font-semibold text-brand-teal">
                        {members ? row.name.split(' ').slice(0, 2).map(n => n[0]).join('') : <UsersRound className="size-4" />}
                      </span>
                      <span className="wrap-anywhere">{row.name}
                        {!members && <span className="block text-xs font-normal text-muted-foreground">{count}</span>}
                      </span>
                      <ChevronRight aria-hidden className="ml-auto size-4 shrink-0 @4xl:hidden" />
                    </button>
                  </th>
                  {values.map((value, i) => (
                    <td key={i} className="relative flex items-center justify-between gap-2 text-right text-xs tabular-nums last:pr-0 @4xl:table-cell @4xl:px-2 @4xl:py-2 @4xl:last:pr-9 @6xl:px-3 @6xl:text-sm">
                      <span className="text-left text-muted-foreground @4xl:hidden">{columns[i + 1].label}{i >= 3 && unit}</span>
                      {value ?? (
                        <div className="ml-auto min-w-24 text-xs">
                          <div className="flex justify-end gap-1 whitespace-nowrap">
                            <span>{display(m.activeHours)} h</span><span className="text-muted-foreground">/ {display(m.idleHours)} h</span>
                          </div>
                          <div className={cn('mt-1.5 h-1.5 overflow-hidden rounded-full', percent === null ? 'bg-secondary' : 'bg-[#8ee5d5]')}>
                            <div className="h-full bg-[#11756f]" style={{ width: (percent ?? 0) + '%' }} />
                          </div>
                        </div>
                      )}
                      {i === 4 && <ChevronRight aria-hidden className="absolute top-1/2 right-3 hidden size-4 -translate-y-1/2 text-brand-teal @4xl:block" />}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!results.length && <div role="status" className="py-8 text-center text-sm">
        No matching {noun}s. <button className="cursor-pointer font-semibold text-primary underline" onClick={() => setSearch('')}>Clear search</button>
      </div>}
      <p className="mt-3 text-xs text-muted-foreground">
        A dash means there were no qualifying replies.
      </p>
    </section>
  );
}
