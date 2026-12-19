'use client';

import { Fragment } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { employeeDirectoryHref, type DirectoryOptions, type EmployeePageSize } from '@/lib/employee-directory';
import { useEmployeeNavigation } from './employee-navigation';

interface EmployeePaginationProps {
  search: string;
  page: number;
  pageCount: number;
  pageSize: EmployeePageSize;
  options: DirectoryOptions;
}

export function EmployeePagination({ search, page, pageCount, pageSize, options }: EmployeePaginationProps) {
  const router = useRouter();
  const { navigate } = useEmployeeNavigation();
  if (pageCount <= 1) return null;

  const middleCount = Math.min(3, pageCount - 2);
  const firstMiddlePage = Math.min(Math.max(2, page - 1), pageCount - middleCount);
  const middlePages = Array.from({ length: middleCount }, (_, index) => firstMiddlePage + index);
  const pages = [1, ...middlePages, pageCount];
  function pageLink(number: number) {
    const href = employeeDirectoryHref(search, number, pageSize, options) + '#employee-results';
    return {
      href,
      prefetch: false,
      onNavigate(event: { preventDefault(): void }) {
        event.preventDefault();
        navigate('page', () => router.push(href));
      },
    };
  }

  return (
    <nav aria-label="Employee pages" className="ml-auto flex items-center gap-1.5 [&_[data-slot=button]]:size-10 [&_[data-slot=button]]:rounded-lg [&_[data-slot=button]]:border">
      {page === 1 ? (
        <Button type="button" variant="ghost" size="icon" className="size-11" disabled aria-label="Previous page">
          <ChevronLeft aria-hidden="true" className="size-5" />
        </Button>
      ) : (
        <Button asChild variant="ghost" size="icon" className="size-11">
          <Link {...pageLink(page - 1)} aria-label="Previous page" title="Previous page">
            <ChevronLeft aria-hidden="true" className="size-5" />
          </Link>
        </Button>
      )}

      <div className="hidden items-center gap-1.5 @3xl:flex">
        {pages.map((number, index) => (
          <Fragment key={number}>
            {index > 0 && number - pages[index - 1] > 1 && (
              <span aria-hidden="true" className="px-1 text-sm text-muted-foreground">&hellip;</span>
            )}
            <Button
              asChild
              size="icon"
              variant="ghost"
              className="tabular-nums aria-[current=page]:border-brand-teal aria-[current=page]:bg-brand-teal
                aria-[current=page]:font-semibold aria-[current=page]:text-white
                aria-[current=page]:hover:bg-brand-deep aria-[current=page]:hover:text-white"
            >
              <Link
                {...pageLink(number)}
                aria-label={'Page ' + number}
                aria-current={number === page ? 'page' : undefined}
              >
                {number}
              </Link>
            </Button>
          </Fragment>
        ))}
      </div>

      {page === pageCount ? (
        <Button type="button" variant="ghost" size="icon" className="size-11" disabled aria-label="Next page">
          <ChevronRight aria-hidden="true" className="size-5" />
        </Button>
      ) : (
        <Button asChild variant="ghost" size="icon" className="size-11">
          <Link {...pageLink(page + 1)} aria-label="Next page" title="Next page">
            <ChevronRight aria-hidden="true" className="size-5" />
          </Link>
        </Button>
      )}
    </nav>
  );
}
