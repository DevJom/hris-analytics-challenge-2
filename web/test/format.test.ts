import { describe, expect, it } from 'vitest';
import { fullName, initials, roleLabel } from '../lib/format';

describe('format', () => {
  it('joins first and last name', () => {
    expect(fullName({ firstName: 'Ana', lastName: 'Dela Cruz' })).toBe('Ana Dela Cruz');
  });

  it('labels roles for people', () => {
    expect(roleLabel('team_lead')).toBe('Team lead');
    expect(roleLabel('something_else')).toBe('something_else');
  });

  it('makes initials', () => {
    expect(initials({ firstName: 'ana', lastName: 'cruz' })).toBe('AC');
  });
});
