'use client';

import { useOptimistic } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import { employeeDirectoryHref, EMPLOYEE_PAGE_SIZES, resolveEmployeePageSize, type DirectoryOptions, type EmployeePageSize } from '@/lib/employee-directory';
import { useEmployeeNavigation } from './employee-navigation';

interface EmployeePageSizeProps {
  search: string;
  pageSize: EmployeePageSize;
  options: DirectoryOptions;
}

export function EmployeePageSizeControl({ search, pageSize, options }: EmployeePageSizeProps) {
  const router = useRouter();
  const { active, navigate } = useEmployeeNavigation();
  const [selectedSize, setSelectedSize] = useOptimistic(pageSize);

  return (
    <div className="relative shrink-0">
      <select
        aria-label="Rows per page"
        aria-busy={active === 'page'}
        value={selectedSize}
        className="h-11 cursor-pointer appearance-none rounded-md border border-input bg-card pl-3 pr-8 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring forced-colors:appearance-auto"
        onChange={(event) => {
          const nextSize = resolveEmployeePageSize(event.currentTarget.value);
          navigate('page', () => {
            setSelectedSize(nextSize);
            router.push(employeeDirectoryHref(search, 1, nextSize, options) + '#employee-results');
          });
        }}
      >
        {EMPLOYEE_PAGE_SIZES.map((size) => (
          <option key={size} value={size}>{size} per page</option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 forced-colors:hidden"
      />
    </div>
  );
}
