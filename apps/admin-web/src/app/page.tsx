import { Suspense, lazy } from 'react';
import { DashboardSkeleton } from '@/components/dashboard-skeleton';

// Lazy loading do Dashboard
const Dashboard = lazy(() => 
  import('@/components/dashboard').then(module => ({ 
    default: module.Dashboard 
  }))
);

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-[hsl(var(--muted))] to-[hsl(var(--background))]">
      <Suspense fallback={<DashboardSkeleton />}>
        <Dashboard />
      </Suspense>
    </div>
  );
}
