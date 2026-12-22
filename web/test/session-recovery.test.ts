import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SESSION_COOKIE } from '../lib/constants';
import { proxy } from '../proxy';

function request(path: string, signedIn = true) {
  const req = new NextRequest('http://localhost:3000' + path);
  if (signedIn) req.cookies.set(SESSION_COOKIE, 'demo-session');
  return req;
}

afterEach(() => { vi.unstubAllGlobals(); });

describe('sign-in redirects', () => {
  it('allows sign-in and clears a rejected cookie instead of returning to Employees', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({}, { status: 401 })));
    const response = await proxy(request('/login'));
    expect(response.headers.get('location')).toBeNull();
    expect(response.cookies.get(SESSION_COOKIE)?.value).toBe('');
    expect(response.cookies.get(SESSION_COOKIE)?.expires).toEqual(new Date(0));
  });

  it('validates a session before sending a signed-in visitor back to Employees', async () => {
    const fetchMe = vi.fn().mockResolvedValue(Response.json({ role: 'employee' }));
    vi.stubGlobal('fetch', fetchMe);
    const response = await proxy(request('/login'));
    expect(fetchMe).toHaveBeenCalledWith(expect.stringMatching(/\/auth\/me$/), expect.objectContaining({
      cache: 'no-store', headers: expect.objectContaining({ Authorization: 'Bearer demo-session' }),
    }));
    expect(response.headers.get('location')).toBe('http://localhost:3000/employees');
    expect(response.cookies.has(SESSION_COOKIE)).toBe(false);
  });

  it.each([403, 503])('preserves the cookie when verification returns %i', async (status) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({}, { status })));
    const response = await proxy(request('/login'));
    expect(response.headers.get('location')).toBeNull();
    expect(response.cookies.has(SESSION_COOKIE)).toBe(false);
  });

  it('allows sign-in without deleting the cookie during a network outage', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Network unavailable')));
    const response = await proxy(request('/login'));
    expect(response.headers.get('location')).toBeNull();
    expect(response.cookies.has(SESSION_COOKIE)).toBe(false);
  });

  it('keeps protected pages private without checking every request in the proxy', async () => {
    const fetchMe = vi.fn();
    vi.stubGlobal('fetch', fetchMe);
    expect((await proxy(request('/employees', false))).headers.get('location')).toBe('http://localhost:3000/login');
    expect((await proxy(request('/login', false))).headers.get('location')).toBeNull();
    expect((await proxy(request('/employees'))).headers.get('location')).toBeNull();
    expect(fetchMe).not.toHaveBeenCalled();
  });
});
