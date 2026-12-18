import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Kalinaw HRIS',
  description: 'People, attendance, payroll and activity for Kalinaw Support Services',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
