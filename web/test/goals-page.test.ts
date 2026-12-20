import { beforeEach, expect, it, vi } from 'vitest';
import GoalsPage from '../app/(app)/goals/page';
const mocks = vi.hoisted(() => ({ getViewer: vi.fn(), pageData: vi.fn() }));
vi.mock('../lib/page-data', () => mocks);
vi.mock('../app/(app)/goals/goal-workspace', () => ({ GoalWorkspace: () => null }));
beforeEach(() => {
  vi.resetAllMocks();
  mocks.getViewer.mockResolvedValue({ role: 'hr', employee: { employeeNo: 'SYN-1', firstName: 'Sample', lastName: 'Viewer' } });
});
it('requests a fresh month and passes its actual data and team filter to the workspace', async () => {
  for (const month of ['2026-06', '2026-11']) {
    const data = { month, availableMonths: [month], personal: null, teams: [] };
    mocks.pageData.mockResolvedValue(data);
    const page = await GoalsPage({ searchParams: Promise.resolve({ month, view: 'team', team: '2' }) });
    expect(mocks.pageData).toHaveBeenLastCalledWith('/goals?month=' + month);
    expect(page.props.result).toEqual({ state: 'ready', data });
    expect(page.props.initialFilters).toEqual({ month, view: 'team', teamId: 2 });
  }
});
it('retains the month and team when the API fails and supplies recovered data on retry', async () => {
  const searchParams = Promise.resolve({ month: '2026-07', view: 'team', team: '2' });
  mocks.pageData.mockResolvedValueOnce(null);
  const failed = await GoalsPage({ searchParams });
  expect(failed.props.result).toEqual({ state: 'error' });
  expect(failed.props.initialFilters).toEqual({ month: '2026-07', view: 'team', teamId: 2 });
  const data = { month: '2026-07', availableMonths: ['2026-07'], personal: null, teams: [] };
  mocks.pageData.mockResolvedValueOnce(data);
  expect((await GoalsPage({ searchParams })).props.result).toEqual({ state: 'ready', data });
});
