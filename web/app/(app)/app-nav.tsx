'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ClipboardList, LayoutDashboard, LogOut, Menu, Target, UsersRound, Wallet, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { logout } from '../login/actions';

const links = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/employees', label: 'Employees', icon: UsersRound },
  { href: '/goals', label: 'Goals', icon: Target },
  { href: '/payroll', label: 'Payroll', icon: Wallet },
  { href: '/audit-logs', label: 'Audit Logs', icon: ClipboardList },
];

const sidebarTheme = 'bg-linear-to-b from-brand-teal to-brand-deep text-brand-foreground';

function Sidebar({ payroll, auditLogs, collapsed = false, onNavigate }: { payroll: boolean; auditLogs: boolean; collapsed?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const item = cn(
    'flex h-11 w-full items-center gap-3 rounded-lg text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-teal-200 focus-visible:ring-offset-2 focus-visible:ring-offset-teal-950 lg:h-10',
    collapsed ? 'justify-center' : 'px-3',
  );
  const labelClass = collapsed ? 'sr-only' : 'truncate';

  return (
    <div className="relative isolate flex min-h-full flex-col justify-between gap-6 overflow-hidden px-3 pt-5 pb-3">
      {!collapsed && (
        <Image
          src="/icon.svg" alt="" width={224} height={224} unoptimized
          className="pointer-events-none absolute -right-24 bottom-16 -z-10 opacity-[0.07] select-none"
        />
      )}
      <nav aria-label="Main navigation" className="space-y-1">
        {!collapsed && (
          <p className="mb-3 px-3 text-[10px] font-semibold tracking-[0.16em] text-[#bde1e1] uppercase">Workspace</p>
        )}
        {links.map(({ href, label, icon: Icon }) => {
          if (href === '/payroll' && !payroll) return null;
          if (href === '/audit-logs' && !auditLogs) return null;
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              onNavigate={onNavigate}
              title={collapsed ? label : undefined}
              aria-current={active ? 'page' : undefined}
              className={cn(item, active
                ? 'bg-brand-mint font-semibold text-brand-ink'
                : 'hover:bg-white/10 hover:text-white')}
            >
              <Icon aria-hidden="true" className="size-[18px] shrink-0" strokeWidth={active ? 2 : 1.75} />
              <span className={labelClass}>{label}</span>
            </Link>
          );
        })}
      </nav>
      <form action={logout} className="border-t border-white/15 pt-3">
        <button
          type="submit"
          title={collapsed ? 'Sign out' : undefined}
          className={cn(item, 'cursor-pointer hover:bg-rose-300/10 hover:text-rose-200')}
        >
          <LogOut aria-hidden="true" className="size-[18px] shrink-0" strokeWidth={1.75} />
          <span className={labelClass}>Sign out</span>
        </button>
      </form>
    </div>
  );
}

export function AppNav({ children, payroll, auditLogs }: { children?: React.ReactNode; payroll: boolean; auditLogs: boolean }) {
  const [collapsed, setCollapsed] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const closeDrawer = () => drawer.current?.close();

  useEffect(() => {
    // Release the modal focus trap when the desktop sidebar takes over.
    const desktop = window.matchMedia('(min-width: 64rem)');
    desktop.addEventListener('change', closeDrawer);
    return () => desktop.removeEventListener('change', closeDrawer);
  }, []);

  return (
    <>
      <header className="sticky top-0 z-20 col-span-full flex items-center border-b bg-card px-2 sm:px-4">
        <Button
          variant="ghost"
          size="icon"
          className="hidden size-11 cursor-pointer rounded-full lg:inline-flex"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          aria-controls="sidebar"
          onClick={() => setCollapsed(!collapsed)}
        >
          <Menu aria-hidden="true" className="size-6" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-11 cursor-pointer rounded-full lg:hidden"
          aria-label="Open sidebar"
          aria-haspopup="dialog"
          aria-controls="mobile-sidebar"
          onClick={() => drawer.current?.showModal()}
        >
          <Menu aria-hidden="true" className="size-6" />
        </Button>
        <Link
          href="/dashboard"
          className="mr-auto ml-1 flex items-center gap-2 rounded-md font-bold tracking-tight text-slate-950 outline-none focus-visible:ring-2 focus-visible:ring-ring sm:ml-4 sm:gap-2.5 sm:text-[22px]"
        >
          <Image src="/icon.svg" alt="" width={40} height={40} unoptimized className="size-8 sm:size-10" />
          <span className="whitespace-nowrap">Kalinaw HRIS</span>
        </Link>
        {children}
      </header>

      <aside
        id="sidebar"
        className={cn(
          sidebarTheme,
          'sticky top-[var(--bar-height)] hidden h-[calc(100dvh-var(--bar-height))] overflow-x-hidden overflow-y-auto motion-safe:transition-[width] lg:block',
          collapsed ? 'w-16' : 'w-64',
        )}
      >
        <Sidebar payroll={payroll} auditLogs={auditLogs} collapsed={collapsed} />
      </aside>

      <dialog
        ref={drawer}
        id="mobile-sidebar"
        aria-label="Sidebar"
        closedby="any"
        className={cn(sidebarTheme, 'fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-60 max-w-[90vw] backdrop:bg-slate-950/35')}
      >
        <div className="flex h-[var(--bar-height)] items-center gap-2 border-b border-white/15 px-2 text-white">
          <Button variant="ghost" size="icon" className="size-11 cursor-pointer rounded-full hover:bg-white/10 hover:text-white" aria-label="Close sidebar" onClick={closeDrawer}>
            <X aria-hidden="true" className="size-5" />
          </Button>
          <Image src="/icon.svg" alt="" width={28} height={28} unoptimized />
          <span className="font-semibold tracking-tight">Kalinaw HRIS</span>
        </div>
        <div className="h-[calc(100%-var(--bar-height))] overflow-y-auto overscroll-contain">
          <Sidebar payroll={payroll} auditLogs={auditLogs} onNavigate={closeDrawer} />
        </div>
      </dialog>
    </>
  );
}
