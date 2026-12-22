import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { login } from '../app/login/actions';
import LoginPage from '../app/login/page';
import { SESSION_COOKIE } from '../lib/constants';

const { setCookie } = vi.hoisted(() => ({ setCookie: vi.fn() }));
vi.mock('next/headers', () => ({ cookies: async () => ({ set: setCookie }) }));
vi.mock('next/navigation', () => ({
  redirect: (path: string) => { throw new Error('Redirect ' + path); },
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

async function renderLogin(expired?: string) {
  return renderToStaticMarkup(await LoginPage({ searchParams: Promise.resolve({ expired }) }));
}

describe('sign-in form', () => {
  it('labels both fields and starts with a masked password and a separate reveal button', async () => {
    const html = await renderLogin();
    expect(html).toContain('Kalinaw HRIS');
    expect(html).toMatch(/<label[^>]*for="work-email"[^>]*>Work email<\/label>/);
    expect(html).toMatch(/<input(?=[^>]*id="work-email")(?=[^>]*type="email")[^>]*required/);
    expect(html).toMatch(/<label[^>]*for="password"[^>]*>Password<\/label>/);
    expect(html).toMatch(/<input(?=[^>]*id="password")(?=[^>]*type="password")[^>]*required/);
    expect(html).toMatch(/<button(?=[^>]*type="button")[^>]*aria-label="Show password"/);
    expect(html).toContain('type="submit"');
    expect(html).not.toContain('Your session has expired');
  });

  it('only shows the expiry notice for the session recovery flag', async () => {
    expect(await renderLogin('1')).toContain('Your session has expired. Please sign in again.');
    expect(await renderLogin('0')).not.toContain('Your session has expired');
  });
});

function signIn() {
  const fields = new FormData();
  fields.set('email', 'demo@example.test');
  fields.set('password', 'test-only');
  return login({ error: null }, fields);
}

describe('sign-in feedback', () => {
  it('sets the session and redirects to Employees after success', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ token: 'demo-session' })));
    await expect(signIn()).rejects.toThrow('Redirect /employees');
    expect(setCookie).toHaveBeenCalledWith(SESSION_COOKIE, 'demo-session', expect.objectContaining({ httpOnly: true }));
  });

  it('preserves the wrong credentials message without setting a session', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ error: 'Wrong email or password.' }, { status: 401 })));
    expect(await signIn()).toEqual({ error: 'Wrong email or password.' });
    expect(setCookie).not.toHaveBeenCalled();
  });

  it.each([
    { failure: 'network error', read: () => { throw new TypeError('Network unavailable'); } },
    { failure: 'service error', read: () => Response.json({ error: 'Internal exception' }, { status: 503 }) },
    { failure: 'missing session', read: () => Response.json({}) },
    { failure: 'malformed response', read: () => new Response('unavailable') },
  ])('shows a retry message after a $failure', async ({ read }) => {
    vi.stubGlobal('fetch', vi.fn(read));
    expect(await signIn()).toEqual({ error: 'Sign-in is temporarily unavailable. Please try again.' });
    expect(setCookie).not.toHaveBeenCalled();
  });
});
