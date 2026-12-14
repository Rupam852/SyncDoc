export function EditorCanvasSkeleton() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 animate-pulse">
      {/* Title Skeleton */}
      <div className="flex items-center gap-3.5 border-b border-border/70 pb-4">
        <div className="h-10 w-10 rounded-xl bg-muted/80" />
        <div className="h-8 w-64 rounded-lg bg-muted/80" />
      </div>

      {/* Block Skeletons */}
      <div className="space-y-3">
        <div className="rounded-xl border border-border/60 glass-surface p-4 space-y-2.5">
          <div className="h-4 w-24 rounded bg-muted/80" />
          <div className="h-5 w-full rounded bg-muted/70" />
          <div className="h-5 w-4/5 rounded bg-muted/70" />
        </div>

        <div className="rounded-xl border border-border/60 glass-surface p-4 space-y-2.5">
          <div className="h-4 w-20 rounded bg-muted/80" />
          <div className="h-24 w-full rounded-lg bg-muted/60" />
        </div>

        <div className="rounded-xl border border-border/60 glass-surface p-4 space-y-2.5">
          <div className="h-4 w-28 rounded bg-muted/80" />
          <div className="h-5 w-3/4 rounded bg-muted/70" />
        </div>
      </div>
    </div>
  );
}

export function WorkspaceSkeleton() {
  return (
    <div className="flex h-screen w-screen overflow-hidden text-foreground animate-pulse">
      {/* Sidebar Skeleton */}
      <aside className="hidden sm:flex h-full w-80 shrink-0 flex-col border-r border-border glass-surface p-4 space-y-4">
        <div className="flex items-center gap-3 pb-2 border-b border-border/60">
          <div className="h-10 w-10 rounded-xl bg-muted/80" />
          <div className="space-y-1.5">
            <div className="h-4 w-24 rounded bg-muted/80" />
            <div className="h-3 w-32 rounded bg-muted/60" />
          </div>
        </div>

        <div className="h-24 rounded-xl bg-muted/60" />
        <div className="h-9 rounded-lg bg-muted/60" />
        <div className="grid grid-cols-3 gap-1.5">
          <div className="h-8 rounded-lg bg-muted/70" />
          <div className="h-8 rounded-lg bg-muted/50" />
          <div className="h-8 rounded-lg bg-muted/50" />
        </div>

        <div className="flex-1 space-y-2.5 pt-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 rounded-xl bg-muted/60" />
          ))}
        </div>

        <div className="h-14 rounded-xl bg-muted/70" />
      </aside>

      {/* Main Canvas Skeleton */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="flex h-14 items-center justify-between border-b border-border glass-surface px-4">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-lg bg-muted/70" />
            <div className="h-6 w-24 rounded-full bg-muted/70" />
          </div>
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-full bg-muted/70" />
            <div className="h-8 w-8 rounded-lg bg-muted/70" />
            <div className="h-8 w-24 rounded-lg bg-muted/70" />
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 py-8 sm:px-8">
          <EditorCanvasSkeleton />
        </main>
      </div>

      {/* Inspector Skeleton */}
      <aside className="hidden lg:flex h-full w-96 shrink-0 flex-col border-l border-border glass-surface p-4 space-y-4">
        <div className="h-10 rounded-xl bg-muted/70" />
        <div className="h-24 rounded-2xl bg-muted/60" />
        <div className="h-28 rounded-2xl bg-muted/60" />
        <div className="h-24 rounded-2xl bg-muted/60" />
        <div className="flex-1 rounded-2xl bg-muted/60" />
      </aside>
    </div>
  );
}
