import React from 'react';

export const LoadingSkeleton: React.FC = () => {
  return (
    <div
      className="flex h-screen w-full overflow-hidden bg-white dark:bg-[#0A0A0A] text-neutral-950 dark:text-neutral-100"
      aria-busy="true"
      aria-label="Loading workspace"
    >
      {/* Desktop Sidebar Skeleton */}
      <aside className="hidden md:flex flex-col w-60 h-screen border-r border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0A0A0A] p-4 space-y-6 shrink-0">
        <div className="flex items-center gap-2.5 px-1.5 pt-1">
          <div className="w-7 h-7 rounded-md bg-neutral-200 dark:bg-neutral-800 animate-pulse" />
          <div className="h-4 w-24 rounded bg-neutral-200 dark:bg-neutral-800 animate-pulse" />
        </div>

        <div className="space-y-5 flex-1">
          {[4, 5, 4, 3].map((count, groupIdx) => (
            <div key={groupIdx} className="space-y-2">
              <div className="h-2.5 w-16 rounded bg-neutral-100 dark:bg-neutral-900 animate-pulse mx-1.5" />
              {Array.from({ length: count }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-8 w-full rounded-md bg-neutral-100 dark:bg-neutral-900 animate-pulse"
                />
              ))}
            </div>
          ))}
        </div>

        <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-neutral-200 dark:bg-neutral-800 animate-pulse shrink-0" />
          <div className="space-y-1.5 flex-1">
            <div className="h-3 w-24 rounded bg-neutral-200 dark:bg-neutral-800 animate-pulse" />
            <div className="h-2.5 w-16 rounded bg-neutral-100 dark:bg-neutral-900 animate-pulse" />
          </div>
        </div>
      </aside>

      {/* Main Content Skeleton */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 border-b border-neutral-200 dark:border-neutral-800 px-4 sm:px-8 flex items-center justify-between shrink-0">
          <div className="h-4 w-32 rounded bg-neutral-200 dark:bg-neutral-800 animate-pulse" />
          <div className="flex items-center gap-2">
            <div className="h-8 w-24 rounded-md bg-neutral-100 dark:bg-neutral-900 animate-pulse hidden sm:block" />
            <div className="h-8 w-8 rounded-md bg-neutral-100 dark:bg-neutral-900 animate-pulse" />
            <div className="h-8 w-8 rounded-md bg-neutral-100 dark:bg-neutral-900 animate-pulse" />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto space-y-6 overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="h-6 w-56 rounded bg-neutral-200 dark:bg-neutral-800 animate-pulse" />
              <div className="h-3.5 w-72 rounded bg-neutral-100 dark:bg-neutral-900 animate-pulse" />
            </div>
            <div className="flex items-center gap-2">
              <div className="h-9 w-28 rounded-md bg-neutral-200 dark:bg-neutral-800 animate-pulse" />
              <div className="h-9 w-28 rounded-md bg-neutral-100 dark:bg-neutral-900 animate-pulse" />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 h-72 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-950/60 animate-pulse" />
            <div className="lg:col-span-5 h-72 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-950/60 animate-pulse" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="h-44 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-950/60 animate-pulse" />
            <div className="h-44 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-950/60 animate-pulse" />
            <div className="h-44 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-950/60 animate-pulse" />
          </div>
        </main>
      </div>
    </div>
  );
};
