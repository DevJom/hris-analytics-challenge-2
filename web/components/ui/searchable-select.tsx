'use client';

import { Combobox } from '@base-ui/react/combobox';
import { Check, ChevronDown, Search, type LucideIcon } from 'lucide-react';

interface SearchableSelectProps {
  name: string;
  label: string;
  allLabel?: string;
  searchLabel: string;
  choices: string[];
  value: string;
  icon?: LucideIcon;
  formatOption?: (value: string) => string;
  onChange: (value: string) => void;
}

export function SearchableSelect({
  name, label, allLabel, searchLabel, choices, value, icon: Icon, formatOption, onChange,
}: SearchableSelectProps) {
  const optionLabel = (item: string) => item ? (formatOption?.(item) ?? item) : (allLabel ?? '');
  const selectedLabel = optionLabel(value);
  return (
    <Combobox.Root
      name={name}
      items={allLabel ? ['', ...choices] : choices}
      itemToStringLabel={optionLabel}
      value={value}
      onValueChange={(item) => onChange(item ?? '')}
      autoHighlight
    >
      <Combobox.Trigger
        type="button"
        aria-label={`${label}, ${selectedLabel}`}
        title={selectedLabel}
        className="flex h-11 w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 text-left text-sm shadow-xs hover:border-brand-teal focus-visible:outline-2 focus-visible:outline-ring data-popup-open:border-brand-teal data-popup-open:ring-2 data-popup-open:ring-brand-teal/15"
      >
        <span className="flex min-w-0 items-center gap-2">
          {Icon && <Icon aria-hidden="true" className="size-4 shrink-0 text-brand-teal" />}
          <span className="truncate">{selectedLabel}</span>
        </span>
        <ChevronDown aria-hidden="true" className="size-4 shrink-0" />
      </Combobox.Trigger>
      <Combobox.Portal>
        <Combobox.Positioner align="start" sideOffset={6} className="z-30">
          <Combobox.Popup className="flex max-h-[min(20rem,var(--available-height))] w-[max(16rem,var(--anchor-width))] max-w-[var(--available-width)] flex-col overflow-hidden rounded-xl border bg-card text-sm text-card-foreground shadow-lg">
            <div className="flex shrink-0 items-center gap-2 border-b px-3">
              <Search aria-hidden="true" className="size-4 text-brand-teal" />
              <Combobox.Input
                aria-label={searchLabel}
                placeholder={searchLabel}
                className="h-11 min-w-0 flex-1 text-base outline-none placeholder:text-muted-foreground sm:text-sm"
              />
            </div>
            <Combobox.Empty className="px-3 py-5 text-center text-muted-foreground empty:hidden">
              No matches found
            </Combobox.Empty>
            <Combobox.List className="max-h-62 min-h-0 overflow-y-auto overscroll-contain p-1 empty:p-0">
              {(item: string) => (
                <Combobox.Item
                  key={item}
                  value={item}
                  className="flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 outline-none select-none data-highlighted:bg-accent data-highlighted:ring-1 data-highlighted:ring-brand-teal/25 data-highlighted:ring-inset data-selected:bg-brand-mint/35 data-selected:font-medium data-selected:text-brand-ink"
                >
                  {optionLabel(item)}
                  <Combobox.ItemIndicator>
                    <Check aria-hidden="true" className="size-4 text-brand-teal" />
                  </Combobox.ItemIndicator>
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
