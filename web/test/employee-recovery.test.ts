import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import EmployeesPage from '../app/(app)/employees/page';
import AppLayout from '../app/(app)/layout';
import { exportEmployees } from '../app/(app)/employees/export';
import { clearSession } from '../lib/session';

vi.mock('../lib/session', () => ({ getToken: async () => 'demo-session', clearSession: vi.fn() }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/employees',
  useRouter: () => ({ refresh: vi.fn() }),
  redirect: (path: string) => { throw new Error('Redirect ' + path); },
}));

const viewer = {
  role: 'employee',
  employee: { firstName: 'Demo', lastName: 'User', employeeNo: 'DEMO-1' },
};

function mockDirectory(read: () => Response) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) =>
    url.endsWith('/auth/me') ? Response.json(viewer) : read(),
  ));
}

async function directory() {
  return renderToStaticMarkup(await EmployeesPage({ searchParams: Promise.resolve({ search: 'demo' }) }));
}

afterEach(() => { vi.unstubAllGlobals(); });

describe('employee directory recovery', () => {
  it('offers Retry for a failed request and distinguishes a successful empty response', async () => {
    mockDirectory(() => Response.json({ error: 'Internal exception' }, { status: 503 }));
    const html = await directory();
    expect(html).toContain('Unable to load employees');
    expect(html).toContain('Retry');
    expect(html).not.toContain('Internal exception');
    expect(html).not.toContain('No matching employees');

    mockDirectory(() => Response.json({ data: [] }));
    const empty = await directory();
    expect(empty).toContain('No matching employees');
    expect(empty).not.toContain('Retry');
  });

  it.each([
    { name: 'network failure', read: () => { throw new TypeError('fetch failed'); } },
    { name: 'timeout', read: () => { throw new DOMException('Timeout', 'TimeoutError'); } },
    { name: 'missing list', read: () => Response.json({}) },
    { name: 'invalid JSON', read: () => new Response('unavailable') },
  ])('offers retry after a $name', async ({ read }) => {
    mockDirectory(read);
    expect(await directory()).toContain('Retry');
  });

  it('keeps protected content hidden and allows retry when the account request fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));
    const html = renderToStaticMarkup(await AppLayout({ children: 'Protected content' }));
    expect(html).toContain('Unable to load employees');
    expect(html).toContain('Retry');
    expect(html).not.toContain('Protected content');
  });

  it('returns to sign-in when a session expires during a directory update or export', async () => {
    mockDirectory(() => Response.json({}, { status: 401 }));
    await expect(directory()).rejects.toThrow('Redirect /login?expired=1');
    await expect(exportEmployees('', {})).rejects.toThrow('Redirect /login?expired=1');
    expect(clearSession).toHaveBeenCalledOnce();
  });

  it('returns to sign-in if the account lookup rejects a session on initial load', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({}, { status: 401 })));
    await expect(AppLayout({ children: null })).rejects.toThrow('Redirect /login?expired=1');
  });
});
