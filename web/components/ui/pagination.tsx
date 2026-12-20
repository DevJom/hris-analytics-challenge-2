import { Fragment, type ReactNode } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface PaginationProps {
  label: string;
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  getPageHref?: (page: number) => string;
}

export function Pagination({ label, page, pageCount, onPageChange, getPageHref }: PaginationProps) {
  if (pageCount <= 1) return null;

  // Keep the first and last page visible around a sliding window of up to three pages.
  const middleCount = Math.min(3, pageCount - 2);
  const firstMiddlePage = Math.min(Math.max(2, page - 1), pageCount - middleCount);
  const middlePages = Array.from({ length: middleCount }, (_, index) => firstMiddlePage + index);
  const pages = [1, ...middlePages, pageCount];

  function control(number: number, name: string, content: ReactNode) {
    const disabled = number < 1 || number > pageCount;
    const props = {
      'aria-label': name,
      'aria-current': number === page ? 'page' as const : undefined,
    };
    const style = 'size-10 cursor-pointer rounded-lg border tabular-nums aria-[current=page]:border-brand-teal aria-[current=page]:bg-brand-teal aria-[current=page]:font-semibold aria-[current=page]:text-white aria-[current=page]:hover:bg-brand-deep aria-[current=page]:hover:text-white';

    if (getPageHref && !disabled) {
      return (
        <Button variant="ghost" size="icon" className={style} asChild>
          <Link {...props} href={getPageHref(number)} prefetch={false} onNavigate={(event) => {
            event.preventDefault();
            onPageChange(number);
          }}>{content}</Link>
        </Button>
      );
    }
    return (
      <Button {...props} type="button" variant="ghost" size="icon" className={style} disabled={disabled} onClick={() => onPageChange(number)}>
        {content}
      </Button>
    );
  }

  return (
    <nav aria-label={label} className="ml-auto flex items-center gap-1.5">
      {control(page - 1, 'Previous page', <ChevronLeft aria-hidden="true" className="size-5" />)}
      <div className="hidden items-center gap-1.5 @3xl:flex">
        {pages.map((number, index) => (
          <Fragment key={number}>
            {index > 0 && number - pages[index - 1] > 1 && (
              <span aria-hidden="true" className="px-1 text-sm text-muted-foreground">&hellip;</span>
            )}
            {control(number, 'Page ' + number, number)}
          </Fragment>
        ))}
      </div>
      {control(page + 1, 'Next page', <ChevronRight aria-hidden="true" className="size-5" />)}
    </nav>
  );
}
