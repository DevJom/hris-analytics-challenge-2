'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { clearSession, SESSION_COOKIE } from '@/lib/session';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';
const unavailable = 'Sign-in is temporarily unavailable. Please try again.';

export interface LoginState {
  error: string | null;
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get('email') ?? '');
  const password = String(formData.get('password') ?? '');
  let res: Response;
  try {
    res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
      cache: 'no-store',
    });
  } catch {
    return { error: unavailable };
  }
  if (res.status >= 500) return { error: unavailable };
  const body = await res.json().catch(() => ({}));
  if (!res.ok) return { error: typeof body?.error === 'string' ? body.error : 'Sign-in failed.' };
  if (typeof body?.token !== 'string' || !body.token) return { error: unavailable };

  (await cookies()).set(SESSION_COOKIE, body.token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 8 * 60 * 60,
  });
  redirect('/employees');
}

export async function logout() {
  await clearSession();
  redirect('/login');
}
