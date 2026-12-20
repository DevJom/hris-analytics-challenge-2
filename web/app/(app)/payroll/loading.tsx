import { Skeleton } from '../employees/employee-skeleton';

export default function LoadingPayroll() {
  return (
    <div role="status" className="space-y-4">
      <span className="sr-only">Loading payroll…</span>
      <Skeleton className="h-10 w-36" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[1, 2, 3, 4].map((index) => <Skeleton key={index} className="h-24 rounded-xl" />)}
      </div>
      <div className="space-y-3 rounded-xl border bg-card p-4">
        <Skeleton className="h-11 w-full" />
        {Array.from({ length: 10 }, (_, index) => <Skeleton key={index} className="h-9 w-full" />)}
      </div>
    </div>
  );
}
