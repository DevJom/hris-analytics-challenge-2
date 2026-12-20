import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  canViewMembers, goalContext, goalMetrics, goalMonthLabel, goalStatusLabel, goalTarget, goalValue,
  goalsHref, isGoalRole, manilaGoalMonth, parseGoalFilters, personalGoalResults, selectedGoalTeam,
  summarizeGoals, validGoalMonth, visibleGoalTeams,
  type GoalResult, type GoalsResponse, type GoalViewer,
} from '../lib/goals';
import { GoalBreakdownSection, GoalSkeleton } from '../app/(app)/goals/goal-breakdown-section';

const viewer: GoalViewer = { employeeNo: 'SYN-001', name: 'Sample Agent', initials: 'SA', role: 'employee' };
const attendance: GoalResult = { metric: 'attendance_rate', actual: 95, target: 95, status: 'on_track', attendance: { workedDays: 19, expectedDays: 20 } };
const late: GoalResult = { metric: 'late_days', actual: 3, target: 2, status: 'behind' };
const missing: GoalResult = { metric: 'avg_reply_time', actual: null, target: 120, status: 'no_data' };
const data: GoalsResponse = {
  month: '2026-11',
  availableMonths: ['2026-11'],
  personal: { employeeNo: 'SYN-001', name: 'Sample Agent', goals: [attendance, late, missing] },
  teams: [
    { id: 10, name: 'Synthetic Team A', goals: [attendance], members: [{ employeeNo: 'SYN-002', name: 'Sample Coworker', goals: [late] }] },
    { id: 20, name: 'Synthetic Team B', goals: [late] },
  ],
};

describe('Goals frontend', () => {
  it('labels all seven metrics with the documented units and directions', () => {
    expect(goalMetrics.map(metric => [metric.code, metric.unit, metric.higherIsBetter])).toEqual([
      ['attendance_rate', '%', true], ['late_days', 'days', false], ['avg_reply_time', 'sec', false],
      ['active_hours', 'hrs / day', true], ['restricted_messages', 'messages', false],
      ['restricted_app_minutes', 'min', false], ['approved_overtime_hours', 'hrs', false],
    ]);
  });

  it('uses Manila calendar months at the UTC date boundary', () => {
    expect(manilaGoalMonth(new Date('2026-06-30T15:59:59Z'))).toBe('2026-06');
    expect(manilaGoalMonth(new Date('2026-06-30T16:00:00Z'))).toBe('2026-07');
  });

  it('accepts calendar months and rejects invalid or incomplete dates', () => {
    expect(validGoalMonth('2026-02')).toBe(true);
    for (const value of ['2026-00', '2026-13', '2026-2', '0000-01', '2026-02-01', 'unknown']) expect(validGoalMonth(value)).toBe(false);
    expect(goalMonthLabel('2026-11')).toBe('November 2026');
    expect(goalMonthLabel('invalid')).toBe('Selected month');
  });

  it('falls back on invalid/repeated query values and unsafe team identifiers', () => {
    expect(parseGoalFilters({ month: ['2026-10'], team: '9007199254740992', view: 'other' }, 'hr', '2026-11'))
      .toEqual({ month: '2026-11', view: 'self', teamId: null });
    expect(parseGoalFilters({ team: '-1' }, 'hr', '2026-11').teamId).toBeNull();
  });

  it('prevents an employee query from selecting a team view or another team', () => {
    expect(parseGoalFilters({ month: '2026-10', view: 'team', team: '20' }, 'employee', '2026-11'))
      .toEqual({ month: '2026-10', view: 'self', teamId: null });
    expect(visibleGoalTeams(data, 'employee')).toEqual([]);
  });

  it('recognizes only the four established roles', () => {
    expect(['employee', 'team_lead', 'hr', 'admin'].every(isGoalRole)).toBe(true);
    expect(isGoalRole('manager')).toBe(false);
  });

  it('preserves month and the last team when forming personal/team navigation URLs', () => {
    expect(goalsHref({ month: '2026-10', view: 'team', teamId: 20 })).toBe('/goals?month=2026-10&view=team&team=20');
    expect(goalsHref({ month: '2026-10', view: 'self', teamId: 20 })).toBe('/goals?month=2026-10&team=20');
    expect(goalsHref({ month: '2026-10', view: 'team', teamId: null })).toBe('/goals?month=2026-10&view=team');
  });

  it('does not show a mismatched personal record', () => {
    expect(personalGoalResults(data, viewer)).toEqual([attendance, late, missing]);
    expect(personalGoalResults(data, { ...viewer, employeeNo: 'SYN-OTHER' })).toEqual([]);
  });

  it('limits team selection to the list supplied by the server, including multi-team leads', () => {
    const permitted = visibleGoalTeams(data, 'team_lead');
    expect(selectedGoalTeam(permitted, 999)).toBeUndefined();
    expect(selectedGoalTeam(permitted, 20)?.name).toBe('Synthetic Team B');
    expect(selectedGoalTeam(permitted, null)).toBeUndefined();
    expect(selectedGoalTeam([permitted[0]], null)?.id).toBe(10);
  });

  it('removes member details from the proposed Admin view without mutating source data', () => {
    expect(canViewMembers('admin')).toBe(false);
    expect(visibleGoalTeams(data, 'admin')[0].members).toBeUndefined();
    expect(visibleGoalTeams(data, 'hr')[0].members).toHaveLength(1);
    expect(data.teams[0].members).toHaveLength(1);
  });

  it('keeps API assessments and does not calculate or round a result into a different status', () => {
    expect(goalStatusLabel({ ...attendance, actual: 94.999, status: 'behind' })).toBe('Behind');
    expect(goalStatusLabel(attendance)).toBe('On track');
    expect(goalStatusLabel({ ...late, actual: 2, status: 'on_track' })).toBe('On track');
  });

  it('separates missing measurements from a genuine zero', () => {
    expect(goalValue(missing)).toBe('—');
    expect(goalStatusLabel({ ...missing, status: 'on_track' })).toBe('No data');
    expect(goalContext(missing)).toBe('No eligible replies in this month');
    expect(goalValue({ ...missing, actual: 0, status: 'on_track' })).toBe('0 sec');
    expect(goalValue({ ...missing, actual: Number.NaN })).toBe('—');
  });

  it('displays percentage attendance with the provided numerator and denominator', () => {
    expect(goalValue(attendance)).toBe('95%');
    expect(goalTarget(attendance)).toBe('≥ 95%');
    expect(goalContext(attendance)).toBe('19 of 20 expected workdays attended');
    expect(goalTarget({ ...late, target: Number.NaN })).toBe('—');
  });

  it('labels per-member team measures and singular personal units correctly', () => {
    expect(goalValue({ ...late, actual: 1.8 }, true)).toBe('1.8 days / member');
    expect(goalValue({ ...late, actual: 1 })).toBe('1 day');
    expect(goalTarget(late, true)).toBe('≤ 2 days / member');
    expect(goalValue({ metric: 'active_hours', target: 6, actual: 6.2, status: 'on_track' }, true)).toBe('6.2 hrs / day');
  });

  it('counts no-data goals separately without inventing a total performance score', () => {
    expect(summarizeGoals([attendance, late, missing])).toEqual({ total: 3, on_track: 1, behind: 1, no_data: 1 });
    expect(summarizeGoals([])).toEqual({ total: 0, on_track: 0, behind: 0, no_data: 0 });
  });

  it('renders actuals, targets, units and text statuses in the real breakdown component', () => {
    const html = renderToStaticMarkup(createElement(GoalBreakdownSection, { goals: [attendance, late, missing], title: 'My monthly goals' }));
    expect(html).toContain('Attendance rate');
    expect(html).toContain('95%');
    expect(html).toContain('19 of 20 expected workdays attended');
    expect(html).toContain('3 days');
    expect(html).toContain('On track');
    expect(html).toContain('Behind');
    expect(html).toContain('No data');
  });

  it('distinguishes the temporary not-connected placeholder, actual empty results and API failure', () => {
    const render = (state: 'not-connected' | 'ready' | 'error') => renderToStaticMarkup(createElement(GoalBreakdownSection, { title: 'My goals', goals: [], state }));
    expect(render('not-connected')).toContain('Goals data is not available yet.');
    expect(render('not-connected')).not.toContain('No goals for this month');
    expect(render('ready')).toContain('No goals for this month');
    expect(render('error')).toContain('role="alert"');
    expect(render('error')).not.toContain('Goals data is not available yet.');
  });

  it('renders a real loading skeleton with a status announcement', () => {
    const html = renderToStaticMarkup(createElement(GoalSkeleton));
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('Loading goals');
    expect(html).not.toContain('On track');
  });
});
