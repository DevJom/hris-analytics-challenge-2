import { TableCell, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';

export function Skeleton({ className }: { className: string }) {
  return <span aria-hidden="true" className={cn('block rounded-md bg-brand-teal/10 motion-safe:animate-pulse', className)} />;
}

export function EmployeeSkeletonRows({ count }: { count: number }) {
  return Array.from({ length: count }, (_, index) => (
    <TableRow key={index} aria-hidden="true" data-skeleton="employee" className="border-brand-teal/10 even:bg-brand-teal/3 hover:bg-transparent">
      <TableCell className="w-full @2xl:w-[38%] @2xl:py-(--row-padding) @2xl:pl-4 @4xl:w-[22%]">
        <div className="flex items-center gap-2.5">
          <Skeleton className="size-9 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1">
            <div className="flex h-5 items-center">
              <Skeleton className={index % 3 === 1 ? 'h-3 w-20' : index % 3 === 2 ? 'h-3 w-28' : 'h-3 w-24'} />
            </div>
            <div className="flex h-[1.375rem] items-center gap-2 @lg:h-4">
              <Skeleton className="h-2.5 w-12" />
              <Skeleton className="h-5 w-16 rounded-full @lg:hidden" />
            </div>
            <Skeleton className="my-2 h-3 w-4/5 @2xl:hidden" />
            <Skeleton className="mt-2 mb-1 h-3 w-11/12 @4xl:hidden" />
          </div>
        </div>
      </TableCell>
      <TableCell className="hidden @2xl:table-cell @4xl:w-[18%]"><Skeleton className="h-3 w-2/3" /></TableCell>
      <TableCell className="hidden @2xl:table-cell @4xl:w-[23%]"><Skeleton className="h-3 w-3/4" /></TableCell>
      <TableCell className="hidden @4xl:table-cell"><Skeleton className="h-3 w-5/6" /></TableCell>
      <TableCell className="hidden w-24 @lg:table-cell"><Skeleton className="mx-auto h-5 w-16 rounded-full" /></TableCell>
      <TableCell className="w-12 p-0 @2xl:pr-2">
        <div className="grid size-10 place-items-center"><Skeleton className="h-1.5 w-4 rounded-full" /></div>
      </TableCell>
    </TableRow>
  ));
}
