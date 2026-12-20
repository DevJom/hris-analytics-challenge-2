'use client';

import { useLayoutEffect, useOptimistic, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, CalendarDays, UserRoundCheck, Users } from 'lucide-react';
import {
  canViewMembers, canViewTeams, defaultGoalListFilters, filterGoalTeams, goalMetrics, goalMonthLabel, goalStatus, goalStatusLabel,
  goalsHref, personalGoalResults, selectedGoalTeam, summarizeGoals, validGoalMonth, visibleGoalTeams,
  type GoalDataState, type GoalFilters, type GoalTeam, type GoalViewer,
} from '@/lib/goals';
import { cn } from '@/lib/utils';
import { PageTitle } from '../page-title';
import { GoalBreakdownSection, GoalProgress, GoalSkeleton } from './goal-breakdown-section';
import { GoalMemberList } from './goal-member-list';
import { GoalListFilterBar } from './goal-list-filters';
import { GoalSummarySection } from './goal-summary-section';
import styles from './goals.module.css';

function TeamLead({ name, id }: { name: string; id?: string }) {
  return <span className={styles['team-lead']} id={id}>
    <UserRoundCheck aria-hidden="true" /> Team lead <strong>{name}</strong>
  </span>;
}

function GoalTeamCard({ team, index, onOpen }: { team: GoalTeam; index: number; onOpen: () => void }) {
  const counts = summarizeGoals(team.goals);
  const lead = team.members?.find(member => member.isTeamLead);
  const leadId = `goal-team-lead-${team.id}`;
  const initials = team.name.split(' ').filter(Boolean).slice(0, 2).map(part => part[0]).join('');
  return <button type="button" className={styles['team-card']} onClick={onOpen} aria-describedby={lead ? leadId : undefined}
    aria-label={`View ${team.name}: ${counts.on_track} of ${counts.total} goals on track`}>
    <span className={styles['team-card-heading']}><span className={cn(styles.avatar, styles['team-card-avatar'], styles[`tone-${index % 4}`])} aria-hidden="true">{initials}</span><span><strong>{team.name}</strong>{team.department && <span className={styles['team-department']}>{team.department}</span>}</span></span>
    {lead && <TeamLead id={leadId} name={lead.name} />}
    <span className={styles['team-card-body']}>
      {team.memberCount !== undefined && <span className={styles['team-card-members']}><Users aria-hidden="true" />{team.memberCount} team members</span>}
      <span className={styles['team-card-total']}><strong>{counts.on_track}</strong> / {counts.total} goals on track</span>
      <span className={styles['team-card-bar']}><GoalProgress goals={team.goals} compact /></span>
    </span>
    <span className={styles['quick-metrics']} aria-hidden="true">{team.goals.map(goal => <span key={goal.metric}><span>{goalMetrics.find(metric => metric.code === goal.metric)!.shortName}</span><span className={cn(styles['quick-status'], goalStatus(goal) === 'behind' && styles['quick-behind'])}>{goalStatusLabel(goal)}</span></span>)}</span>
    <span className={styles['team-card-footer']}><span>View team</span><ArrowRight aria-hidden="true" /></span>
  </button>;
}

export function GoalWorkspace({ viewer, initialFilters, result }: { viewer: GoalViewer; initialFilters: GoalFilters; result: GoalDataState }) {
  const router = useRouter();
  const [storedView, setView] = useState(initialFilters.view);
  const [teamId, setTeamId] = useState(initialFilters.teamId);
  const [teamFilters, setTeamFilters] = useState(defaultGoalListFilters);
  const [month, setOptimisticMonth] = useOptimistic(initialFilters.month);
  const [pending, startTransition] = useTransition();
  const root = useRef<HTMLDivElement>(null);
  const previousLayout = useRef<{ view: string; overview: number; results: number } | null>(null);
  const view = canViewTeams(viewer.role) ? storedView : 'self';
  const response = result.state === 'ready' && result.data.month === month ? result.data : null;
  const teams = response ? visibleGoalTeams(response, viewer.role) : [];
  const visibleTeams = filterGoalTeams(teams, teamFilters.query, teamFilters.status, teamFilters.sort);
  const selectedTeam = selectedGoalTeam(teams, teamId);
  const lead = view === 'team' && selectedTeam?.members?.find(member => member.isTeamLead);
  const ownGoals = response ? personalGoalResults(response, viewer) : [];
  const goals = view === 'self' ? ownGoals : selectedTeam?.goals ?? [];
  const state = result.state === 'ready' && !response ? 'error' : result.state;
  const filters = { month, view, teamId };

  useLayoutEffect(() => {
    const summary = root.current?.querySelector<HTMLElement>('[aria-labelledby="goal-summary-heading"]');
    const results = root.current?.querySelector<HTMLElement>('[data-goal-results]');
    if (!summary || !results) return;
    const next = { view, overview: summary.getBoundingClientRect().height, results: results.getBoundingClientRect().height };
    const previous = previousLayout.current;
    previousLayout.current = next;
    if (!previous || previous.view === view || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timing = { duration: 460, easing: 'cubic-bezier(.4,0,.2,1)' };
    for (const [element, from, to] of [[summary, previous.overview, next.overview], [results, previous.results, next.results]] as const) {
      element.style.overflow = 'clip';
      const animation = element.animate([{ height: `${from}px` }, { height: `${to}px` }], timing);
      animation.finished.then(() => element.style.removeProperty('overflow')).catch(() => {});
    }
    results.animate([{ opacity: .25, transform: 'translateY(4px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 420, easing: timing.easing });
  }, [view, result, month, selectedTeam?.id]);

  function updateView(next: 'self' | 'team') {
    if (next === 'team' && !canViewTeams(viewer.role)) return;
    setView(next);
    window.history.replaceState(null, '', goalsHref({ ...filters, view: next }));
  }

  function updateTeam(next: number | null) {
    if (next !== null && !teams.some(team => team.id === next)) return;
    setTeamId(next);
    window.history.replaceState(null, '', goalsHref({ ...filters, teamId: next }));
  }

  const months = result.state === 'ready' ? result.data.availableMonths : [];
  const emptyMonth = response && !months.includes(month) && !ownGoals.length && !teams.length;
  function updateMonth(value: string) {
    if (!validGoalMonth(value)) return;
    startTransition(() => {
      setOptimisticMonth(value);
      router.push(goalsHref({ ...filters, month: value }), { scroll: false });
    });
  }

  const controls = <div className={styles['view-controls']}>
    <label className={styles['select-field']}><CalendarDays aria-hidden="true" />
      <select id="goal-month-dropdown" name="month" value={month} aria-label="Month" disabled={!months.length}
        onChange={event => updateMonth(event.currentTarget.value)}>
        {!months.includes(month) && <option disabled value={month}>{goalMonthLabel(month)}</option>}
        {months.map(value => <option key={value} value={value}>{goalMonthLabel(value)}</option>)}
      </select>
    </label>
    {view === 'team' && selectedTeam && teams.length > 1 && <label className={styles['select-field']}><span className="sr-only">Team</span><Users aria-hidden="true" /><select id="goal-team-dropdown" aria-label="Team" value={selectedTeam.id} onChange={event => updateTeam(event.currentTarget.value ? Number(event.currentTarget.value) : null)}>
      <option value="">{response ? 'All teams' : 'Teams unavailable'}</option>{teams.map(team => <option key={team.id} value={team.id}>{team.name}</option>)}
    </select></label>}
    {canViewTeams(viewer.role) && <div className={styles['scope-switch']} data-view={view} role="group" aria-label="Goal view"><span className={styles['scope-thumb']} aria-hidden="true" />
      <button type="button" id="goal-self-view" aria-pressed={view === 'self'} onClick={() => updateView('self')}>My goals</button>
      <button type="button" id="goal-team-view" aria-pressed={view === 'team'} onClick={() => updateView('team')}>Team goals</button>
    </div>}
  </div>;

  const allTeams = view === 'team' && !selectedTeam;
  const title = view === 'self' ? 'Your monthly overview' : selectedTeam ? `${selectedTeam.name} overview` : 'Your teams at a glance';
  const description = view === 'self' ? `${viewer.name} · ${viewer.employeeNo}` : selectedTeam?.department || (response ? `${teams.length} teams · ${goalMonthLabel(month)}` : goalMonthLabel(month));

  return <div className={styles.goals} ref={root}>
    <header className={styles['page-heading']}>
      <div>
        <PageTitle>Goals</PageTitle>
        <p>Monthly targets. A clear view of where you stand.</p>
      </div>
      <span className={styles['page-month']}><CalendarDays aria-hidden="true" />{goalMonthLabel(month)}</span>
    </header>
    {view === 'team' && selectedTeam && teams.length > 1 && <div className={styles.breadcrumbs}><button type="button" className={styles['back-link']} onClick={() => updateTeam(null)}><ArrowLeft aria-hidden="true" />All teams</button><span>/</span><span>{selectedTeam.name}</span></div>}
    <GoalSummarySection title={title} description={description} identity={view === 'self' ? 'My goals' : selectedTeam?.name || 'Team goals'} initials={view === 'self' ? viewer.initials : undefined} goals={goals} teams={allTeams && response ? teams : undefined} controls={controls}
      team={view === 'team'}
      lead={lead && <TeamLead name={lead.name} />}
      notice={emptyMonth ? <div className={styles['month-notice']} role="status">
        No goals for {goalMonthLabel(month)}.
        {months.length > 0 && <button type="button" onClick={() => updateMonth(months[0])}>View {goalMonthLabel(months[0])} goals</button>}
      </div> : null} />
    <div data-goal-results className={styles['results-stack']}>
      {pending ? <GoalSkeleton /> : emptyMonth ? null : state !== 'ready' ? <GoalBreakdownSection goals={[]} title={view === 'self' ? 'My monthly goals' : 'Team goals'} subtitle={view === 'self' ? 'Your actual results, alongside the targets for this month.' : 'Monthly goals for your permitted teams.'} state={state} onRetry={() => startTransition(() => router.refresh())} />
        : view === 'self' ? <GoalBreakdownSection goals={ownGoals} title="My monthly goals" subtitle="Your actual results, alongside the targets for this month." />
          : selectedTeam ? <>
            <GoalBreakdownSection goals={selectedTeam.goals} title="Team goals" subtitle={`${selectedTeam.name} · ${goalMonthLabel(month)}`}
              team members={selectedTeam.members} />
            {canViewMembers(viewer.role) && selectedTeam.members && <GoalMemberList key={selectedTeam.id} members={selectedTeam.members} teamName={selectedTeam.name} />}
          </> : teams.length ? <section aria-labelledby="goal-teams-heading"><div className={cn(styles['section-heading'], styles['outside-heading'])}><div><h2 id="goal-teams-heading">Choose a team</h2><p>Open a team to review its goals{canViewMembers(viewer.role) ? ' and member results' : ''}.</p></div><span className={styles['section-count']} role="status">{teamFilters.query.trim() || teamFilters.status !== 'all' ? `${visibleTeams.length} of ${teams.length}` : teams.length} teams</span></div>
            <div className={styles['team-search']}><GoalListFilterBar id="goal-team-search" label="Search teams by name" value={teamFilters} onChange={setTeamFilters} controls="goal-team-results" /></div>
            <div id="goal-team-results" className={styles['team-grid']}>{visibleTeams.map((team, index) => <GoalTeamCard key={team.id} team={team} index={index} onOpen={() => updateTeam(team.id)} />)}</div>
            {!visibleTeams.length && <p className={cn(styles.panel, styles['search-empty'])}>No teams match your filters.</p>}
          </section>
            : <GoalBreakdownSection goals={[]} title="Team goals" />}
    </div>
    <p className="sr-only" aria-live="polite">Showing {view === 'self' ? 'your personal' : 'team'} goals for {goalMonthLabel(month)}.</p>
    <footer className={styles['page-footer']}><span>Kalinaw Support Services</span><span>Monthly results · Philippine time</span></footer>
  </div>;
}
