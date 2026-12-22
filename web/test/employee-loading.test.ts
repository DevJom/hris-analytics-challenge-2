import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import EmployeesLoading from '../app/(app)/employees/loading';
import { EmployeeSkeletonRows } from '../app/(app)/employees/employee-skeleton';

vi.mock('next/navigation', () => ({ useRouter: () => ({}) }));
vi.mock('../app/(app)/employees/export', () => ({ exportEmployees: vi.fn() }));

describe('employee loading states', () => {
  it('renders ten placeholders with directory controls and headings on first load', () => {
    const html = renderToStaticMarkup(createElement(EmployeesLoading));
    expect(html.match(/data-skeleton="employee"/g)).toHaveLength(10);
    expect(html).toContain('Loading employees');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('Search employees');
    expect(html).toContain('Employee directory totals');
    expect(html).toContain('No. of Teams');
    expect(html).toContain('Filter by status, All statuses');
    expect(html).toContain('Work email');
    expect(html).not.toContain('Export employees');
    expect(html).not.toContain('No matching employees');
  });

  it.each([1, 3, 25, 50])('preserves the current count of %i rows during slow pagination', (count) => {
    const html = renderToStaticMarkup(createElement(EmployeeSkeletonRows, { count }));
    expect(html.match(/<tr /g)).toHaveLength(count);
    expect(html.match(/data-skeleton="employee"/g)).toHaveLength(count);
    expect(html).not.toContain('<button');
  });
});
