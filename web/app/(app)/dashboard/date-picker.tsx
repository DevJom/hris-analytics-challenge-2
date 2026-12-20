'use client';

import { useRef, useState } from 'react';
import { Popover } from '@base-ui/react/popover';
import { CalendarDays, CalendarRange, Check, ChevronDown, Clock3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { rangeError, rangeLabel, type DashboardRange } from '@/lib/dashboard';

const months = ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'].map((label, i) => ({
  label: label + ' 2026',
  from: new Date(Date.UTC(2026, i + 5, 1)).toISOString().slice(0, 10),
  to: new Date(Date.UTC(2026, i + 6, 0)).toISOString().slice(0, 10),
}));
const fullRange = { from: months[0].from, to: months[months.length - 1].to };
const presetStyle = 'flex min-h-10 cursor-pointer items-center justify-center rounded-lg border border-input bg-card font-medium text-brand-deep hover:border-brand-teal/50 hover:bg-accent focus-visible:outline-ring aria-pressed:border-brand-teal aria-pressed:bg-brand-mint/30 aria-pressed:font-semibold aria-pressed:text-brand-teal';

export function DatePicker({ range, onApply }: {
  range: DashboardRange;
  onApply: (next: DashboardRange) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(range);
  const popup = useRef<HTMLDivElement>(null);
  const error = rangeError(draft);
  const selected = ({ from, to }: DashboardRange) => draft.from === from && draft.to === to;

  function apply(next: DashboardRange) {
    setOpen(false);
    onApply(next);
  }

  return (
    <Popover.Root open={open} onOpenChange={value => {
      if (value) setDraft(range);
      setOpen(value);
    }}>
      <Popover.Trigger className="group flex h-11 w-full cursor-pointer items-center gap-2 rounded-lg border border-input bg-card px-3 text-sm shadow-xs hover:border-brand-teal focus-visible:outline-ring aria-expanded:border-brand-teal aria-expanded:ring-2 aria-expanded:ring-brand-teal/10"
        aria-label={'Date range, ' + rangeLabel(range)}>
        <CalendarDays className="size-4 shrink-0 text-brand-teal" />
        <span className="truncate">{rangeLabel(range)}</span>
        <ChevronDown className="ml-auto size-4 shrink-0 group-aria-expanded:rotate-180" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={6} align="start" className="z-30">
          <Popover.Popup ref={popup} aria-label="Date range"
            initialFocus={() => popup.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]') ?? popup.current}
            className="@container max-h-[var(--available-height)] w-96 max-w-[var(--available-width)] overflow-auto rounded-xl border bg-card text-sm shadow-lg">
            <form onSubmit={event => { event.preventDefault(); if (!error) apply(draft); }}>
              <div className="border-b p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-semibold text-brand-deep">Quick ranges</h2>
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock3 aria-hidden className="size-3.5" /> Manila time
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {months.map(month => (
                    <button key={month.from} type="button" aria-pressed={selected(month)}
                      className={presetStyle + ' gap-1 px-1 text-xs @min-[21rem]:text-sm'}
                      onClick={() => apply({ from: month.from, to: month.to })}>
                      {selected(month) && <Check aria-hidden className="size-3.5 shrink-0" />}
                      {month.label}
                    </button>
                  ))}
                  <button type="button" aria-pressed={selected(fullRange)} onClick={() => apply(fullRange)}
                    className={presetStyle + ' col-span-3 gap-2 px-3'}>
                    <CalendarRange aria-hidden className="size-4 text-brand-teal" />
                    All 6 months
                    <span className="ml-auto text-xs font-normal text-muted-foreground">Jun – Nov 2026</span>
                    {selected(fullRange) && <Check aria-hidden className="size-4" />}
                  </button>
                </div>
              </div>
              <div className="p-4">
                <div className="grid gap-3 @min-[22rem]:grid-cols-2">
                  {(['from', 'to'] as const).map(field => (
                    <label key={field} className="grid min-w-0 gap-1.5 text-xs font-medium text-brand-deep">
                      {field === 'from' ? 'Start date' : 'End date'}
                      <Input type="date" required min="0001-01-01" max="9999-12-31"
                        className="h-10 rounded-lg bg-card px-2 font-normal tabular-nums shadow-none"
                        value={draft[field]} onChange={event => setDraft({ ...draft, [field]: event.target.value })} />
                    </label>
                  ))}
                </div>
                {error && <p role="alert" className="mt-2 text-xs text-destructive">{error}</p>}
                <div className="mt-4 flex justify-end gap-2">
                  <Button type="button" variant="ghost" className="h-10 cursor-pointer rounded-lg text-brand-teal"
                    onClick={() => setOpen(false)}>Cancel</Button>
                  <Button type="submit" disabled={!!error} className="h-10 cursor-pointer rounded-lg bg-brand-teal hover:bg-brand-deep">Apply dates</Button>
                </div>
              </div>
            </form>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
