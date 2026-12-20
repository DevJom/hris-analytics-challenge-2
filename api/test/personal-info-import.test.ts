import { describe, expect, it } from 'vitest';
import { parseCsv } from '../src/scripts/import-personal-info.js';

describe('personal information CSV parser', () => {
  it('preserves commas, escaped quotes, Unicode and line breaks inside quoted cells', () => {
    expect(parseCsv('id,address\n7,"Unit 2, Calle ""Sol""\nMañana"\n'))
      .toEqual([['id', 'address'], ['7', 'Unit 2, Calle "Sol"\nMañana']]);
  });

  it('rejects malformed quoting', () => {
    expect(() => parseCsv('id,address\n7,"unterminated')).toThrow('Invalid personal information CSV.');
    expect(() => parseCsv('id,address\n7,"closed"extra\n')).toThrow('Invalid personal information CSV.');
  });
});
