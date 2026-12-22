'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { displayPersonalValue, personalFields, type PersonalProfileResult } from '@/lib/employee-personal-info';

export function EmployeePersonalInfo({ result, onRetry }: {
  result: PersonalProfileResult | 'loading' | null;
  onRetry: () => void;
}) {
  const profile = result === 'loading' ? null : result;
  return <section className="space-y-3 border-t pt-4" aria-label="Personal information">
    <div className="flex items-center justify-between gap-3">
      <h3 className="font-semibold text-brand-deep">Personal information</h3>
      {profile?.status === 'ready' && <Badge variant="outline" className="rounded-full border-brand-mint bg-brand-mint/25 text-brand-teal">
        {profile.accessLevel === 'FULL' ? 'Full access' : 'Masked access'}
      </Badge>}
    </div>
    {result === 'loading' && <p role="status" className="text-muted-foreground">Loading personal information...</p>}
    {profile?.status === 'restricted' && <p className="text-muted-foreground">Personal information is restricted for this account.</p>}
    {profile?.status === 'missing' && <p className="text-muted-foreground">No personal information is available for this employee.</p>}
    {profile?.status === 'error' && <div role="alert" className="space-y-2">
      <p>Personal information could not be loaded.</p>
      <Button type="button" variant="outline" onClick={onRetry}>Retry</Button>
    </div>}
    {profile?.status === 'ready' && <dl className="grid grid-cols-[minmax(7rem,auto)_minmax(0,1fr)] gap-x-4 gap-y-2 wrap-anywhere [&_dt]:text-muted-foreground">
      {personalFields.map(({ key, label }) => <div key={key} className="col-span-2 grid grid-cols-subgrid border-b border-brand-teal/10 pb-2 last:border-0">
        <dt>{label}</dt><dd className="text-right font-medium">{displayPersonalValue(key, profile.info[key])}</dd>
      </div>)}
    </dl>}
  </section>;
}
