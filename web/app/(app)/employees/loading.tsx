import { Table, TableBody } from '@/components/ui/table';
import { DEFAULT_EMPLOYEE_PAGE_SIZE } from '@/lib/employee-directory';
import { DirectoryFrame, DirectorySummary, DirectoryTableHeader } from './directory-layout';
import { EmployeeSearch } from './employee-search';
import { EmployeeSkeletonRows, Skeleton } from './employee-skeleton';

export default function EmployeesLoading() {
  return (
    <DirectoryFrame summary={<DirectorySummary />}>
      <span className="sr-only" role="status">Loading employees…</span>
      <EmployeeSearch
        search="" pageSize={DEFAULT_EMPLOYEE_PAGE_SIZE} options={{}} teams={[]} positions={[]} statuses={[]}
      />
      <Table aria-busy="true" aria-label="Employee directory" className="text-[13px] leading-5 [&_thead]:text-sm">
        <DirectoryTableHeader loading />
        <TableBody>
          <EmployeeSkeletonRows count={DEFAULT_EMPLOYEE_PAGE_SIZE} />
        </TableBody>
      </Table>
      <div aria-hidden="true" className="mt-2 flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-t pt-2">
        <div className="flex h-11 items-center"><Skeleton className="h-3 w-32" /></div>
        <Skeleton className="h-11 w-28 rounded-lg" />
        <div className="ml-auto flex gap-1.5">
          {Array.from({ length: 7 }, (_, index) => (
            <Skeleton key={index} className={index < 2 ? 'size-10 rounded-lg' : 'hidden size-10 rounded-lg @3xl:block'} />
          ))}
        </div>
      </div>
    </DirectoryFrame>
  );
}
