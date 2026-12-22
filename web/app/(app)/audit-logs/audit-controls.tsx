'use client';

import { createContext, useContext, useEffect, useId, useOptimistic, useRef, useState, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, CalendarDays, ChevronDown, LoaderCircle, RefreshCw, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { auditActivities, auditDatePreset, auditFilterIssue, auditHref, auditRoles } from '@/lib/audit-logs';
import styles from './audit.module.css';

function useNavigationState(params: Record<string, string>) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [filters, setFilters] = useOptimistic(params);
  const [issue, setIssue] = useState<ReturnType<typeof auditFilterIssue>>(null);
  const search = useRef<HTMLInputElement>(null);
  const from = useRef<HTMLInputElement>(null);
  const to = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const focusTarget = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (pending || !focusTarget.current) return;
    const target = focusTarget.current;
    focusTarget.current = null;
    if (target.isConnected && document.activeElement === document.body) target.focus({ preventScroll: true });
  }, [pending, params]);

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (pending || timer.current !== undefined) return;
    if (search.current) search.current.value = params.search ?? '';
    if (from.current) from.current.value = params.dateFrom ?? '';
    if (to.current) to.current.value = params.dateTo ?? '';
  }, [params.search, params.dateFrom, params.dateTo, pending]);

  function navigate(changes: Record<string, string>, page = 1, replace = true) {
    clearTimeout(timer.current);
    timer.current = undefined;
    const next = { ...filters, search: search.current?.value.trim() ?? filters.search ?? '',
      dateFrom: from.current?.value ?? filters.dateFrom ?? '', dateTo: to.current?.value ?? filters.dateTo ?? '', ...changes };
    const invalid = auditFilterIssue(next)
      ?? (from.current?.validity.badInput || to.current?.validity.badInput
        ? { field: 'dates' as const, message: 'Enter a complete, valid date.' } : null);
    setIssue(invalid);
    if (invalid) return;
    if (auditHref(next, page) === auditHref(params, Number(params.page ?? 1))) return;
    focusTarget.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    start(() => {
      setFilters({ ...next, page: String(page) });
      const href = auditHref(next, page);
      if (replace) router.replace(href, { scroll: false });
      else router.push(href, { scroll: false });
    });
  }

  function schedule() {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => navigate({}), 250);
  }

  function reset() {
    if (search.current) { search.current.value = ''; search.current.focus(); }
    if (from.current) from.current.value = '';
    if (to.current) to.current.value = '';
    navigate({ search: '', dateFrom: '', dateTo: '', viewerRole: '', accessLevel: '', endpoint: '', sort: 'newest' });
  }

  function preset(value: 'today' | 'week' | 'all') {
    const dates = auditDatePreset(value, new Date());
    if (from.current) from.current.value = dates.dateFrom;
    if (to.current) to.current.value = dates.dateTo;
    navigate(dates);
  }

  function refresh() {
    clearTimeout(timer.current);
    timer.current = undefined;
    setIssue(null);
    if (search.current) search.current.value = params.search ?? '';
    if (from.current) from.current.value = params.dateFrom ?? '';
    if (to.current) to.current.value = params.dateTo ?? '';
    start(() => router.refresh());
  }

  return { filters, pending, error: issue?.message ?? '', issue, search, from, to, navigate, schedule, reset, preset, refresh };
}

const Navigation = createContext<ReturnType<typeof useNavigationState> | null>(null);
export function useAuditNavigation() {
  const value = useContext(Navigation);
  if (!value) throw new Error('Audit controls need AuditNavigation.');
  return value;
}
export function AuditNavigation({ params, children }: { params: Record<string, string>; children: ReactNode }) {
  const value = useNavigationState(params);
  return <Navigation.Provider value={value}><div className={styles.workspace} aria-busy={value.pending}>
    {children}<span className="sr-only" role="status">{value.pending ? 'Updating audit logs' : ''}</span>
  </div></Navigation.Provider>;
}

export function AuditRefresh() {
  const { pending, refresh } = useAuditNavigation();
  return <Button type="button" variant="outline" aria-disabled={pending} onClick={() => { if (!pending) refresh(); }}
    className="cursor-pointer" aria-busy={pending}>
    <RefreshCw aria-hidden="true" className={pending ? 'size-4 animate-spin' : 'size-4'} /> Refresh
  </Button>;
}

export function AuditAccessTabs() {
  const { filters, navigate } = useAuditNavigation();
  return <div className={styles.tabs} role="group" aria-label="Filter access level">
    {[['', 'All access'], ['MASKED', 'Masked'], ['FULL', 'Full']].map(([value, label]) =>
      <button type="button" key={value} aria-pressed={(filters.accessLevel ?? '') === value} onClick={() => navigate({ accessLevel: value })}>{label}</button>)}
  </div>;
}

export function AuditFilters() {
  const { filters, pending, error, issue, search, from, to, navigate, schedule, reset, preset } = useAuditNavigation();
  const id = useId();
  const popover = useRef<HTMLDivElement>(null);
  const active = Boolean(error || filters.search || filters.viewerRole || filters.accessLevel || filters.endpoint || filters.dateFrom || filters.dateTo || filters.sort === 'oldest');
  const dateLabel = !filters.dateFrom && !filters.dateTo ? 'All dates' : filters.dateFrom === filters.dateTo ? filters.dateFrom : 'Custom range';
  return <>
    <form action="/audit-logs" method="get" role="search" aria-label="Audit history filters" noValidate className={styles.toolbar}
      onSubmit={event => { event.preventDefault(); navigate({}); }}>
      <button hidden type="submit">Search audit history</button>
      <label className={`${styles.field} ${styles['search-field']}`} htmlFor="audit-search"><span>Viewer or employee ID</span><span className={styles.search}>
        {pending ? <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" /> : <Search aria-hidden="true" />}
        <Input id="audit-search" ref={search} name="search" type="search" inputMode="numeric" maxLength={32} defaultValue={filters.search ?? ''}
          placeholder="Search by numeric ID" onChange={schedule} aria-invalid={issue?.field === 'search'} aria-describedby={issue?.field === 'search' ? 'audit-filter-notice' : undefined} />
      </span></label>
      <label className={styles.field} htmlFor="audit-role"><span>Viewer role</span><select id="audit-role" name="viewerRole" value={filters.viewerRole ?? ''} onChange={event => navigate({ viewerRole: event.currentTarget.value })}>
        <option value="">All roles</option>{Object.entries(auditRoles).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <label className={styles.field} htmlFor="audit-activity"><span>Activity</span><select id="audit-activity" name="endpoint" value={filters.endpoint ?? ''} onChange={event => navigate({ endpoint: event.currentTarget.value })}>
        <option value="">All activities</option>{Object.entries(auditActivities).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <div className={`${styles.field} ${styles['date-field']}`}><span>Date range</span><button type="button" className={styles['date-button']} popoverTarget={id} aria-label={`Date range: ${dateLabel}`}
        data-invalid={issue?.field === 'dates'} aria-describedby={issue?.field === 'dates' ? 'audit-filter-notice' : undefined}>
        <CalendarDays aria-hidden="true" /><span>{dateLabel}</span><ChevronDown aria-hidden="true" />
      </button><div id={id} popover="auto" ref={popover} className={styles['date-popover']}>
        <h3 className="text-sm font-semibold text-brand-deep">Filter by date</h3>
        <div className={styles['date-shortcuts']}>{[['today', 'Today'], ['week', 'Last 7 days'], ['all', 'All dates']].map(([value, label]) =>
          <button type="button" key={value} onClick={() => { preset(value as 'today' | 'week' | 'all'); popover.current?.hidePopover(); }}>{label}</button>)}</div>
        <div className={styles['date-inputs']}><label htmlFor="audit-from">From<Input id="audit-from" type="date" name="dateFrom" ref={from} defaultValue={filters.dateFrom ?? ''}
          onBlur={() => navigate({})} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); navigate({}); } }}
          aria-invalid={issue?.field === 'dates'} aria-describedby={issue?.field === 'dates' ? 'audit-date-notice' : undefined} /></label>
          <label htmlFor="audit-to">To<Input id="audit-to" type="date" name="dateTo" ref={to} defaultValue={filters.dateTo ?? ''}
            onBlur={() => navigate({})} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); navigate({}); } }}
            aria-invalid={issue?.field === 'dates'} aria-describedby={issue?.field === 'dates' ? 'audit-date-notice' : undefined} /></label></div>
        <p className="mt-3 text-xs text-muted-foreground">Philippine time. Typed dates apply when you leave the field or press Enter.</p>
        {issue?.field === 'dates' && <p id="audit-date-notice" role="alert" className={`mt-2 text-xs ${styles.error}`}>{error}</p>}
      </div></div>
      <button type="button" className={styles.clear} disabled={!active} onClick={reset}>Clear filters</button>
    </form>
    {(error || active) && <p id="audit-filter-notice" className={`${styles.notice} ${error ? styles.error : ''}`} role={error ? 'alert' : 'status'}>
      {error || 'Showing matching records. Summary totals reflect the applied filters.'}
    </p>}
  </>;
}

export function AuditSort() {
  const { filters, navigate, pending } = useAuditNavigation();
  const oldest = filters.sort === 'oldest';
  return <button type="button" onClick={() => { if (!pending) navigate({ sort: oldest ? 'newest' : 'oldest' }); }} aria-disabled={pending}
    className="inline-flex h-10 cursor-pointer items-center gap-1.5 hover:text-brand-mint focus-visible:outline-2 focus-visible:-outline-offset-2"
    aria-label={oldest ? 'Date and time, oldest first. Sort newest first' : 'Date and time, newest first. Sort oldest first'}>
    Date &amp; time{oldest ? <ArrowUp aria-hidden="true" className="size-3.5 text-brand-mint" /> : <ArrowDown aria-hidden="true" className="size-3.5 text-brand-mint" />}
  </button>;
}

export function AuditPageSize({ limit }: { limit: number }) {
  const { filters, navigate, pending } = useAuditNavigation();
  return <select className={styles['page-size']} aria-label="Rows per page" aria-busy={pending} value={filters.limit ?? String(limit)} onChange={event => navigate({ limit: event.currentTarget.value })}>
    {[10, 20, 50, 100].map(size => <option key={size} value={size}>{size} per page</option>)}
  </select>;
}
