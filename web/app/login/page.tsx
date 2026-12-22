import type { Metadata } from 'next';
import Image from 'next/image';
import { LoginForm } from './login-form';
import styles from './login.module.css';
import { OfficeSkyline } from './office-skyline';

export const metadata: Metadata = { title: 'Sign in | Kalinaw HRIS' };

function CornerFold({ corner }: { corner: 'top-left' | 'bottom-right' }) {
  const topLeft = corner === 'top-left';
  const color = topLeft ? '#13a99c' : '#348ebc';
  const position = topLeft ? 'top-0 left-0' : 'right-0 bottom-0 rotate-180';

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 540 600"
      className={`pointer-events-none absolute -z-10 w-[52vw] md:w-[min(31vw,61vh)] ${position}`}
    >
      <defs>
        <linearGradient id={`fold-${corner}`} x2=".05" y2="1">
          <stop stopColor={color} />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`highlight-${corner}`} x2=".85" y2=".6">
          <stop stopColor="#fff" stopOpacity=".64" />
          <stop offset="1" stopColor="#fff" stopOpacity=".14" />
        </linearGradient>
      </defs>
      <g fill={`url(#fold-${corner})`}>
        <path fillOpacity=".09" d="M0 0H510L0 510Z" />
        <path fillOpacity=".16" d="M0 338 174 164H382L0 546Z" />
        <path fill={`url(#highlight-${corner})`} d="M10 0H218L382 164H174Z" />
        <path fillOpacity=".09" d="M0 122 88 210 0 298Z" />
      </g>
    </svg>
  );
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ expired?: string }> }) {
  const { expired } = await searchParams;
  return (
    <main className={`${styles.background} relative isolate grid min-h-dvh place-items-center overflow-clip p-4 text-foreground sm:p-8`}>
      <CornerFold corner="top-left" />
      <CornerFold corner="bottom-right" />
      <div className="grid w-full max-w-md overflow-hidden rounded-2xl border bg-card shadow-[0_16px_48px_-18px_rgba(20,60,78,0.20),0_2px_5px_rgba(20,60,78,0.05)] md:min-h-[32rem] md:max-w-[59rem] md:grid-cols-[44%_1fr]">
        <header className="relative isolate overflow-hidden bg-linear-to-b from-brand-teal to-brand-deep p-6 text-white sm:p-8 lg:p-10">
          <OfficeSkyline />
          <div className="flex items-center gap-2.5 text-[22px] font-bold tracking-tight sm:text-2xl">
            <Image src="/icon.svg" alt="" width={44} height={44} unoptimized className="size-9 sm:size-11" />
            Kalinaw HRIS
          </div>
          <p className="mt-1.5 text-sm text-brand-foreground/90 sm:mt-2">Kalinaw Support Services</p>
        </header>

        <section aria-labelledby="sign-in-title" className="flex min-w-0 flex-col justify-center px-5 py-8 sm:p-10 lg:px-16 lg:py-14">
          <h1 id="sign-in-title" className="text-3xl font-semibold tracking-tight text-brand-ink sm:text-4xl">Sign in</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground sm:text-base">
            Use your work email to continue.
          </p>
          <LoginForm expired={expired === '1'} />
        </section>
      </div>
    </main>
  );
}
