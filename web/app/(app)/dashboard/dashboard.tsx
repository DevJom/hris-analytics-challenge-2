'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CalendarX2, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { activityTotals, bucketFor, dashboardPath, defaultRange, type DashboardRange, type Team } from '@/lib/dashboard';
import { LoadFailure } from '../load-failure';
import { PageTitle } from '../page-title';
import { Summary, TimeBreakdown, Trends } from './charts';
import { Comparison, PersonDetails, type Selection } from './comparison';
import { DatePicker } from './date-picker';
import DashboardLoading from './loading';
import styles from './dashboard.module.css';

interface Props {
  teams: Team[] | null;
  role: string;
  range: DashboardRange;
}

interface View {
  team?: Selection;
  person?: Selection;
  restore?: Selection;
}

export function Dashboard({ teams, role, range }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [department, setDepartment] = useState('');
  const [view, setView] = useState<View>({});
  const title = useRef<HTMLHeadingElement>(null);
  const personal = role === 'employee';
  const departments = [...new Set(teams?.map(t => t.department.name))].sort();
  const visible = (teams ?? []).filter(t => !department || t.department.name === department);
  const team = visible.find(t => t.id === view.team?.id);
  const people = visible.flatMap(t => t.people);
  const person = personal ? people[0] : team?.people.find(p => p.id === view.person?.id);
  const { totals, trend } = activityTotals(person ? [person] : team ? team.people : people);
  const teamCount = visible.length + (visible.length === 1 ? ' team' : ' teams');
  const headcount = team?.people.length ?? people.length;
  const employeeCount = headcount + (headcount === 1 ? ' employee' : ' employees');
  const overview = role === 'team_lead' ? 'Teams you lead' : 'Team performance';
  const subtitle = personal ? ['My performance', visible[0]?.name]
    : team ? [person && team.name, team.department.name, !person && employeeCount]
    : [overview, teams && teamCount, teams && employeeCount];
  const detail = !personal && team;
  const backLabel = 'Back to ' + (person && team ? team.name : 'Dashboard');
  const rangeKey = range.from + range.to;

  function open(next: View = {}) {
    setView(next);
    title.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }

  function changeDates(next: DashboardRange) {
    if (!pending && next.from === range.from && next.to === range.to) return;
    if (view.restore) setView({ team: view.team, person: view.person });
    startTransition(() => router.push(dashboardPath(next), { scroll: false }));
  }

  return (
    <section aria-label="Dashboard" aria-busy={pending}
      className={styles.dashboard + ' @container flex min-w-0 flex-col gap-4 @5xl:gap-5'}>
      <header className="flex flex-col gap-3 @min-[45rem]:flex-row @min-[45rem]:items-center @min-[45rem]:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          {detail && (
            <Button type="button" size="icon" aria-label={backLabel} title={backLabel}
              onClick={() => setView(person ? { team: view.team, restore: view.person } : { restore: view.team })}
              className="size-11 cursor-pointer rounded-full bg-brand-teal text-white hover:bg-brand-deep">
              <ArrowLeft aria-hidden className="size-5" />
            </Button>
          )}
          <div className="min-w-0 wrap-anywhere">
            <PageTitle ref={title} tabIndex={-1} className="outline-none">
              {detail ? person?.name ?? detail.name : 'Dashboard'}
            </PageTitle>
            <p className="mt-1 text-sm text-muted-foreground">{subtitle.filter(Boolean).join(' · ')}</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col gap-2.5 @lg:flex-row @lg:items-end">
          <div className="min-w-0 @lg:w-56 @4xl:w-64">
            <div className="mb-1 text-xs font-semibold text-muted-foreground">Date range</div>
            <DatePicker range={range} onApply={changeDates} />
          </div>
          {!personal && (departments.length > 1 || department) && (
            <div className="min-w-0 @lg:w-48 @4xl:w-56">
              <div className="mb-1 text-xs font-semibold text-muted-foreground">Department</div>
              <SearchableSelect name="department" label="Department" searchLabel="Search departments"
                allLabel="All departments" choices={departments} value={department}
                onChange={value => { setDepartment(value); open(); }} />
            </div>
          )}
        </div>
      </header>
      {pending ? <div><div className="mb-2 flex items-center gap-2 text-sm text-brand-teal">
        <LoaderCircle className="size-4 motion-safe:animate-spin" />Updating dashboard</div><DashboardLoading /></div>
      : !teams ? <div className="rounded-xl border bg-card"><LoadFailure /></div>
      : !people.length ? (
        <div role="status" className="rounded-xl border bg-card px-4 py-16 text-center shadow-sm">
          <CalendarX2 aria-hidden className="mx-auto mb-3 size-8 text-brand-teal" />
          <h2 className="font-semibold text-brand-deep">No activity data for this selection</h2>
          <p className="mt-1 text-sm text-muted-foreground">Try another date range{department && ' or department'}.</p>
          <Button className="mt-5 cursor-pointer bg-brand-teal hover:bg-brand-deep"
            onClick={() => { setDepartment(''); changeDates(defaultRange); open(); }}>Reset filters</Button>
        </div>
      ) : (
        <>
          <Summary totals={totals} />
          <div className="grid gap-4 @min-[45rem]:grid-cols-[minmax(0,2fr)_minmax(17rem,1fr)] @5xl:gap-5">
            <Trends trend={trend} monthly={bucketFor(range) === 'month'} />
            <TimeBreakdown totals={totals} />
          </div>
          {person ? <PersonDetails person={person} /> :
            <Comparison key={rangeKey + ':' + department + ':' + team?.id} members={!!team} restore={view.restore}
              rows={team ? team.people : visible}
              onOpen={selection => open(team ? { team: view.team, person: selection } : { team: selection })} />}
        </>
      )}
    </section>
  );
}
