'use client';

import { useState, useTransition } from 'react';
import { Download, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { DirectoryOptions } from '@/lib/employee-directory';
import { useEmployeeNavigation } from './employee-navigation';
import { exportEmployees } from './export';

export function EmployeeExportButton({ search, options, total }: { search: string; options: DirectoryOptions; total: number }) {
  const { active } = useEmployeeNavigation();
  const [exporting, startExport] = useTransition();
  const [error, setError] = useState('');

  function downloadCsv(form: HTMLFormElement | null) {
    const input = form?.elements.namedItem('search');
    const query = input instanceof HTMLInputElement ? input.value.trim() : search;
    setError('');
    startExport(async () => {
      try {
        const result = await exportEmployees(query, options);
        if (result.csv === undefined) {
          setError(result.error);
          return;
        }
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([result.csv], { type: 'text/csv;charset=utf-8' }));
        link.download = 'employees.csv';
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      } catch {
        setError('Could not download the CSV. Please try again.');
      }
    });
  }

  return (
    <div className="shrink-0 text-right">
      <Button
        type="button"
        form="directory-filters"
        size="lg"
        onClick={(event) => downloadCsv(event.currentTarget.form)}
        disabled={active === 'filter' || exporting || total === 0}
        aria-busy={exporting}
        aria-label="Export employees as CSV"
        title="Export all matching employees as CSV"
        className="h-11 cursor-pointer rounded-lg bg-brand-teal font-semibold text-white hover:bg-brand-deep"
      >
        {exporting ? <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" /> : <Download aria-hidden="true" />}
        Export
      </Button>
      {error && <p role="alert" className="mt-1 max-w-40 text-sm text-destructive @sm:max-w-56">{error}</p>}
    </div>
  );
}
