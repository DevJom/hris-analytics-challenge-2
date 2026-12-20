import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { apiWithToken, ApiError } from './lib/api';
import { SESSION_COOKIE } from './lib/constants';

export async function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const onLogin = request.nextUrl.pathname === '/login';
  if (!token && !onLogin) return NextResponse.redirect(new URL('/login', request.url));
  if (!token || !onLogin || request.method !== 'GET') return NextResponse.next();

  // A cookie can outlive its session. Only discard it on an explicit rejection.
  const signIn = NextResponse.next();
  try {
    const user = await apiWithToken<{ role: string }>('/auth/me', token);
    if (user?.role && request.nextUrl.searchParams.get('expired') !== '1') {
      return NextResponse.redirect(new URL('/employees', request.url));
    }
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) signIn.cookies.delete(SESSION_COOKIE);
  }
  return signIn;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon\\.svg$).*)'],
};
