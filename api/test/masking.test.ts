import { describe, expect, it } from 'vitest';
import type { PlainPersonalInfo } from '../src/lib/encryption.js';
import {
  maskBankAccount, maskBankName, maskBirthDate, maskCivilStatus, maskHomeAddress,
  maskMobileNumber, maskPagIBIG, maskPersonalEmail, maskPersonalInfo, maskPhilHealth,
  maskSex, maskSSS, maskTIN,
} from '../src/lib/masking.js';

const input: PlainPersonalInfo = {
  employeeId: 7,
  birthDate: new Date('1999-05-15T00:00:00Z'),
  sex: 'M', civilStatus: 'Single', mobileNumber: '09123456789',
  personalEmail: 'sample@example.com', homeAddress: '123 Sample Street',
  sssNumber: '12-3456789-0', philhealthNumber: '12-123456789-0',
  pagibigNumber: '1234-5678-9012', tin: '123-456-789-000',
  bankName: 'Sample Bank', bankAccountNumber: '123456789012',
};

describe('personal information masking', () => {
  it('applies the required policy to each field', () => {
    expect(maskBirthDate(input.birthDate)).toBe('****-**-**');
    expect(maskSex(input.sex)).toBe('*');
    expect(maskCivilStatus(input.civilStatus)).toBe('******');
    expect(maskMobileNumber(input.mobileNumber)).toBe('*******6789');
    expect(maskPersonalEmail(input.personalEmail)).toBe('s*****@example.com');
    expect(maskHomeAddress(input.homeAddress)).toBe('********');
    expect(maskSSS(input.sssNumber)).toBe('**-*******-0');
    expect(maskPhilHealth(input.philhealthNumber)).toBe('**-*********-0');
    expect(maskPagIBIG(input.pagibigNumber)).toBe('****-****-9012');
    expect(maskTIN(input.tin)).toBe('***-***-***-000');
    expect(maskBankName(input.bankName)).toBe('********');
    expect(maskBankAccount(input.bankAccountNumber)).toBe('********9012');
  });

  it('combines all twelve fields without changing the input', () => {
    const masked = maskPersonalInfo(input);
    expect(Object.keys(masked)).toHaveLength(13);
    expect(masked.employeeId).toBe(7);
    expect(masked.mobileNumber).toBe('*******6789');
    expect(masked.sssNumber).toBe('**-*******-0');
    expect(masked.bankAccountNumber).toBe('********9012');
    expect(input.bankAccountNumber).toBe('123456789012');
  });

  it('handles missing separators, spaces and leading zeros', () => {
    expect(maskSSS('0034567890')).toBe('**-*******-0');
    expect(maskPhilHealth('001234567890')).toBe('**-*********-0');
    expect(maskPagIBIG('000056789012')).toBe('****-****-9012');
    expect(maskTIN('000456789001')).toBe('***-***-***-001');
    expect(maskMobileNumber('0917 345 6789')).toBe('*******6789');
  });

  it('fully redacts short, malformed and empty values', () => {
    for (const value of ['', '1', 'short', '12/3456789/0', '123456789']) {
      expect(maskSSS(value)).not.toBe(value);
      expect(maskBankAccount(value)).not.toBe(value);
      expect(maskMobileNumber(value)).not.toBe(value);
    }
    expect(maskPersonalEmail('x@invalid')).toBe('********');
    expect(maskPersonalEmail('')).toBe('********');
    expect(maskHomeAddress('')).toBe('********');
    expect(maskBankName('')).toBe('********');
    expect(maskCivilStatus('')).toBe('*');
  });

  it('handles Unicode without exposing the full value', () => {
    expect(maskCivilStatus('Añó')).toBe('***');
    expect(maskPersonalEmail('éclair@example.com')).toBe('é*****@example.com');
    expect(maskHomeAddress('🏠 Street')).toBe('********');
  });
});
