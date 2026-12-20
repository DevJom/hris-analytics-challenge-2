'use client';

import { useRef } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { auditActivities, auditRoles, auditTime, type AuditRecord } from '@/lib/audit-logs';

export function AuditDetails({ record }: { record: AuditRecord }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const fields = [
    ['Audit ID', record.id], ['Date and Time', auditTime(record.accessedAt)],
    ['Viewer ID', String(record.viewerId)], ['Viewer Role', auditRoles[record.viewerRole] ?? record.viewerRole],
    ['Employee ID', String(record.employeeId)], ['Activity', auditActivities[record.endpoint] ?? record.endpoint],
    ['Access Level', record.accessLevel === 'FULL' ? 'Full' : 'Masked'], ['API Endpoint', record.endpoint],
  ];
  return <>
    <Button ref={trigger} type="button" size="sm" variant="ghost" aria-label={`View details for audit ${record.id}`} aria-haspopup="dialog"
      onClick={() => dialog.current?.showModal()} className="h-9 cursor-pointer rounded-lg text-brand-teal">
      Details
      <ChevronRight aria-hidden="true" className="size-4" />
    </Button>
    <dialog ref={dialog} aria-label="Audit Log Details" closedby="any" onClose={() => trigger.current?.focus()}
      className="m-auto w-[28rem] max-w-[calc(100vw-2rem)] rounded-2xl bg-card text-foreground shadow-xl backdrop:bg-slate-950/35">
      <div className="flex items-center justify-between rounded-t-2xl bg-linear-to-r from-brand-teal to-brand-deep py-2 pr-2 pl-5 text-white">
        <h2 className="font-semibold">Audit Log Details</h2>
        <Button type="button" variant="ghost" size="icon" aria-label="Close details" onClick={() => dialog.current?.close()}>
          <X aria-hidden="true" className="size-5" />
        </Button>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-3 p-5 text-sm wrap-anywhere [&_dt]:text-muted-foreground">
        {fields.map(([label, value]) => <div key={label} className="col-span-2 grid grid-cols-subgrid border-b pb-2 last:border-0">
          <dt>{label}</dt><dd className="text-right font-medium">{value}</dd>
        </div>)}
      </dl>
    </dialog>
  </>;
}
