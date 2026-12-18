import { cookies } from 'next/headers';
import { SESSION_COOKIE } from './constants';

export { SESSION_COOKIE };

export async function getToken(): Promise<string | undefined> {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}
