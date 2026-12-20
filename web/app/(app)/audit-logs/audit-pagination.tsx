'use client';

import { useRouter } from 'next/navigation';
import { Pagination } from '@/components/ui/pagination';
import { auditHref } from '@/lib/audit-logs';

export function AuditPagination({ page, pageCount, params }: {
  page: number; pageCount: number; params: Record<string, string>;
}) {
  const router = useRouter();
  return <Pagination label="Audit log pages" page={page} pageCount={pageCount}
    onPageChange={number => router.push(auditHref(params, number))}
    getPageHref={number => auditHref(params, number)} />;
}
