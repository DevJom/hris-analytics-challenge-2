import { describe, expect, it } from 'vitest';
import { employeeCsv } from '../lib/employee-export';

const employee = {
  employeeNo: 'DEMO-001', firstName: 'María', lastName: 'Reyes', workEmail: 'demo@example.test',
  status: 'active', team: { name: 'Care' }, position: { title: 'Agent' },
};

describe('employee directory CSV', () => {
  it('includes all matches in display order regardless of the selected page or page size', () => {
    const people = Array.from({ length: 12 }, (_, i) => ({
      ...employee, firstName: 'Demo ' + (i + 1), employeeNo: 'ID-' + (i + 1),
    }));
    const csv = employeeCsv([
      ...people, { ...employee, status: 'resigned' }, { ...employee, team: { name: 'Finance' } },
      { ...employee, position: { title: 'Lead' } },
      { ...employee, employeeNo: 'ID-99', workEmail: 'other@example.test' },
    ], {
      search: 'demo', team: 'Care', position: 'Agent', status: 'active', sort: 'name', order: 'desc',
      page: '2', pageSize: '10',
    });
    const ids = csv?.trimEnd().split('\r\n').slice(1).map((row) => row.split(',')[0]);
    expect(ids).toEqual([
      '"ID-12"', '"ID-11"', '"ID-10"', '"ID-9"', '"ID-8"', '"ID-7"',
      '"ID-6"', '"ID-5"', '"ID-4"', '"ID-3"', '"ID-2"', '"ID-1"',
    ]);
  });

  it('keeps accents, escapes commas, line breaks and quotes, and omits extra fields', () => {
    const person = { ...employee, team: { name: 'Care, "East"\nGroup' }, personalInfo: { note: 'private' } };
    expect(employeeCsv([person], { search: 'maria' })).toBe(
      '\uFEFFEmployee ID,Employee,Team,Position,Work email,Status\r\n' +
      '"DEMO-001","María Reyes","Care, ""East""\nGroup","Agent","demo@example.test","active"\r\n',
    );
  });

  it('exports only employees matching an additional status and the other directory filters', () => {
    const people = [
      employee,
      { ...employee, employeeNo: 'DEMO-002', status: 'AWOL' },
      { ...employee, employeeNo: 'DEMO-003', status: 'AWOL', team: { name: 'Finance' } },
      { ...employee, employeeNo: 'DEMO-004', status: 'on_leave' },
    ];
    const csv = employeeCsv(people, { status: 'awol', team: 'Care', position: 'Agent', search: 'maria' });
    expect(csv?.trimEnd().split('\r\n').slice(1)).toEqual([
      '"DEMO-002","María Reyes","Care","Agent","demo@example.test","AWOL"',
    ]);
    expect(employeeCsv(people, { status: 'on_leave' })).toContain('"DEMO-004"');
    expect(employeeCsv([employee], { status: 'awol' })).toBeNull();
  });

  it.each(['=1+1', ' +12', '-12', '\t@SUM(1)'])('writes formula-like text as a literal (%s)', (title) => {
    expect(employeeCsv([{ ...employee, position: { title } }], {})).toContain(',"\'' + title + '",');
  });

  it.each([{ search: 'missing' }, { team: 'Unknown' }, { position: 'Expired' }, { status: 'wrong' }])(
    'does not download unrelated rows for an empty or stale selection %j', (params) => {
      expect(employeeCsv([employee], params)).toBeNull();
    },
  );
});
