import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { auditClock, auditDate, auditDatePreset, auditFilterError, auditFilterIssue, auditHref, auditTime } from '../lib/audit-logs';
import { ApiError } from '../lib/api';
import AuditLogsPage from '../app/(app)/audit-logs/page';
import { AppNav } from '../app/(app)/app-nav';

const mocks = vi.hoisted(() => ({ viewer: vi.fn(), api: vi.fn() }));
vi.mock('../lib/page-data', () => ({ getViewer: mocks.viewer }));
vi.mock('../lib/api', () => ({ api: mocks.api, ApiError: class ApiError extends Error { constructor(public status: number) { super(); } } }));
vi.mock('next/navigation', () => ({
  redirect: (path: string) => { throw new Error(`REDIRECT:${path}`); },
  usePathname: () => '/audit-logs',
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

const record = { id: '9007199254740993', viewerId: 9, employeeId: 20, viewerRole: 'admin',
  accessLevel: 'MASKED', endpoint: 'GET /employees', accessedAt: '2026-12-20T16:00:00.000Z' };
const result = { data: [record], total: 1, page: 1, limit: 10, pageCount: 1,
  summary: { totalDisclosures: 1, todayDisclosures: 1, fullAccess: 0, maskedAccess: 1 } };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.viewer.mockResolvedValue({ role: 'admin', employee: { firstName: 'Sample', lastName: 'Admin', employeeNo: 'SYN-1' } });
  mocks.api.mockResolvedValue(result);
});

describe('audit dashboard', () => {
  it('shows navigation only to admins in the existing sidebar', () => {
    const admin = renderToStaticMarkup(createElement(AppNav, { payroll: true, auditLogs: true }, null));
    const other = renderToStaticMarkup(createElement(AppNav, { payroll: false, auditLogs: false }, null));
    expect(admin).toContain('Audit Logs');
    expect(admin).toContain('aria-current="page"');
    expect(admin).toMatch(/href="\/dashboard"[^>]*>[\s\S]*?Kalinaw HRIS<\/span>/);
    expect(other).not.toContain('Audit Logs');
  });
  it.each(['hr', 'team_lead', 'employee'])('redirects direct %s navigation before loading audit data', async role => {
    mocks.viewer.mockResolvedValue({ role, employee: { firstName: 'Sample' } });
    await expect(AuditLogsPage({ searchParams: Promise.resolve({}) })).rejects.toThrow('REDIRECT:/employees');
    expect(mocks.api).not.toHaveBeenCalled();
  });
  it('redirects unauthenticated navigation', async () => {
    mocks.viewer.mockResolvedValue(null);
    await expect(AuditLogsPage({ searchParams: Promise.resolve({}) })).rejects.toThrow('REDIRECT:/login');
  });
  it('clears the page on revoked authorization and shows a retry state on a read error', async () => {
    mocks.api.mockRejectedValueOnce(new ApiError(403, 'Forbidden'));
    await expect(AuditLogsPage({ searchParams: Promise.resolve({}) })).rejects.toThrow('REDIRECT:/employees');
    mocks.api.mockRejectedValueOnce(new ApiError(503, 'Unavailable'));
    const html = renderToStaticMarkup(await AuditLogsPage({ searchParams: Promise.resolve({}) }));
    expect(html).toContain('Retry');
    expect(html).not.toContain(record.id);
  });
  it('gives invalid filter feedback without displaying audit data', async () => {
    mocks.api.mockRejectedValue(new ApiError(400, 'Invalid audit log filters'));
    const html = renderToStaticMarkup(await AuditLogsPage({ searchParams: Promise.resolve({ search: 'not-an-id' }) }));
    expect(html).toContain('Invalid audit log filters');
    expect(html).toContain('Reset filters');
    expect(html).not.toContain(record.id);
  });
  it('renders real summary, rows, role labels, filters, reset, refresh and read-only details', async () => {
    const html = renderToStaticMarkup(await AuditLogsPage({ searchParams: Promise.resolve({ search: '20' }) }));
    expect(mocks.api).toHaveBeenCalledWith('/audit-logs?limit=10&search=20');
    for (const value of ['Audit Logs', 'Recorded accesses', "Today&#x27;s accesses", 'Full access',
      'Masked access', 'Viewer or employee ID', 'All Roles', 'All Activities', 'Clear filters',
      'Refresh', 'Employee List', 'Admin', 'Masked', 'View details', 'Audit Log Details', record.id]) {
      expect(html.toLowerCase()).toContain(value.toLowerCase());
    }
    expect(html).not.toMatch(/Edit record|Delete record|Export records|personalEmail|bankAccountNumber/);
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('10 per page');
    expect(html).toContain('100 per page');
    expect(html).toContain('Viewer #9');
    expect(html).toContain('aria-label="Filter access level"');
    expect(html).not.toContain('Apply filters');
  });
  it('shows empty and filtered-empty states', async () => {
    mocks.api.mockResolvedValue({ ...result, data: [], total: 0, summary: { totalDisclosures: 0,
      todayDisclosures: 0, fullAccess: 0, maskedAccess: 0 } });
    expect(renderToStaticMarkup(await AuditLogsPage({ searchParams: Promise.resolve({}) })))
      .toContain('No audit records available.');
    expect(renderToStaticMarkup(await AuditLogsPage({ searchParams: Promise.resolve({ search: '9' }) })))
      .toContain('No audit records match your filters.');
    expect(renderToStaticMarkup(await AuditLogsPage({ searchParams: Promise.resolve({ sort: 'oldest', limit: '10' }) })))
      .toContain('No audit records available.');
  });
  it('formats Manila time and retains filters during pagination', () => {
    expect(auditTime('2026-12-20T16:00:00.000Z')).toMatch(/Dec 21, 2026/);
    expect(auditHref({ search: '20', viewerRole: 'admin' }, 2)).toBe('/audit-logs?search=20&viewerRole=admin&page=2');
  });
  it('separates the Manila clock and date without changing the recorded timestamp', () => {
    expect(auditDate('2026-12-20T16:00:00.000Z')).toMatch(/Dec 21, 2026/);
    expect(auditClock('2026-12-20T16:00:00.000Z')).toMatch(/12:00:00/);
    expect(auditHref({ search: '', dateFrom: '', limit: '50', accessLevel: 'MASKED', sort: 'oldest' }, 3))
      .toBe('/audit-logs?limit=50&accessLevel=MASKED&sort=oldest&page=3');
  });
  it('validates numeric ID drafts without dropping active server filters', () => {
    expect(auditFilterError({ search: '20', viewerRole: 'admin' })).toBe('');
    expect(auditFilterError({ search: ' 20 ' })).toBe('');
    for (const search of ['name', '0', '-1', '1.5', '9007199254740992']) expect(auditFilterError({ search })).toContain('positive numeric');
    expect(auditFilterError({ search: '' })).toBe('');
  });
  it('accepts inclusive date boundaries and blocks reversed or impossible ranges', () => {
    expect(auditFilterError({ dateFrom: '2026-12-20', dateTo: '2026-12-20' })).toBe('');
    expect(auditFilterError({ dateFrom: '2026-12-21', dateTo: '2026-12-20' })).toContain('End date');
    for (const dateFrom of ['2026-02-30', '2026-13-01', '2026-2-01', 'unknown']) expect(auditFilterError({ dateFrom })).toContain('valid date range');
    expect(auditFilterError({ dateTo: '2026-12-20' })).toBe('');
  });
  it('associates validation feedback with the failing field and clears it after correction', () => {
    expect(auditFilterIssue({ search: 'abc' })).toEqual({ field: 'search', message: 'Enter a positive numeric viewer or employee ID.' });
    expect(auditFilterIssue({ search: '1', dateFrom: '2026-12-21', dateTo: '2026-12-20' }))
      .toEqual({ field: 'dates', message: 'End date must be on or after start date.' });
    expect(auditFilterIssue({ dateFrom: '2026-02-30' })?.field).toBe('dates');
    expect(auditFilterIssue({ search: '1', dateFrom: '2026-12-20', dateTo: '2026-12-21' })).toBeNull();
  });
  it('forms Today and inclusive seven-day presets in Manila across day and year boundaries', () => {
    const boundary = new Date('2026-12-19T16:00:00Z');
    expect(auditDatePreset('today', boundary)).toEqual({ dateFrom: '2026-12-20', dateTo: '2026-12-20' });
    expect(auditDatePreset('week', boundary)).toEqual({ dateFrom: '2026-12-14', dateTo: '2026-12-20' });
    expect(auditDatePreset('week', new Date('2025-12-31T16:00:00Z'))).toEqual({ dateFrom: '2025-12-26', dateTo: '2026-01-01' });
    expect(auditDatePreset('all', boundary)).toEqual({ dateFrom: '', dateTo: '' });
  });
  it('forwards combined filters and supported page size to the server request', async () => {
    await AuditLogsPage({ searchParams: Promise.resolve({ limit: '50', page: '2', viewerRole: 'hr', accessLevel: 'FULL', dateFrom: '2026-11-01', dateTo: '2026-11-30', sort: 'oldest' }) });
    const url = new URL(mocks.api.mock.calls[0][0], 'http://local.test');
    expect(Object.fromEntries(url.searchParams)).toEqual({ limit: '50', page: '2', viewerRole: 'hr', accessLevel: 'FULL', dateFrom: '2026-11-01', dateTo: '2026-11-30', sort: 'oldest' });
  });
});
