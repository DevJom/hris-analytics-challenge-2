import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DashboardPage from '../app/(app)/dashboard/page';
import { Dashboard } from '../app/(app)/dashboard/dashboard';
import { Comparison } from '../app/(app)/dashboard/comparison';
import {
  activePercent, activityTotals, bucketFor, compareRows, dashboardRange, defaultRange,
  display, rangeError, rangeLabel, type Metrics, type Report, type Team,
} from '../lib/dashboard';

const mocks = vi.hoisted(() => ({ getViewer: vi.fn(), pageData: vi.fn() }));
vi.mock('../lib/page-data', () => mocks);
vi.mock('next/navigation', () => ({ useRouter: () => ({}), usePathname: () => '/dashboard' }));

const summary: Metrics = {
  members: 1, workedDays: 2, messagesSent: 17, avgReplySeconds: 30, activeHours: 6,
  idleHours: 2, activeHoursPerWorkedDay: 3, restrictedMessages: 3, restrictedAppMinutes: 1.5,
};
const two = { ...summary, messagesSent: 6, restrictedMessages: 1, restrictedAppMinutes: 0, avgReplySeconds: null };
const first: Report = {
  id: 1, name: 'Person One', summary, trend: [{ ...summary, date: '2026-11-02' }],
};
const second: Report = {
  id: 2, name: 'Person Two', summary: two, trend: [
    { ...two, date: '2026-11-01', messagesSent: 4 }, { ...two, date: '2026-11-02', messagesSent: 2 },
  ],
};
const team: Team = {
  id: 7, name: 'Team A', department: { id: 2, name: 'Support' },
  summary: { ...summary, members: 2, restrictedMessages: 2, restrictedAppMinutes: 0.75 },
  trend: [], people: [first, second],
};
const page = (params: Record<string, string | string[] | undefined> = {}) => DashboardPage({ searchParams: Promise.resolve(params) });
const render = (teams: Team[] | null, role = 'admin') => renderToStaticMarkup(
  createElement(Dashboard, { range: defaultRange, role, teams }),
);

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getViewer.mockResolvedValue({ role: 'admin', employee: { employeeNo: 'TEST-1' } });
});

describe('dashboard date controls', () => {
  it('uses November by default and keeps inclusive Philippine date keys intact', async () => {
    expect(dashboardRange({})).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(rangeLabel(defaultRange)).toBe('Nov 1 – 30, 2026');
    await page({ from: '2026-06-30', to: '2026-07-01' });
    expect(mocks.pageData).toHaveBeenCalledWith('/dashboard?from=2026-06-30&to=2026-07-01&bucket=day');
  });

  it('accepts one day and 366 inclusive days and uses monthly buckets past 62 days', () => {
    expect(rangeError({ from: '2024-02-29', to: '2024-02-29' })).toBe('');
    expect(rangeError({ from: '2024-01-01', to: '2024-12-31' })).toBe('');
    expect(bucketFor({ from: '2026-07-01', to: '2026-08-31' })).toBe('day');
    expect(bucketFor({ from: '2026-07-01', to: '2026-09-01' })).toBe('month');
  });

  it.each([
    { from: '2026-01-01' },
    { from: ['2026-10-01', '2026-10-03'], to: '2026-10-15' },
    { from: '2026-02-29', to: '2026-03-01' },
    { from: '2026-07-03', to: '2026-07-01' },
    { from: '2024-01-01', to: '2025-01-01' },
  ])('rejects invalid or repeated ranges before requesting analytics %o', async params => {
    expect(renderToStaticMarkup(await page(params))).toContain('Reset dates');
    expect(mocks.pageData).not.toHaveBeenCalled();
  });
});

describe('dashboard data and presentation', () => {
  it('sums person totals without rounding or adding team averages and orders dates across members', () => {
    const { totals, trend } = activityTotals(team.people);
    expect(totals).toEqual({ messagesSent: 23, activeHours: 12, idleHours: 4, restrictedMessages: 4, restrictedAppMinutes: 1.5 });
    expect(trend.map(t => [t.date, t.messagesSent])).toEqual([['2026-11-01', 4], ['2026-11-02', 19]]);
    expect(activePercent(totals)).toBe(75);
    expect(activityTotals([]).trend).toEqual([]);
    expect(activePercent(activityTotals([]).totals)).toBeNull();
    expect(display(null)).toBe('—');
    expect(display(0)).toBe('0');
  });

  it('searches and sorts within the comparison without mutating reports or treating missing replies as zero', () => {
    expect(compareRows(team.people, ' TWO ', 'name', false)).toEqual([second]);
    expect(compareRows(team.people, '', 'messagesSent', false)).toEqual([second, first]);
    for (const desc of [true, false]) expect(compareRows(team.people, '', 'avgReplySeconds', desc)).toEqual([first, second]);
    expect(team.people[0]).toBe(first);
  });

  it('uses the selected month and discards a mismatched response', async () => {
    mocks.pageData.mockResolvedValue({ ...defaultRange, bucket: 'day', data: [team] });
    const result = renderToStaticMarkup(await page());
    expect(result).toContain('View Team A');
    expect(result).toContain('Restricted activity is per member');
    const mismatch = renderToStaticMarkup(await page({ from: '2026-06-01', to: '2026-11-30' }));
    expect(mocks.pageData).toHaveBeenLastCalledWith('/dashboard?from=2026-06-01&to=2026-11-30&bucket=month');
    expect(mismatch).toContain('Retry');
    expect(mismatch).not.toContain('View Team A');
  });

  it('restores the filtered list and sort order when returning from employee details', () => {
    const html = renderToStaticMarkup(createElement(Comparison, {
      members: true, rows: [first, second, { ...first, id: 3, name: 'Outside' }],
      restore: { id: 2, search: 'Person', sort: 'name', descending: true },
      onOpen: vi.fn(),
    }));
    expect(html).toContain('value="Person"');
    expect(html).not.toContain('View Outside');
    expect(html).toContain('View Person Two');
    expect(html.indexOf('View Person Two')).toBeLessThan(html.indexOf('View Person One'));
  });

  it('shows a personal dashboard without peer navigation for the employee response', () => {
    const html = render([{ ...team, people: [second] }], 'employee');
    expect(html).toContain('My performance');
    expect(html).not.toContain('Back to ');
    expect(html).toContain('No qualifying replies');
    expect(html).not.toContain('View Team A');
    expect(html).not.toContain('Search teams');
  });

  it('keeps empty and recoverable error states distinct', () => {
    expect(render([])).toContain('Reset filters');
    expect(render([])).not.toContain('Retry');
    expect(render(null)).toContain('Retry');
    expect(render(null)).not.toContain('Activity totals');
  });

  it('blocks unsupported roles before fetching activity', async () => {
    mocks.getViewer.mockResolvedValue({ role: 'unknown', employee: { employeeNo: 'TEST-2' } });
    expect(renderToStaticMarkup(await page())).toContain('Dashboard access is unavailable');
    expect(mocks.pageData).not.toHaveBeenCalled();
  });
});
