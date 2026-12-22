import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EmployeePersonalInfo } from '../app/(app)/employees/employee-personal-info';
import { loadPersonalProfile } from '../app/(app)/employees/personal-profile';
import { personalFields, type EmployeePersonalInfo as PersonalInfoRecord } from '../lib/employee-personal-info';
import { ApiError } from '../lib/api';

const mocks = vi.hoisted(() => ({ api: vi.fn(), clearSession: vi.fn() }));
vi.mock('../lib/api', () => ({
  api: mocks.api,
  ApiError: class ApiError extends Error { constructor(public status: number, message: string) { super(message); } },
}));
vi.mock('../lib/session', () => ({ clearSession: mocks.clearSession }));

const info: PersonalInfoRecord = {
  employeeId: 7, birthDate: '1998-04-09T00:00:00.000Z', sex: 'F', civilStatus: 'Single',
  mobileNumber: '09170000042', personalEmail: 'synthetic@example.test', homeAddress: 'Example Street',
  sssNumber: '00-0000000-1', philhealthNumber: '00-000000000-2', pagibigNumber: '0000-0000-0003',
  tin: '000-000-000-004', bankName: 'Example Bank', bankAccountNumber: '000000000005',
};

function render(result: Parameters<typeof EmployeePersonalInfo>[0]['result']) {
  return renderToStaticMarkup(createElement(EmployeePersonalInfo, { result, onRetry: vi.fn() }));
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.api.mockResolvedValue({ id: 7, personalInfoAccessLevel: 'FULL', personalInfo: info,
    passwordHash: 'should never cross the action boundary' });
});
afterEach(() => vi.unstubAllGlobals());

describe('on-demand personal profile', () => {
  it('fetches one employee on the server and returns only approved full fields', async () => {
    expect(await loadPersonalProfile(7)).toEqual({ status: 'ready', accessLevel: 'FULL', info });
    expect(mocks.api).toHaveBeenCalledExactlyOnceWith('/employees/7');
    expect(JSON.stringify(await loadPersonalProfile(7))).not.toContain('passwordHash');
  });

  it('preserves masked values and backend access level without unmasking them', async () => {
    const masked = { ...info, birthDate: '****-**-**', mobileNumber: '*******0042',
      bankAccountNumber: '********0005' };
    mocks.api.mockResolvedValue({ id: 7, personalInfoAccessLevel: 'MASKED', personalInfo: masked });
    expect(await loadPersonalProfile(7)).toEqual({ status: 'ready', accessLevel: 'MASKED', info: masked });
    const html = render({ status: 'ready', accessLevel: 'MASKED', info: masked });
    expect(html).toContain('Masked access');
    expect(html).toContain('*******0042');
    expect(html).not.toContain('09170000042');
  });

  it('shows all twelve full fields and a date-only birth date', () => {
    const html = render({ status: 'ready', accessLevel: 'FULL', info });
    for (const { label } of personalFields) expect(html).toContain(label);
    expect(html).toContain('Full access');
    expect(html).toContain('1998-04-09');
    expect(html).not.toContain('1998-04-09T00:00:00.000Z');
    expect(html).toContain('000000000005');
  });

  it('never renders personal values for a denied subject or while loading', async () => {
    mocks.api.mockResolvedValue({ id: 7, personalInfoAccessLevel: 'DENIED' });
    expect(await loadPersonalProfile(7)).toEqual({ status: 'restricted' });
    expect(render({ status: 'restricted' })).toContain('restricted for this account');
    expect(render('loading')).toContain('Loading personal information');
    expect(render({ status: 'restricted' })).not.toContain(info.personalEmail);
  });

  it('fails closed on malformed or encrypted API data', async () => {
    for (const detail of [
      { id: 8, personalInfoAccessLevel: 'FULL', personalInfo: info },
      { id: 7, personalInfoAccessLevel: 'FULL', personalInfo: { ...info, sssNumber: 'v1:encrypted' } },
      { id: 7, personalInfoAccessLevel: 'FULL', personalInfo: { ...info, tin: undefined } },
      { id: 7, personalInfoAccessLevel: 'UNKNOWN', personalInfo: info },
    ]) {
      mocks.api.mockResolvedValue(detail);
      expect(await loadPersonalProfile(7)).toEqual({ status: 'error' });
    }
    expect(await loadPersonalProfile(-1)).toEqual({ status: 'error' });
    expect(render({ status: 'error' })).toContain('Retry');
  });

  it('clears rejected sessions and reports missing records without personal values', async () => {
    for (const status of [401, 403]) {
      mocks.api.mockRejectedValue(new ApiError(status, 'Access denied'));
      expect(await loadPersonalProfile(7)).toEqual({ status: 'signed-out' });
    }
    expect(mocks.clearSession).toHaveBeenCalledTimes(2);
    mocks.api.mockRejectedValue(new ApiError(404, 'Not found'));
    expect(await loadPersonalProfile(7)).toEqual({ status: 'missing' });
    mocks.api.mockRejectedValue(new ApiError(503, 'Database unavailable'));
    expect(await loadPersonalProfile(7)).toEqual({ status: 'error' });
  });
});
