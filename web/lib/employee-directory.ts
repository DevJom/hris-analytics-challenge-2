import { fullName, type PersonName } from './format';

export const EMPLOYEE_PAGE_SIZES = [10, 25, 50] as const;
export type EmployeePageSize = (typeof EMPLOYEE_PAGE_SIZES)[number];
export const DEFAULT_EMPLOYEE_PAGE_SIZE = EMPLOYEE_PAGE_SIZES[0];

interface SearchableEmployee extends PersonName {
  employeeNo: string;
  workEmail?: string;
}

export interface DirectoryEmployee extends SearchableEmployee {
  workEmail: string;
  status: string;
  team: { name: string };
  position: { title: string };
}

export interface DirectoryMember extends DirectoryEmployee {
  id: number;
  teamId: number;
}

export type SortColumn = 'name' | 'team' | 'position';

export function resolveSortColumn(value: string | string[] | undefined): SortColumn | undefined {
  return value === 'name' || value === 'team' || value === 'position' ? value : undefined;
}

export interface DirectoryOptions {
  status?: string;
  team?: string;
  position?: string;
  sort?: SortColumn;
  order?: 'asc' | 'desc';
}

export type DirectoryParams = Partial<Record<
  keyof DirectoryOptions | 'search' | 'page' | 'pageSize', string | string[]
>>;

const alphabetical = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
const standardStatuses = ['active', 'resigned', 'awol'];

function normalize(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function normalizeStatus(status: string) {
  return status.trim().toLowerCase();
}

export function employeeStatusLabel(status: string) {
  const label = normalizeStatus(status);
  return label === 'awol' ? 'AWOL' : label.replace(/[-_]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function resolveEmployeePageSize(value: string | string[] | undefined): EmployeePageSize {
  return EMPLOYEE_PAGE_SIZES.find((size) => String(size) === value) ?? DEFAULT_EMPLOYEE_PAGE_SIZE;
}

export function employeeDirectoryHref(
  search: string,
  page = 1,
  pageSize: EmployeePageSize = DEFAULT_EMPLOYEE_PAGE_SIZE,
  options: DirectoryOptions = {},
): string {
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (options.status) params.set('status', options.status);
  if (options.team) params.set('team', options.team);
  if (options.position) params.set('position', options.position);
  if (options.sort) {
    params.set('sort', options.sort);
    if (options.order === 'desc') params.set('order', 'desc');
  }
  if (page > 1) params.set('page', String(page));
  if (pageSize !== DEFAULT_EMPLOYEE_PAGE_SIZE) params.set('pageSize', String(pageSize));
  return params.size ? '/employees?' + params.toString() : '/employees';
}

export function nextSort(options: DirectoryOptions, column: SortColumn): DirectoryOptions {
  const descending = options.sort === column && options.order !== 'desc';
  return { ...options, sort: column, order: descending ? 'desc' : 'asc' };
}

function sortValue(employee: DirectoryEmployee, column: SortColumn) {
  if (column === 'team') return employee.team.name;
  if (column === 'position') return employee.position.title;
  return fullName(employee);
}

export function getDirectoryResults<T extends DirectoryEmployee>(employees: readonly T[], params: DirectoryParams) {
  // Keep all choices available even if the current combination has no matches.
  const teams = [...new Set(employees.map((employee) => employee.team.name))].sort(alphabetical.compare);
  const positions = [...new Set(employees.map((employee) => employee.position.title))].sort(alphabetical.compare);
  const statuses = [...new Set([
    ...standardStatuses, ...employees.map((employee) => normalizeStatus(employee.status)).filter(Boolean).sort(alphabetical.compare),
  ])];
  const search = typeof params.search === 'string' ? params.search.trim() : '';
  const status = typeof params.status === 'string' && statuses.includes(params.status) ? params.status : undefined;
  const team = typeof params.team === 'string' && teams.includes(params.team) ? params.team : '';
  const position = typeof params.position === 'string' && positions.includes(params.position) ? params.position : '';
  const sort = resolveSortColumn(params.sort);
  const order = sort && params.order === 'desc' ? 'desc' : 'asc';
  const options: DirectoryOptions = { status, team, position, sort, order };

  const filtered = searchEmployees(employees, search).filter((employee) =>
    (!team || employee.team.name === team) && (!position || employee.position.title === position)
    && (!status || normalizeStatus(employee.status) === status),
  );
  if (sort) {
    const direction = order === 'desc' ? -1 : 1;
    filtered.sort((a, b) =>
      direction * alphabetical.compare(sortValue(a, sort), sortValue(b, sort))
      || alphabetical.compare(fullName(a), fullName(b))
      || alphabetical.compare(a.employeeNo, b.employeeNo),
    );
  }

  return { filtered, teams, positions, statuses, search, options };
}

export function getDirectoryView(employees: readonly DirectoryMember[], params: DirectoryParams) {
  const { filtered, ...controls } = getDirectoryResults(employees, params);
  const metrics = {
    employees: employees.length,
    active: employees.filter((employee) => normalizeStatus(employee.status) === 'active').length,
    teams: new Set(employees.map((employee) => employee.teamId)).size,
  };
  return { ...getEmployeePage(filtered, '', params.page, params.pageSize), ...controls, metrics };
}

export function searchEmployees<T extends SearchableEmployee>(employees: readonly T[], search: string) {
  const terms = normalize(search).split(/\s+/).filter(Boolean);
  if (!terms.length) return employees;
  return employees.filter((employee) => {
    const searchable = normalize([fullName(employee), employee.employeeNo, employee.workEmail].join(' '));
    return terms.every((term) => searchable.includes(term));
  });
}

export function getEmployeePage<T extends SearchableEmployee>(
  employees: readonly T[],
  search: string,
  requestedPage?: string | string[],
  requestedPageSize?: string | string[],
) {
  const matches = search ? searchEmployees(employees, search) : employees;
  const total = matches.length;
  const pageSize = resolveEmployeePageSize(requestedPageSize);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const requested = typeof requestedPage === 'string' && /^\d+$/.test(requestedPage)
    ? Number(requestedPage)
    : 1;
  const page = Number.isSafeInteger(requested) && requested > 0 ? Math.min(requested, pageCount) : 1;
  const offset = (page - 1) * pageSize;
  const end = Math.min(offset + pageSize, total);

  return {
    data: matches.slice(offset, end),
    total,
    page,
    pageCount,
    pageSize,
    first: total ? offset + 1 : 0,
    last: end,
  };
}
