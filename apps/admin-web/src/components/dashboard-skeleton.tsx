export function DashboardSkeleton() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-[hsl(var(--muted))] to-[hsl(var(--background))]">
      {/* Header Skeleton */}
      <header className="bg-card border-b border-border px-8 py-6">
        <div className="flex items-center justify-between">
          <div>
            <div className="h-8 w-48 bg-muted rounded-lg animate-pulse"></div>
            <div className="h-4 w-36 bg-muted rounded mt-2 animate-pulse"></div>
          </div>
          <div className="flex items-center space-x-4">
            <div className="h-9 w-20 bg-muted rounded-xl animate-pulse"></div>
            <div className="h-9 w-32 bg-muted rounded-xl animate-pulse"></div>
          </div>
        </div>
      </header>

      <main className="p-8">
        {/* KPI Cards Skeleton */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="bg-card rounded-2xl p-6 shadow-lg border border-border/60"
            >
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="h-4 w-24 bg-muted rounded animate-pulse"></div>
                  <div className="h-8 w-20 bg-muted rounded mt-2 animate-pulse"></div>
                  <div className="h-4 w-16 bg-muted rounded mt-2 animate-pulse"></div>
                </div>
                <div className="h-12 w-12 bg-muted rounded-2xl animate-pulse"></div>
              </div>
            </div>
          ))}
        </div>

        {/* Charts and Activity Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 bg-card rounded-2xl p-6 shadow-lg border border-border/60">
            <div className="flex items-center justify-between mb-6">
              <div className="h-6 w-32 bg-muted rounded animate-pulse"></div>
              <div className="h-8 w-24 bg-muted rounded-xl animate-pulse"></div>
            </div>
            <div className="h-64 bg-muted/70 rounded-xl animate-pulse"></div>
          </div>

          <div className="bg-card rounded-2xl p-6 shadow-lg border border-border/60">
            <div className="h-6 w-32 bg-muted rounded animate-pulse mb-6"></div>
            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-3 rounded-xl bg-muted/60"
                >
                  <div className="flex items-center space-x-3">
                    <div className="h-8 w-8 bg-muted rounded-lg animate-pulse"></div>
                    <div>
                      <div className="h-4 w-24 bg-muted rounded animate-pulse"></div>
                      <div className="h-3 w-16 bg-muted rounded mt-1 animate-pulse"></div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="h-4 w-16 bg-muted rounded animate-pulse"></div>
                    <div className="h-3 w-12 bg-muted rounded mt-1 animate-pulse"></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}