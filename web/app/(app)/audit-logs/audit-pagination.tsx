'use client';

import { Pagination } from '@/components/ui/pagination';
import { auditHref } from '@/lib/audit-logs';
import { useAuditNavigation } from './audit-controls';

export function AuditPagination({ page, pageCount }: {
  page: number; pageCount: number;
}) {
  const { filters, navigate, pending } = useAuditNavigation();
  return <div className="ml-auto" inert={pending}><Pagination label="Audit log pages" page={page} pageCount={pageCount}
    onPageChange={number => navigate({}, number, false)}
    getPageHref={number => auditHref(filters, number)} /></div>;
}
