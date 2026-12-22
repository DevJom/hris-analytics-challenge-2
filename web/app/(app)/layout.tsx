import { Bell, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getViewer } from '@/lib/page-data';
import { canViewPayroll } from '@/lib/payroll';
import { fullName, initials, roleLabel } from '@/lib/format';
import { AppNav } from './app-nav';
import { LoadFailure } from './load-failure';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await getViewer();
  if (!me?.employee || !me.role) {
    return (
      <main className="grid min-h-dvh place-items-center bg-background p-4">
        <section className="w-full max-w-md rounded-xl border bg-card shadow-sm">
          <h1 className="border-b py-4 text-center font-semibold text-brand-deep">Kalinaw HRIS</h1>
          <LoadFailure />
        </section>
      </main>
    );
  }

  const name = fullName(me.employee);
  const role = roleLabel(me.role);
  const panel = 'fixed inset-auto top-[4.5rem] right-3 m-0 w-72 max-w-[calc(100vw-1.5rem)] rounded-2xl border bg-card p-5 text-sm text-card-foreground shadow-lg sm:right-6';

  return (
    <div className="grid min-h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[var(--bar-height)_1fr] bg-background text-foreground [--bar-height:4.25rem] lg:grid-cols-[auto_minmax(0,1fr)]">
      <AppNav payroll={canViewPayroll(me.role)} auditLogs={me.role === 'admin'}>
        <Button
          variant="ghost"
          size="icon"
          className="size-11 cursor-pointer rounded-full"
          aria-label="Notifications"
          popoverTarget="notifications"
        >
          <Bell aria-hidden="true" className="size-[22px]" />
        </Button>
        <section id="notifications" popover="auto" aria-labelledby="notifications-title" className={panel}>
          <h2 id="notifications-title" className="text-base font-semibold">Notifications</h2>
          <p className="mt-2 text-muted-foreground">No notifications yet.</p>
        </section>

        <span aria-hidden="true" className="mx-1 h-7 border-l border-input sm:mx-3" />
        <button
          type="button"
          popoverTarget="profile"
          aria-label={`Profile for ${name}`}
          className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl p-1 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring sm:px-2"
        >
          <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-teal-100 text-sm font-semibold text-teal-900 sm:size-10">
            {initials(me.employee)}
          </span>
          <span className="hidden max-w-52 sm:block">
            <span className="block truncate text-sm font-semibold">{name}</span>
            <span className="block text-xs text-muted-foreground">{role}</span>
          </span>
          <ChevronDown aria-hidden="true" className="ml-1 hidden size-4 sm:block" />
        </button>
        <section id="profile" popover="auto" aria-label="Your profile" className={panel}>
          <h2 className="text-base font-semibold wrap-anywhere">{name}</h2>
          <p className="mt-1 text-muted-foreground">{role}</p>
          <p className="mt-4 border-t pt-3">Employee ID <span className="float-right font-medium">{me.employee.employeeNo}</span></p>
        </section>
      </AppNav>
      <main className="mx-auto w-full min-w-0 max-w-7xl px-4 py-7 sm:px-6 sm:py-9 lg:px-8">
        {children}
      </main>
    </div>
  );
}
