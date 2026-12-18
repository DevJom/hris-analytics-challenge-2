import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ApiError, api } from '@/lib/api';
import { fullName, roleLabel } from '@/lib/format';
import { logout } from '../login/actions';

interface Me {
  email: string;
  role: string;
  employee: { firstName: string; lastName: string; employeeNo: string };
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  let me: Me;
  try {
    me = await api<Me>('/auth/me');
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect('/login');
    throw err;
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-6 py-3">
          <span className="font-semibold text-teal-700">Kalinaw HRIS</span>
          <nav className="flex gap-4 text-sm">
            <Link href="/employees" className="text-slate-700 hover:text-teal-700">
              Employees
            </Link>
            <Link href="/dashboard" className="text-slate-700 hover:text-teal-700">
              Dashboard
            </Link>
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="text-slate-600">
              {fullName(me.employee)} · {roleLabel(me.role)}
            </span>
            <form action={logout}>
              <button type="submit" className="rounded-md border border-slate-300 px-3 py-1 hover:bg-slate-100">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
    </div>
  );
}
