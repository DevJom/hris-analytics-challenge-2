'use server';

import { redirect } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import type { DirectoryEmployee, DirectoryOptions } from '@/lib/employee-directory';
import { employeeCsv } from '@/lib/employee-export';
import { clearSession } from '@/lib/session';

export async function exportEmployees(search: string, options: DirectoryOptions) {
  try {
    const { data } = await api<{ data: DirectoryEmployee[] }>('/employees/export');
    const csv = employeeCsv(data, { ...options, search });
    return csv ? { csv } : { error: 'No matching employees. Refresh the directory and try again.' };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      // Server action redirects can render sign-in without a separate browser GET.
      await clearSession();
      redirect('/login?expired=1');
    }
    if (error instanceof ApiError && error.status === 403) return { error: 'Only HR and admins can export.' };
    return { error: 'Could not export employees. Please try again.' };
  }
}
