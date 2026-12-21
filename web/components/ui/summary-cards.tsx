import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SummaryCardsProps {
  label: string;
  className?: string;
  cards: { label: string; value: ReactNode; icon: LucideIcon }[];
}

export function SummaryCards({ label, className, cards }: SummaryCardsProps) {
  return (
    <dl className={cn('grid shrink-0 gap-2 @4xl:gap-4', className)} aria-label={label}>
      {cards.map(({ label, value, icon: Icon }) => (
        <div key={label} className="rounded-xl border border-brand-teal bg-linear-to-r from-brand-teal to-brand-deep px-3 py-2 text-white shadow-sm @lg:py-3 @4xl:px-5 @4xl:py-4">
          <dt className="flex items-center gap-2 text-xs font-medium @lg:text-sm">
            <Icon aria-hidden="true" className="size-4 shrink-0 text-brand-mint" />
            {label}
          </dt>
          <dd className="mt-1 text-sm font-semibold tracking-tight tabular-nums @xs:text-base @lg:text-lg @4xl:text-2xl">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
