import { useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight, ClockAlert } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { fullName, initials } from '@/lib/format';
import {
  deductions, pesos, reviewReason, type PayPeriod, type PayrollColumn, type PayrollFilters, type payrollTotals, type payrollView,
} from '@/lib/payroll';
import { cn } from '@/lib/utils';
import { AdditionalPay, PayslipDialog } from './payslip';

const columns = [
  { key: 'basicPay', label: 'Basic pay', visibility: 'hidden @3xl:table-cell' },
  { key: 'overtimePay', label: 'Overtime', visibility: 'hidden @4xl:table-cell' },
  { key: 'grossPay', label: 'Gross pay', visibility: 'hidden @lg:table-cell' },
  { key: 'deductions', label: 'Deductions', visibility: 'hidden @2xl:table-cell' },
  { key: 'netPay', label: 'Net pay', visibility: 'font-semibold text-brand-teal' },
] as const;

function amountCell({ key, visibility }: typeof columns[number], amount: number) {
  const subtract = key === 'deductions' && amount > 0;
  return (
    <TableCell key={key} className={cn('text-right', visibility, subtract && 'text-destructive')}>
      {key === 'overtimePay' ? <AdditionalPay amount={amount} /> : pesos(subtract ? -amount : amount)}
    </TableCell>
  );
}

interface TableProps {
  view: ReturnType<typeof payrollView>;
  period: PayPeriod;
  totals: ReturnType<typeof payrollTotals>;
  filters: PayrollFilters;
  onSort: (key: PayrollColumn) => void;
}

export function PayrollTable({ view, period, totals, filters, onSort }: TableProps) {
  const [selected, select] = useState<number | null>(null);
  function header(key: PayrollColumn, label: string, style: string) {
    const active = filters.sort === key;
    const Icon = !active ? ArrowUpDown : filters.descending ? ArrowDown : ArrowUp;
    return (
      <TableHead key={key} scope="col" aria-sort={active ? (filters.descending ? 'descending' : 'ascending') : undefined} className={style}>
        <button onClick={() => onSort(key)} className="inline-flex h-10 cursor-pointer items-center gap-1.5 hover:text-brand-mint">
          {label}<Icon aria-hidden="true" className={cn('size-3.5', active ? 'text-brand-mint' : 'opacity-70')} />
        </button>
      </TableHead>
    );
  }

  return (
    <>
      <Table className="text-xs tabular-nums @xs:text-sm">
        <caption className="sr-only">Payroll for {period.label}</caption>
        <TableHeader className="sticky top-0 z-10 bg-linear-to-r from-brand-teal to-brand-deep text-brand-foreground [&_th]:font-semibold [&_th]:text-inherit">
          <TableRow className="hover:bg-transparent">
            {header('name', 'Employee', 'pl-2 @lg:pl-4')}
            {columns.map(({ key, label, visibility }) => header(key, label, cn('text-right', visibility)))}
            <TableHead scope="col" className="w-7 px-0 @lg:w-10"><span className="sr-only">Payslip</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {view.data.map((row, index) => (
            <TableRow key={row.employeeNo} onClick={() => select(view.first - 1 + index)}
              className="cursor-pointer border-brand-teal/10 even:bg-brand-teal/3 focus-within:bg-brand-mint/15 hover:bg-brand-mint/15">
              <th scope="row" className="py-1.5 pl-2 text-left font-normal @lg:pl-4">
                <button aria-haspopup="dialog" aria-label={'View payslip for ' + fullName(row) + (row.reviewDays ? ', needs review, ' + reviewReason(row.reviewDays) : '')}
                  className="flex min-h-9 cursor-pointer items-center gap-2.5 rounded text-left focus-visible:outline-ring">
                  <span aria-hidden="true" className="hidden size-9 shrink-0 place-items-center rounded-full bg-brand-mint/30 text-[13px] font-semibold text-brand-teal @lg:grid">
                    {initials(row)}
                  </span>
                  <span>
                    <span className="block font-semibold wrap-anywhere whitespace-normal text-brand-deep">{fullName(row)}</span>
                    <span className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                      {row.employeeNo}
                      {row.reviewDays > 0 && (
                        <span title={reviewReason(row.reviewDays)} className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[11px] leading-3 font-semibold text-amber-950 ring-1 ring-amber-300/70 ring-inset">
                          <ClockAlert aria-hidden="true" className="size-3" />Review
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              </th>
              {columns.map((column) => amountCell(column, column.key === 'deductions' ? deductions(row) : row[column.key]))}
              <TableCell className="px-1"><ChevronRight className="size-4 text-brand-teal" aria-hidden="true" /></TableCell>
            </TableRow>
          ))}
        </TableBody>
        <tfoot className="sticky bottom-0 bg-accent font-semibold text-brand-deep">
          <tr>
            <th scope="row" className="py-3 pl-2 text-left @lg:pl-4">Period total</th>
            {columns.map((column) => amountCell(column, totals[column.key]))}
            <td />
          </tr>
        </tfoot>
      </Table>
      {selected !== null && createPortal(
        <PayslipDialog rows={view.ordered} index={selected} period={period} onSelect={select} onClose={() => select(null)} />,
        document.body,
      )}
    </>
  );
}
