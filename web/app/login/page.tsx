import { LoginForm } from './login-form';

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-sm font-semibold tracking-wide text-teal-700 uppercase">Kalinaw HRIS</p>
        <h1 className="mt-1 mb-6 text-2xl font-semibold">Sign in</h1>
        <LoginForm />
      </div>
    </main>
  );
}
