import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const VERSION = 'v1';
const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;

const personalFields = [
  'birthDate', 'sex', 'civilStatus', 'mobileNumber', 'personalEmail', 'homeAddress',
  'sssNumber', 'philhealthNumber', 'pagibigNumber', 'tin', 'bankName', 'bankAccountNumber',
] as const;

export type PersonalInfoField = typeof personalFields[number];
export type PlainPersonalInfo = { employeeId: number; birthDate: Date } & Record<Exclude<PersonalInfoField, 'birthDate'>, string>;
export type EncryptedPersonalInfo = { employeeId: number } & Record<PersonalInfoField, string>;

function decodeBase64(value: string): Buffer {
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) {
    throw new Error('Invalid Base64 encoding.');
  }
  const decoded = Buffer.from(value, 'base64');
  if (decoded.toString('base64') !== value) throw new Error('Invalid Base64 encoding.');
  return decoded;
}

/** Read the dedicated field-encryption key. No default key is permitted. */
export function validateEncryptionKey(value: string | undefined = process.env.PERSONAL_INFO_ENCRYPTION_KEY): Buffer {
  if (!value) throw new Error('PERSONAL_INFO_ENCRYPTION_KEY is required.');
  if (value === process.env.JWT_SECRET) throw new Error('PERSONAL_INFO_ENCRYPTION_KEY must differ from JWT_SECRET.');
  let key: Buffer;
  try {
    key = decodeBase64(value);
  } catch {
    throw new Error('PERSONAL_INFO_ENCRYPTION_KEY must be canonical Base64 for 32 bytes.');
  }
  if (key.length !== KEY_BYTES) throw new Error('PERSONAL_INFO_ENCRYPTION_KEY must decode to 32 bytes.');
  return key;
}

function resolveKey(key?: Buffer): Buffer {
  if (key === undefined) return validateEncryptionKey();
  if (!Buffer.isBuffer(key) || key.length !== KEY_BYTES) throw new Error('Encryption key must be 32 bytes.');
  return key;
}

/** Encrypt one UTF-8 value. Context binds a value to a record and field when supplied. */
export function encryptField(value: string, key?: Buffer, context = ''): string {
  if (typeof value !== 'string') throw new Error('Field value must be a string.');
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, resolveKey(key), iv, { authTagLength: TAG_BYTES });
  cipher.setAAD(Buffer.from(context, 'utf8'));
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return [VERSION, iv.toString('base64'), cipher.getAuthTag().toString('base64'), ciphertext.toString('base64')].join(':');
}

/** Reject invalid envelopes and authentication failures without disclosing field contents. */
export function decryptField(value: string, key?: Buffer, context = ''): string {
  if (typeof value !== 'string') throw new Error('Invalid encrypted field.');
  const parts = value.split(':');
  if (parts.length !== 4 || parts[0] !== VERSION) throw new Error('Invalid encrypted field.');
  let iv: Buffer;
  let tag: Buffer;
  let ciphertext: Buffer;
  try {
    iv = decodeBase64(parts[1]);
    tag = decodeBase64(parts[2]);
    ciphertext = decodeBase64(parts[3]);
  } catch {
    throw new Error('Invalid encrypted field.');
  }
  if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) throw new Error('Invalid encrypted field.');
  try {
    const decipher = createDecipheriv(ALGORITHM, resolveKey(key), iv, { authTagLength: TAG_BYTES });
    decipher.setAAD(Buffer.from(context, 'utf8'));
    decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    const result = plaintext.toString('utf8');
    if (!Buffer.from(result, 'utf8').equals(plaintext)) throw new Error('Invalid UTF-8');
    return result;
  } catch (error) {
    if (error instanceof Error && /^(Encryption key must|PERSONAL_INFO_ENCRYPTION_KEY)/.test(error.message)) throw error;
    throw new Error('Encrypted field authentication failed.');
  }
}

function birthDateString(value: Date): string {
  if (!(value instanceof Date) || !Number.isFinite(value.getTime())) throw new Error('Invalid birth date.');
  const iso = value.toISOString();
  if (!iso.endsWith('T00:00:00.000Z')) throw new Error('Birth date must be a date-only value.');
  return iso.slice(0, 10);
}

function parseBirthDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Invalid birth date.');
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error('Invalid birth date.');
  }
  return date;
}

function fieldContext(employeeId: number, field: PersonalInfoField): string {
  return `employee_personal_info:${employeeId}:${field}`;
}

function validEmployeeId(employeeId: number): void {
  if (!Number.isSafeInteger(employeeId) || employeeId <= 0) throw new Error('Invalid employee ID.');
}

export function encryptPersonalInfo(info: PlainPersonalInfo, key?: Buffer): EncryptedPersonalInfo {
  validEmployeeId(info.employeeId);
  const result = { employeeId: info.employeeId } as EncryptedPersonalInfo;
  for (const field of personalFields) {
    const value = field === 'birthDate' ? birthDateString(info.birthDate) : info[field];
    result[field] = encryptField(value, key, fieldContext(info.employeeId, field));
  }
  return result;
}

export function decryptPersonalInfo(info: EncryptedPersonalInfo, key?: Buffer): PlainPersonalInfo {
  validEmployeeId(info.employeeId);
  const result = { employeeId: info.employeeId } as PlainPersonalInfo;
  for (const field of personalFields) {
    const value = decryptField(info[field], key, fieldContext(info.employeeId, field));
    if (field === 'birthDate') result.birthDate = parseBirthDate(value);
    else result[field] = value;
  }
  return result;
}
