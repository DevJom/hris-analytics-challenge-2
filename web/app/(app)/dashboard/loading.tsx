export default function DashboardLoading() {
  return (
    <div role="status" className="space-y-4 motion-safe:animate-pulse">
      <span className="sr-only">Loading dashboard</span>
      <div className="h-11 w-48 rounded-lg bg-secondary" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[1, 2, 3, 4].map(i => <div key={i} className="h-24 rounded-xl bg-brand-teal/15" />)}
      </div>
      <div className="h-80 rounded-xl border bg-card" />
      <div className="h-72 rounded-xl border bg-card" />
    </div>
  );
}
