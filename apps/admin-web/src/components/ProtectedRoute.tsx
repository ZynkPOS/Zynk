'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { Loader2 } from 'lucide-react';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRoles?: Array<'administrator' | 'manager' | 'user'>;
}

export function ProtectedRoute({ children, requiredRoles }: ProtectedRouteProps) {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !user) {
      router.push('/login');
    } else if (user && requiredRoles && !requiredRoles.includes(user.role)) {
      // Usuário logado mas sem permissão
      router.push('/unauthorized');
    }
  }, [user, isLoading, router, requiredRoles]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
          <p className="text-muted-foreground">Carregando...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null; // Redirecionamento acontecerá no useEffect
  }

  if (requiredRoles && !requiredRoles.includes(user.role)) {
    return null; // Redirecionamento acontecerá no useEffect
  }

  return <>{children}</>;
}
