'use client';

import { useActionState, useState } from 'react';
import { ArrowRight, CircleAlert, Clock3, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { login, type LoginState } from './actions';
import styles from './login.module.css';

const initial: LoginState = { error: null };

export function LoginForm({ expired }: { expired: boolean }) {
  const [state, action, pending] = useActionState(login, initial);
  const [visible, setVisible] = useState(false);
  const [email, setEmail] = useState('');
  const field = 'h-12 rounded-lg bg-card pl-11 text-foreground focus-visible:ring-ring/20 dark:bg-card';
  const icon = 'pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-brand-teal';

  return (
    <form
      action={action}
      aria-busy={pending}
      onSubmit={() => setVisible(false)}
      className={`${styles.form} mt-6 space-y-5 sm:mt-7`}
    >
      {expired && !state.error && (
        <p role="status" className="flex items-start gap-2.5 rounded-lg bg-accent px-3 py-2.5 text-sm text-accent-foreground">
          <Clock3 aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          Your session has expired. Please sign in again.
        </p>
      )}
      <div className="space-y-2">
        <label htmlFor="work-email" className="block text-sm font-semibold text-brand-deep">Work email</label>
        <div className="relative">
          <Mail aria-hidden="true" className={icon} />
          <Input
            id="work-email"
            name="email"
            type="email"
            required
            readOnly={pending}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="name@company.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={field}
          />
        </div>
      </div>
      <div className="space-y-2">
        <label htmlFor="password" className="block text-sm font-semibold text-brand-deep">Password</label>
        <div className="relative">
          <LockKeyhole aria-hidden="true" className={icon} />
          <Input
            id="password"
            name="password"
            type={visible ? 'text' : 'password'}
            required
            readOnly={pending}
            autoComplete="current-password"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="Enter your password"
            className={`${field} pr-12`}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute top-1/2 right-1 size-10 -translate-y-1/2 cursor-pointer rounded-md text-muted-foreground hover:text-brand-teal"
            aria-label={visible ? 'Hide password' : 'Show password'}
            aria-controls="password"
            disabled={pending}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff aria-hidden="true" className="size-[18px]" /> : <Eye aria-hidden="true" className="size-[18px]" />}
          </Button>
        </div>
      </div>
      {state.error && !pending && (
        <p role="alert" className="flex items-start gap-2.5 rounded-lg bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {state.error}
        </p>
      )}
      <Button
        type="submit"
        size="lg"
        disabled={pending}
        className="mt-2 h-12 w-full cursor-pointer rounded-lg bg-brand-teal text-base font-semibold text-white hover:bg-brand-deep disabled:opacity-75"
      >
        {pending ? (
          <><LoaderCircle aria-hidden="true" className="size-[18px] motion-safe:animate-spin" /> Signing in…</>
        ) : (
          <>Sign in <ArrowRight aria-hidden="true" className="size-[18px]" /></>
        )}
      </Button>
    </form>
  );
}
