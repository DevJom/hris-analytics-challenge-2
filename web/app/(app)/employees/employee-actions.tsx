'use client';

import { useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Ellipsis, Mail, UserRound, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { PersonalProfileResult } from '@/lib/employee-personal-info';
import { EmployeePersonalInfo } from './employee-personal-info';
import { loadPersonalProfile } from './personal-profile';

interface EmployeeActionsProps {
  employeeId: number;
  name: string;
  email: string;
  children: React.ReactNode;
}

export function EmployeeActions({ employeeId, name, email, children }: EmployeeActionsProps) {
  const id = useId();
  const router = useRouter();
  const actions = useRef<HTMLDivElement>(null);
  const profile = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const requestId = useRef(0);
  const [personal, setPersonal] = useState<PersonalProfileResult | 'loading' | null>(null);
  const item = 'flex h-11 w-full cursor-pointer items-center gap-2.5 rounded-md px-3 hover:bg-accent focus-visible:outline-ring';

  function loadPersonal() {
    const currentRequest = ++requestId.current;
    setPersonal('loading');
    void loadPersonalProfile(employeeId).then((result) => {
      if (currentRequest !== requestId.current || !profile.current?.open) return;
      if (result.status === 'signed-out') {
        profile.current.close();
        router.replace('/login?expired=1');
        return;
      }
      setPersonal(result);
    }).catch(() => {
      if (currentRequest === requestId.current && profile.current?.open) setPersonal({ status: 'error' });
    });
  }

  return (
    <>
      <Button
        ref={trigger}
        variant="ghost"
        size="icon"
        popoverTarget={id}
        aria-label={`Actions for ${name}`}
        className="size-9 cursor-pointer rounded-full text-brand-deep"
      >
        <Ellipsis aria-hidden="true" className="size-4" />
      </Button>
      <div
        ref={actions}
        id={id}
        popover="auto"
        className="fixed m-auto w-48 rounded-xl border bg-card p-1 text-sm text-brand-deep shadow-lg supports-[position-area:bottom]:inset-auto supports-[position-area:bottom]:m-0 [position-area:bottom_span-left] [position-try-fallbacks:flip-block]"
      >
        <button
          className={item}
          aria-haspopup="dialog"
          onClick={() => {
            actions.current?.hidePopover();
            profile.current?.showModal();
            loadPersonal();
          }}
        >
          <UserRound aria-hidden="true" className="size-4" /> View profile
        </button>
        <a className={item} href={`mailto:${email}`} onClick={() => actions.current?.hidePopover()}>
          <Mail aria-hidden="true" className="size-4" /> Email employee
        </a>
      </div>
      <dialog
        ref={profile}
        aria-label={`Employee profile for ${name}`}
        closedby="any"
        onClose={() => {
          requestId.current++;
          setPersonal(null);
          trigger.current?.focus();
        }}
        className="m-auto max-h-[85dvh] w-[36rem] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl bg-card text-left text-sm whitespace-normal text-foreground shadow-xl backdrop:bg-slate-950/35"
      >
        <div className="flex items-center justify-between bg-linear-to-r from-brand-teal to-brand-deep py-2 pr-2 pl-5 text-white">
          <h2 className="font-semibold">Employee profile</h2>
          <Button variant="ghost" size="icon" aria-label="Close profile" onClick={() => profile.current?.close()}>
            <X aria-hidden="true" />
          </Button>
        </div>
        <div className="space-y-5 p-5 wrap-anywhere">
          {children}
          <EmployeePersonalInfo result={personal} onRetry={loadPersonal} />
        </div>
      </dialog>
    </>
  );
}
