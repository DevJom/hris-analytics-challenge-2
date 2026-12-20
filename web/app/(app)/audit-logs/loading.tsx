export default function AuditLogsLoading() {
  return <section className="space-y-6" aria-busy="true" aria-label="Loading audit logs">
    <div className="h-8 w-40 animate-pulse rounded bg-muted" />
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">{[1, 2, 3, 4].map(item =>
      <div key={item} className="h-20 animate-pulse rounded-xl bg-muted" />)}</div>
    <div className="space-y-5 rounded-2xl border bg-card p-5">
      <div className="h-6 w-44 motion-safe:animate-pulse rounded bg-muted" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[1, 2, 3, 4].map(item => <div key={item} className="h-10 motion-safe:animate-pulse rounded-lg bg-muted" />)}</div>
      <div className="h-72 motion-safe:animate-pulse rounded-lg bg-muted" />
    </div>
  </section>;
}
