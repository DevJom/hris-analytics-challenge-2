import { randomBytes } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import {
  decryptField, decryptPersonalInfo, encryptField, encryptPersonalInfo, validateEncryptionKey,
  type PlainPersonalInfo,
} from '../src/lib/encryption.js';

const key = randomBytes(32);
const originalEnvironmentKey = process.env.PERSONAL_INFO_ENCRYPTION_KEY;
const originalJwtSecret = process.env.JWT_SECRET;

const person: PlainPersonalInfo = {
  employeeId: 7,
  birthDate: new Date('1998-04-09T00:00:00.000Z'),
  sex: 'F',
  civilStatus: 'single',
  mobileNumber: '0917 000 0042',
  personalEmail: 'test+é@example.test',
  homeAddress: '123 Sample St, Quezon City 🏠',
  sssNumber: '00-0000000-1',
  philhealthNumber: '00-000000000-2',
  pagibigNumber: '0000-0000-0003',
  tin: '000-000-000-004',
  bankName: 'Example Bank',
  bankAccountNumber: '000000000005',
};

afterEach(() => {
  if (originalEnvironmentKey === undefined) delete process.env.PERSONAL_INFO_ENCRYPTION_KEY;
  else process.env.PERSONAL_INFO_ENCRYPTION_KEY = originalEnvironmentKey;
  if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = originalJwtSecret;
});

describe('personal information encryption', () => {
  it('round trips UTF-8 text with a versioned envelope and fresh IV', () => {
    const first = encryptField('Mañana 🏠 0001', key);
    const second = encryptField('Mañana 🏠 0001', key);
    expect(first).not.toBe(second);
    expect(first.split(':')).toHaveLength(4);
    expect(first.split(':')[0]).toBe('v1');
    expect(Buffer.from(first.split(':')[1], 'base64')).toHaveLength(12);
    expect(Buffer.from(first.split(':')[2], 'base64')).toHaveLength(16);
    expect(decryptField(first, key)).toBe('Mañana 🏠 0001');
    expect(decryptField(second, key)).toBe('Mañana 🏠 0001');
  });

  it('encrypts and decrypts every protected property while preserving identity and dates', () => {
    const encrypted = encryptPersonalInfo(person, key);
    expect(encrypted.employeeId).toBe(person.employeeId);
    for (const field of Object.keys(person).filter(field => field !== 'employeeId')) {
      expect(encrypted[field as keyof typeof encrypted]).toMatch(/^v1:/);
    }
    expect(decryptPersonalInfo(encrypted, key)).toEqual(person);
    expect(decryptPersonalInfo(encrypted, key).birthDate.toISOString()).toBe('1998-04-09T00:00:00.000Z');
  });

  it('uses the dedicated environment key by default', () => {
    process.env.PERSONAL_INFO_ENCRYPTION_KEY = key.toString('base64');
    expect(decryptField(encryptField('000123'))).toBe('000123');
  });

  it('rejects reuse of the JWT signing secret as the encryption key', () => {
    process.env.JWT_SECRET = key.toString('base64');
    expect(() => validateEncryptionKey(key.toString('base64'))).toThrow('must differ from JWT_SECRET');
  });

  it('rejects missing, malformed and wrong-length keys', () => {
    expect(() => validateEncryptionKey('')).toThrow('PERSONAL_INFO_ENCRYPTION_KEY');
    expect(() => validateEncryptionKey('invalid*')).toThrow('PERSONAL_INFO_ENCRYPTION_KEY');
    expect(() => validateEncryptionKey('AA== ')).toThrow('PERSONAL_INFO_ENCRYPTION_KEY');
    expect(() => validateEncryptionKey(randomBytes(31).toString('base64'))).toThrow('32 bytes');
    expect(() => encryptField('value', Buffer.alloc(31))).toThrow('32 bytes');
    delete process.env.PERSONAL_INFO_ENCRYPTION_KEY;
    expect(() => encryptField('value')).toThrow('PERSONAL_INFO_ENCRYPTION_KEY');
  });

  it('rejects altered ciphertext, tags, IVs and context without returning plaintext', () => {
    const encrypted = encryptField('secret', key, 'employee:7');
    const parts = encrypted.split(':');
    for (const index of [1, 2, 3]) {
      const changed = [...parts];
      const bytes = Buffer.from(changed[index], 'base64');
      bytes[0] ^= 1;
      changed[index] = bytes.toString('base64');
      expect(() => decryptField(changed.join(':'), key, 'employee:7')).toThrow();
    }
    expect(() => decryptField(encrypted, key, 'employee:8')).toThrow();
    expect(() => decryptField(encrypted, randomBytes(32), 'employee:7')).toThrow();
  });

  it('rejects malformed and plaintext ciphertext values', () => {
    const encrypted = encryptField('value', key);
    const parts = encrypted.split(':');
    for (const malformed of [
      'value', '', 'v2:' + parts.slice(1).join(':'), encrypted + ':extra',
      `v1:!:${parts[2]}:${parts[3]}`,
      `v1:${Buffer.alloc(11).toString('base64')}:${parts[2]}:${parts[3]}`,
      `v1:${parts[1]}:${Buffer.alloc(15).toString('base64')}:${parts[3]}`,
      `v1:${parts[1]}:${parts[2]}:not canonical`,
    ]) expect(() => decryptField(malformed, key)).toThrow('Invalid encrypted field.');
  });

  it('binds personal fields to their employee and field name', () => {
    const encrypted = encryptPersonalInfo(person, key);
    expect(() => decryptPersonalInfo({ ...encrypted, employeeId: 8 }, key)).toThrow();
    expect(() => decryptPersonalInfo({ ...encrypted, tin: encrypted.sssNumber }, key)).toThrow();
  });

  it('rejects invalid date-only values and identifiers', () => {
    expect(() => encryptPersonalInfo({ ...person, birthDate: new Date('1998-04-09T01:00:00.000Z') }, key)).toThrow();
    expect(() => encryptPersonalInfo({ ...person, birthDate: new Date('invalid') }, key)).toThrow();
    expect(() => encryptPersonalInfo({ ...person, employeeId: 0 }, key)).toThrow();
  });
});
