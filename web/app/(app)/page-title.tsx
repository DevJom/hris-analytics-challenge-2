import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function PageTitle({ className, ...props }: ComponentProps<'h1'>) {
  return (
    <h1 {...props} className={cn(
      'text-2xl font-semibold tracking-tight [@media(min-height:54rem)]:text-3xl [@media(min-height:58rem)]:sm:text-4xl',
      className,
    )} />
  );
}
