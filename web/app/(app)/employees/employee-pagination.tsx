'use client';

import { useRouter } from 'next/navigation';
import { Pagination } from '@/components/ui/pagination';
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
  const href = (number: number) => employeeDirectoryHref(search, number, pageSize, options) + '#employee-results';

  return (
    <Pagination label="Employee pages" page={page} pageCount={pageCount}
      getPageHref={href} onPageChange={(number) => navigate('page', () => router.push(href(number)))} />
  );
}
