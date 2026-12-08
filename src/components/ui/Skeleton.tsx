export function SkeletonBlock({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-slate-200/80 dark:bg-slate-800/80 ${className}`}
    />
  );
}

export function AnalyticsSkeleton() {
  return (
    <div className="space-y-6" aria-label="Loading settlement analytics">
      <SkeletonBlock className="h-24 w-full rounded-2xl" />
      <div className="grid gap-4 sm:grid-cols-3">
        <SkeletonBlock className="h-28 rounded-2xl" />
        <SkeletonBlock className="h-28 rounded-2xl" />
        <SkeletonBlock className="h-28 rounded-2xl" />
      </div>
      <SkeletonBlock className="h-48 w-full rounded-2xl" />
      <div className="grid gap-6 lg:grid-cols-2">
        <SkeletonBlock className="h-72 w-full rounded-2xl" />
        <SkeletonBlock className="h-72 w-full rounded-2xl" />
      </div>
    </div>
  );
}

export function TripWorkspaceSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2.5">
            <SkeletonBlock className="h-4 w-32" />
            <SkeletonBlock className="h-7 w-64" />
            <SkeletonBlock className="h-4 w-48" />
          </div>
          <div className="flex gap-2">
            <SkeletonBlock className="h-10 w-28" />
            <SkeletonBlock className="h-10 w-32" />
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <SkeletonBlock className="h-24" />
        <SkeletonBlock className="h-24" />
        <SkeletonBlock className="h-24" />
      </div>

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
        <SkeletonBlock className="h-5 w-44" />
        <SkeletonBlock className="h-20 w-full" />
        <SkeletonBlock className="h-20 w-full" />
        <SkeletonBlock className="h-20 w-full" />
      </div>
    </div>
  );
}
