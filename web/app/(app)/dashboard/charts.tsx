'use client';

import { useId, useState } from 'react';
import { AppWindow, Clock3, MessageSquareText, ShieldAlert } from 'lucide-react';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { activePercent, display, type Activity } from '@/lib/dashboard';

const cards = [
  { key: 'messagesSent', label: 'Messages sent', icon: MessageSquareText, unit: '' },
  { key: 'activeHours', label: 'Active hours', icon: Clock3, unit: 'h' },
  { key: 'restrictedMessages', label: 'Restricted messages', icon: ShieldAlert, unit: '' },
  { key: 'restrictedAppMinutes', label: 'Restricted app time', icon: AppWindow, unit: 'min' },
] as const;

const series = [
  cards[0], cards[1], { key: 'idleHours', label: 'Idle hours', unit: 'h' }, cards[2], cards[3],
] as const;

type Point = Activity & { date: string };

export function Summary({ totals }: { totals: Activity }) {
  return (
    <dl aria-label="Activity totals" className="grid grid-cols-2 gap-2.5 @min-[45rem]:grid-cols-4 @4xl:gap-4">
      {cards.map(({ key, label, icon: Icon, unit }) => (
        <div key={key} className="flex flex-col justify-between rounded-xl border border-brand-teal bg-linear-to-r from-brand-teal to-brand-deep px-3 py-3 text-white shadow-sm @lg:px-4 @4xl:px-5 @4xl:py-4">
          <dt className="flex items-center gap-2 text-xs font-medium @4xl:text-sm">
            <Icon aria-hidden="true" className="size-4 shrink-0 text-brand-mint" />{label}
          </dt>
          <dd className="mt-1.5 flex items-baseline gap-1 text-lg font-semibold tracking-tight tabular-nums @sm:text-xl @4xl:text-2xl">
            {display(totals[key])} {unit && <span className="text-sm font-medium text-brand-foreground">{unit}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function tickStep(max: number) {
  const rough = Math.max(1, max / 4);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  return Math.ceil(rough / magnitude * 2) / 2 * magnitude;
}

function Plot({ points, metric, monthly }: { points: Point[]; metric: typeof series[number]; monthly: boolean }) {
  const [cursor, setCursor] = useState<number | null>(null);
  const gradient = useId();
  const dates = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', ...(monthly ? { year: 'numeric' } : { day: 'numeric' }) });
  const labels = points.map(p => dates.format(new Date(p.date)));
  const step = tickStep(Math.max(...points.map(p => p[metric.key])));
  const x = (i: number) => points.length === 1 ? 50 : i * 100 / (points.length - 1);
  const y = (i: number) => 100 - points[i][metric.key] * 100 / (4 * step);
  const line = points.map((_, i) => x(i) + ',' + y(i)).join(' ');
  const ticks = Math.min(points.length, 6);
  const current = cursor === null ? null : Math.min(cursor, points.length - 1);
  const tooltip = (i: number) => labels[i] + ' · ' + display(points[i][metric.key]) + (metric.unit ? ' ' + metric.unit : '');
  if (!points.length) return <p className="m-auto text-sm text-muted-foreground">No trend data for this range.</p>;

  return (
    <div className="relative mt-5 mr-5 mb-7 ml-12 h-44 grow text-xs text-muted-foreground @container has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-ring">
      {[0, 1, 2, 3, 4].map(i => (
        <div key={i} className="absolute w-full border-t border-dashed" style={{ bottom: i * 25 + '%' }}>
          <span className="absolute right-full mr-2 -translate-y-1/2 tabular-nums">{display(i * step)}</span>
        </div>
      ))}
      <svg aria-hidden="true" className="absolute size-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs><linearGradient id={gradient} x2="0" y2="1">
          <stop stopColor="#22b6a1" stopOpacity=".33" /><stop offset="100%" stopColor="#22b6a1" stopOpacity=".02" />
        </linearGradient></defs>
        <polygon points={'0,100 ' + line + ' 100,100'} fill={points.length > 1 ? 'url(#' + gradient + ')' : 'none'} />
        <polyline points={line} fill="none" stroke="#098275" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      </svg>
      {points.length <= 35 && points.map((p, i) => (
        <span key={p.date} aria-hidden="true" className="absolute size-1.5 -translate-1/2 rounded-full border border-white bg-primary"
          style={{ left: x(i) + '%', top: y(i) + '%' }} />
      ))}
      {Array.from({ length: ticks }, (_, n) => {
        const i = Math.round(n * (points.length - 1) / Math.max(1, ticks - 1));
        return (
          <span key={i} className={'absolute top-full mt-2 -translate-x-1/2 whitespace-nowrap ' +
            (n === 0 || n === ticks - 1 || n === Math.floor(ticks / 2) ? '' : 'hidden @sm:block')}
            style={{ left: x(i) + '%' }}>{labels[i]}</span>
        );
      })}
      {current !== null && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 z-10 border-l border-dashed border-brand-teal/50" style={{ left: x(current) + '%' }}>
          <span className="absolute size-3 -translate-1/2 rounded-full border-2 border-white bg-primary shadow" style={{ top: y(current) + '%' }} />
          <span className="absolute rounded-md bg-brand-deep px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-white shadow"
            style={{ top: y(current) + '%', transform: 'translate(-' + x(current) + '%, ' + (y(current) < 25 ? '12px' : 'calc(-100% - 12px)') + ')' }}>
            {tooltip(current)}
          </span>
        </div>
      )}
      <input type="range" aria-label={metric.label + ' trend'} min={0} max={points.length - 1}
        value={current ?? 0} aria-valuetext={tooltip(current ?? 0)}
        onChange={e => setCursor(Number(e.target.value))} onFocus={() => setCursor(i => i ?? 0)}
        onBlur={() => setCursor(null)} onKeyDown={e => { if (e.key === 'Escape') setCursor(null); }}
        onPointerMove={e => {
          const rect = e.currentTarget.getBoundingClientRect();
          const fraction = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          setCursor(Math.round(fraction * (points.length - 1)));
        }}
        onPointerLeave={e => { if (!e.currentTarget.matches(':focus-visible')) setCursor(null); }}
        className="absolute inset-0 size-full cursor-crosshair opacity-0" />
    </div>
  );
}

export function Trends({ trend, monthly }: { trend: Point[]; monthly: boolean }) {
  const [label, setLabel] = useState<string>('Messages sent');
  const metric = series.find(s => s.label === label) ?? series[0];
  return (
    <section aria-label="Activity trends" className="flex min-w-0 flex-col rounded-xl border bg-card p-4 shadow-sm @lg:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold text-brand-deep">Activity trends</h2>
          <p className="text-xs text-muted-foreground">{monthly ? 'Monthly' : 'Daily'} totals{metric.unit ? ' (' + metric.unit + ')' : ''}</p>
        </div>
        <div className="w-full @md:w-52">
          <SearchableSelect label="Trend metric" name="metric" searchLabel="Search metrics" choices={series.map(s => s.label)}
            value={label} onChange={setLabel} />
        </div>
      </div>
      <Plot key={label} points={trend} metric={metric} monthly={monthly} />
    </section>
  );
}

export function TimeBreakdown({ totals }: { totals: Activity }) {
  const percent = activePercent(totals);
  return (
    <section aria-label="Active vs idle" className="flex flex-col rounded-xl border bg-card p-4 shadow-sm @lg:p-5">
      <h2 className="font-semibold text-brand-deep">Active vs. idle</h2>
      <p className="text-xs text-muted-foreground">{display(totals.activeHours + totals.idleHours)} hours clocked in</p>
      <div className="flex grow flex-wrap items-center justify-evenly gap-4 pt-4 @min-[45rem]:flex-col">
        <div className="grid size-40 shrink-0 place-items-center rounded-full @5xl:size-44"
          style={{ background: percent === null ? 'var(--muted)' : 'conic-gradient(#11756f ' + percent + '%, #8ee5d5 0)' }}>
          <div className="grid size-[76%] place-content-center rounded-full bg-card text-center text-brand-deep">
            <strong className="text-2xl font-semibold tracking-tight">{percent === null ? '—' : display(percent) + '%'}</strong>
            <span className="text-xs text-muted-foreground">{percent === null ? 'No hours' : 'Active'}</span>
          </div>
        </div>
        <dl className="flex w-full flex-wrap justify-around gap-3 text-sm @lg:w-auto @lg:flex-col @min-[45rem]:w-full @min-[45rem]:flex-row">
          {(['activeHours', 'idleHours'] as const).map(key => (
            <div key={key}>
              <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className={'size-2.5 rounded-full ' + (key === 'activeHours' ? 'bg-[#11756f]' : 'bg-[#8ee5d5]')} />
                {key === 'activeHours' ? 'Active' : 'Idle'}
                {percent !== null && <span>{display(key === 'activeHours' ? percent : 100 - percent)}%</span>}
              </dt>
              <dd className="mt-0.5 font-semibold text-brand-deep tabular-nums">{display(totals[key])} h</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
