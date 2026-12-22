import { describe, expect, it } from 'vitest';
import { employeeDirectoryHref, employeeStatusLabel, getDirectoryView, getEmployeePage, nextSort } from '../lib/employee-directory';

const employees = Array.from({ length: 23 }, (_, index) => {
  const number = String(index + 1).padStart(3, '0');
  return {
    firstName: index % 2 === 0 ? 'Mara' : 'Remy',
    lastName: 'Reyes',
    employeeNo: 'DEMO-' + number,
    workEmail: 'employee-' + number + '@example.test',
  };
});

describe('directory controls', () => {
  const directory = employees.map((employee, index) => ({
    ...employee,
    id: index + 1,
    teamId: index < 21 ? 2 : 10,
    team: { name: index < 21 ? 'Care 2' : 'Care 10' },
    position: { title: index % 3 ? 'Agent' : 'Lead' },
    status: 'active',
  }));

  it('combines search and both exact filters before computing the range', () => {
    const result = getDirectoryView(directory, {
      search: ' MARA ', team: 'Care 2', position: 'Lead', page: '2',
    });
    expect(result.data.map((person) => person.employeeNo)).toEqual(['DEMO-001', 'DEMO-007', 'DEMO-013', 'DEMO-019']);
    expect(result).toMatchObject({ first: 1, last: 4, total: 4, page: 1 });
  });

  it('keeps all distinct, naturally sorted options available when a search returns no rows', () => {
    const result = getDirectoryView(directory, { search: 'unknown', team: 'Care 10', position: 'Agent' });
    expect(result.data).toEqual([]);
    expect(result.teams).toEqual(['Care 2', 'Care 10']);
    expect(result.positions).toEqual(['Agent', 'Lead']);
    expect(result.statuses).toEqual(['active', 'resigned', 'awol']);
  });

  it('shows directory-wide KPIs while paginating a selected status', () => {
    const people = directory.map((person, index) => ({
      ...person, status: index === 2 || index === 12 ? 'resigned' : 'active',
    }));
    const result = getDirectoryView(people, { status: 'active', page: '2' });
    expect(result.metrics).toEqual({ employees: 23, active: 21, teams: 2 });
    expect(result).toMatchObject({ total: 21, first: 11, last: 20, pageCount: 3 });
    expect(result.data.every((person) => person.status === 'active')).toBe(true);
    expect(getDirectoryView(people, { status: 'resigned' }).data.map((p) => p.employeeNo))
      .toEqual(['DEMO-003', 'DEMO-013']);
  });

  it('keeps directory-wide KPIs when filtered results are empty', () => {
    const result = getDirectoryView(directory, {
      search: 'mara', team: 'Care 2', position: 'Agent', status: 'resigned', page: '5',
    });
    expect(result.metrics).toEqual({ employees: 23, active: 23, teams: 2 });
    expect(result).toMatchObject({ total: 0, page: 1, data: [] });
  });

  it('counts different team IDs separately even when the teams share a name', () => {
    const people = [directory[0]!, { ...directory[1]!, teamId: 11 }];
    expect(getDirectoryView(people, {}).metrics).toEqual({ employees: 2, active: 2, teams: 2 });
    expect(getDirectoryView([], {}).metrics).toEqual({ employees: 0, active: 0, teams: 0 });
  });

  it('combines AWOL with search, team and position and offers other statuses from the directory', () => {
    const people = directory.map((person, index) => ({
      ...person, status: index === 2 || index === 21 ? 'AWOL' : index === 4 ? 'on_leave' : 'active',
    }));
    const result = getDirectoryView(people, { search: 'mara', team: 'Care 2', position: 'Agent', status: 'awol' });
    expect(result.data.map((person) => person.employeeNo)).toEqual(['DEMO-003']);
    expect(result.statuses).toEqual(['active', 'resigned', 'awol', 'on_leave']);
    expect(getDirectoryView(people, { status: 'on_leave' }).data.map((person) => person.employeeNo)).toEqual(['DEMO-005']);
    expect(getDirectoryView(directory, { status: 'awol' })).toMatchObject({ total: 0, options: { status: 'awol' } });
    expect(result.statuses.map(employeeStatusLabel)).toEqual(['Active', 'Resigned', 'AWOL', 'On Leave']);
  });

  it('preserves status on sort and paging, and omits it when all employees are selected', () => {
    const options = nextSort({ team: 'Care 2', status: 'active' }, 'position');
    expect(employeeDirectoryHref('mara', 2, 25, options)).toBe(
      '/employees?search=mara&status=active&team=Care+2&sort=position&page=2&pageSize=25',
    );
    expect(employeeDirectoryHref('', 1, 10, { ...options, status: undefined }))
      .toBe('/employees?team=Care+2&sort=position');
  });

  it.each([{ status: 'unknown' }, { status: ['active', 'resigned'] }])(
    'falls back to all employees for invalid status $status', ({ status }) => {
      const result = getDirectoryView(directory, { status });
      expect(result.options.status).toBeUndefined();
      expect(result.total).toBe(23);
    },
  );

  it('orders the full result by displayed name before slicing without changing the source', () => {
    const result = getDirectoryView(directory, { sort: 'name', page: '2' });
    expect(result.data.slice(0, 3).map((person) => person.employeeNo)).toEqual(['DEMO-021', 'DEMO-023', 'DEMO-002']);
    expect(directory[1]?.employeeNo).toBe('DEMO-002');
  });

  it('sorts team numbers naturally and breaks ties by name and employee ID', () => {
    const result = getDirectoryView(directory, { sort: 'team', order: 'desc' });
    expect(result.data.slice(0, 4).map((person) => person.employeeNo)).toEqual([
      'DEMO-023', 'DEMO-022', 'DEMO-001', 'DEMO-003',
    ]);
  });

  it('reverses the selected column and starts new columns in ascending order', () => {
    const byName = nextSort({ team: 'Care 2' }, 'name');
    expect(nextSort(byName, 'name')).toEqual({ team: 'Care 2', sort: 'name', order: 'desc' });
    expect(nextSort(byName, 'position')).toEqual({ team: 'Care 2', sort: 'position', order: 'asc' });
    const result = getDirectoryView(directory, { sort: 'position', order: 'desc' });
    expect(result.data.slice(0, 3).map((person) => person.employeeNo)).toEqual(['DEMO-001', 'DEMO-007', 'DEMO-013']);
  });

  it('ignores unrecognized and repeated parameters and retains the original order', () => {
    const result = getDirectoryView(directory, {
      sort: 'status', order: 'desc', search: ['x', 'y'], team: 'Care', position: ['Agent', 'Lead'],
    });
    expect(result.data).toEqual(directory.slice(0, 10));
    expect(result.total).toBe(23);
    expect(employeeDirectoryHref(result.search, 1, result.pageSize, result.options)).toBe('/employees');
  });

  it('preserves encoded filters, direction, query and row limit in paging links', () => {
    const options = { team: 'A & B', position: 'UI/UX Lead', sort: 'team', order: 'desc' } as const;
    expect(employeeDirectoryHref('mara', 2, 25, options)).toBe(
      '/employees?search=mara&team=A+%26+B&position=UI%2FUX+Lead&sort=team&order=desc&page=2&pageSize=25',
    );
    expect(employeeDirectoryHref('', 1, 10, nextSort(options, 'team'))).toBe(
      '/employees?team=A+%26+B&position=UI%2FUX+Lead&sort=team',
    );
  });
});

describe('employee directory', () => {
  it('shows ten employees on the requested page without changing directory order', () => {
    const first = getEmployeePage(employees, '');
    expect(first).toMatchObject({ first: 1, last: 10, total: 23, page: 1, pageCount: 3 });
    expect(first.data.map((employee) => employee.employeeNo)).toEqual([
      'DEMO-001', 'DEMO-002', 'DEMO-003', 'DEMO-004', 'DEMO-005',
      'DEMO-006', 'DEMO-007', 'DEMO-008', 'DEMO-009', 'DEMO-010',
    ]);

    const second = getEmployeePage(employees, '', '2');
    expect(second).toMatchObject({ first: 11, last: 20, total: 23, page: 2, pageCount: 3 });
    expect(second.data).toHaveLength(10);
    expect(second.data[0]?.employeeNo).toBe('DEMO-011');
  });

  it('matches case and accent variants across name, employee ID, and work email', () => {
    const person = { ...employees[0]!, firstName: 'Mar\u00eda', lastName: "D'Aguilar" };
    const directory = [person, ...employees.slice(1)];

    expect(getEmployeePage(directory, "D'AGUILAR   maria 001").data).toEqual([person]);
    expect(getEmployeePage(directory, 'demo-001 EXAMPLE.test').data).toEqual([person]);
  });

  it('filters before paginating and preserves the last partial page', () => {
    const filtered = getEmployeePage(employees, 'mara', '2');

    expect(filtered).toMatchObject({ first: 11, last: 12, total: 12, page: 2, pageCount: 2 });
    expect(filtered.data.map((employee) => employee.employeeNo)).toEqual(['DEMO-021', 'DEMO-023']);
  });

  it('keeps a no-match search empty even when given a stale page', () => {
    expect(getEmployeePage(employees, 'unlisted employee', '3')).toEqual({
      data: [], total: 0, page: 1, pageCount: 1, pageSize: 10, first: 0, last: 0,
    });
  });

  it.each([
    { input: '0' },
    { input: '-2' },
    { input: '1.5' },
    { input: 'second' },
    { input: '9007199254740992' },
    { input: ['2', '3'] },
  ])('returns the first page for invalid page input $input', ({ input }) => {
    expect(getEmployeePage(employees, '', input).page).toBe(1);
  });

  it('uses the last available page if a numeric page exceeds the page count', () => {
    expect(getEmployeePage(employees, '', '20')).toMatchObject({ first: 21, last: 23, page: 3, pageCount: 3 });
  });

  it('uses the selected page size for the page count, range, and rows', () => {
    const directory = [...employees, ...employees, ...employees];
    const result = getEmployeePage(directory, '', '2', '25');
    expect(result).toMatchObject({ first: 26, last: 50, total: 69, page: 2, pageCount: 3, pageSize: 25 });
    expect(result.data).toHaveLength(25);

    const last = getEmployeePage(directory, '', '3', '50');
    expect(last).toMatchObject({ first: 51, last: 69, total: 69, page: 2, pageCount: 2, pageSize: 50 });
    expect(last.data).toHaveLength(19);
  });

  it.each([{ size: '0' }, { size: '15' }, { size: ['25', '50'] }])(
    'uses ten rows for an unsupported limit $size',
    ({ size }) => {
      const result = getEmployeePage(employees, '', '1', size);
      expect(result.pageSize).toBe(10);
      expect(result.data).toHaveLength(10);
    },
  );

  it('keeps a chosen row limit in paging, search and clear links', () => {
    expect(employeeDirectoryHref('Mara & Remy', 2, 25)).toBe('/employees?search=Mara+%26+Remy&page=2&pageSize=25');
    expect(employeeDirectoryHref('Mara', 1, 50)).toBe('/employees?search=Mara&pageSize=50');
    expect(employeeDirectoryHref('', 1, 50)).toBe('/employees?pageSize=50');
    expect(employeeDirectoryHref('', 1, 10)).toBe('/employees');
  });

  it('preserves encoded search terms on later pages and uses a clean URL when cleared', () => {
    expect(employeeDirectoryHref('Mara & Remy', 2)).toBe('/employees?search=Mara+%26+Remy&page=2');
    expect(employeeDirectoryHref('Mara')).toBe('/employees?search=Mara');
    expect(employeeDirectoryHref('')).toBe('/employees');
  });
});
