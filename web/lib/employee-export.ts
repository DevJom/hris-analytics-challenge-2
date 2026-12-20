import { getDirectoryResults, type DirectoryEmployee, type DirectoryParams } from './employee-directory';
import { fullName } from './format';

export function csvCell(value: string) {
  // Quoting handles delimiters, but spreadsheet apps can still interpret formulas.
  const text = /^\s*[=+@-]/.test(value) ? "'" + value : value;
  return '"' + text.replaceAll('"', '""') + '"';
}

export function employeeCsv(employees: readonly DirectoryEmployee[], params: DirectoryParams) {
  const { filtered, options } = getDirectoryResults(employees, params);
  // A stale selection must never widen the download to a different set of people.
  if (!filtered.length || (params.team && params.team !== options.team)
    || (params.position && params.position !== options.position)
    || (params.status && params.status !== options.status)) return null;

  const rows = filtered.map((employee) => [
    employee.employeeNo, fullName(employee), employee.team.name, employee.position.title,
    employee.workEmail, employee.status,
  ].map(csvCell).join(','));
  // UTF-8 BOM keeps accented names readable when opening the CSV in Excel.
  return '\uFEFFEmployee ID,Employee,Team,Position,Work email,Status\r\n' + rows.join('\r\n') + '\r\n';
}
