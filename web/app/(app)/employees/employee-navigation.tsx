'use client';

import { createContext, startTransition, useContext, useEffect, useOptimistic, useState, type ReactNode } from 'react';
import { TableBody } from '@/components/ui/table';
import { EmployeeSkeletonRows } from './employee-skeleton';

type Update = 'filter' | 'page';

const NavigationContext = createContext<{
  navigate: (type: Update, action: () => void) => void;
  active: Update | null;
  showSkeleton: boolean;
} | null>(null);

export function useEmployeeNavigation() {
  const navigation = useContext(NavigationContext);
  if (!navigation) throw new Error('Employee controls require EmployeeNavigation.');
  return navigation;
}

export function EmployeeNavigation({ children }: { children: ReactNode }) {
  // The newest action determines the indicator until its navigation completes.
  const [active, setActive] = useOptimistic<Update | null>(null);
  const [slow, setSlow] = useState(false);

  function navigate(type: Update, action: () => void) {
    startTransition(() => {
      setActive(type);
      action();
    });
  }

  useEffect(() => {
    if (active !== 'page') return;
    const timer = window.setTimeout(() => setSlow(true), 300);
    return () => {
      window.clearTimeout(timer);
      setSlow(false);
    };
  }, [active]);

  const showSkeleton = active === 'page' && slow;
  return (
    <NavigationContext.Provider value={{ navigate, active, showSkeleton }}>
      <span role="status" className="sr-only">
        {active === 'filter' ? 'Updating employees…' : showSkeleton && 'Loading employee page…'}
      </span>
      {children}
    </NavigationContext.Provider>
  );
}

export function EmployeeRows({ count, children }: { count: number; children: ReactNode }) {
  const { active, showSkeleton } = useEmployeeNavigation();
  return (
    <TableBody aria-busy={active !== null}>
      {showSkeleton ? <EmployeeSkeletonRows count={count} /> : children}
    </TableBody>
  );
}
