'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  LayoutDashboard,
  Users,
  Key,
  BarChart3,
  Settings,
  FileText,
  Menu,
  Zap,
  Book,
  Webhook,
  
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/theme-toggle';
import { UserMenu } from '@/components/user-menu';
import { useAuth } from '@/contexts/AuthContext';
import LoginPage from '@/app/login/page';
import { cn } from '@/lib/utils';

const navigation = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  { name: 'Clientes', href: '/customers', icon: Users },
  // Monitoramento removido do menu: gestão de features agora centralizada em Licenças
  // { name: 'Monitoramento', href: '/premium', icon: Shield },
  { name: 'Licenças', href: '/licenses', icon: Key },
  { name: 'Relatórios', href: '/reports', icon: BarChart3 },
  { name: 'Webhooks', href: '/webhooks', icon: Webhook },
  { name: 'Logs', href: '/logs', icon: FileText },
  { name: 'Documentação', href: '/documentation', icon: Book },
  { name: 'Configurações', href: '/settings', icon: Settings },
];

const roleLabels: Record<'administrator' | 'manager' | 'user', string> = {
  administrator: 'Administrador',
  manager: 'Gerente',
  user: 'Usuário',
};

interface AdminLayoutProps {
  children: React.ReactNode;
}

export function AdminLayout({ children }: AdminLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sessionMenuOpen, setSessionMenuOpen] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<'idle' | 'copied'>('idle');
  const sessionMenuRef = useRef<HTMLDivElement | null>(null);
  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pathname = usePathname();
  const { user, isLoading } = useAuth();

  const handleCopyEmail = useCallback(async () => {
    if (!user?.email) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(user.email);
        setCopyFeedback('copied');
        if (copyTimeoutRef.current) {
          clearTimeout(copyTimeoutRef.current);
        }
        copyTimeoutRef.current = setTimeout(() => setCopyFeedback('idle'), 1500);
      }
    } catch (error) {
      console.warn('Falha ao copiar email da sessão', error);
    }
  }, [user?.email]);

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!sessionMenuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (!sessionMenuRef.current) return;
      if (sessionMenuRef.current.contains(event.target as Node)) return;
      setSessionMenuOpen(false);
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [sessionMenuOpen]);

  // Se estiver na página de login, renderizar sem proteção
  if (pathname === '/login') {
    return <>{children}</>;
  }

  // Se não está carregando e não há usuário, mostrar login
  if (!isLoading && !user) {
    return <LoginPage />;
  }

  // Se está carregando, mostrar loading otimizado
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted flex items-center justify-center">
        <div className="text-center">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 200 }}
            className="w-16 h-16 bg-gradient-to-r from-secondary/70 to-secondary rounded-2xl flex items-center justify-center mb-4 mx-auto"
          >
            <Zap className="w-8 h-8 text-white" />
          </motion.div>
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
            className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"
          />
          <p className="text-muted-foreground">Verificando sessão...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-shell">
      {/* Header Superior */}
      <header className="bg-card/95 border-b border-border/70 backdrop-blur">
        <div className="mx-auto w-full max-w-7xl px-4 py-4 flex flex-col gap-4 lg:flex-row lg:items-center">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-primary/10 flex items-center justify-center">
              <Zap className="h-5 w-5 text-primary" />
            </div>
            <div className="leading-tight">
              <h1 className="text-lg font-bold text-foreground">ZynkPOS</h1>
              <p className="text-xs text-muted-foreground">Painel Administrativo</p>
            </div>
          </div>

          {/* Sessão / Chips */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={cn(
                'inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wide',
                user ? 'bg-success text-success-foreground' : 'bg-warning text-warning-foreground'
              )}
            >
              <span className="inline-block h-2 w-2 rounded-full bg-current/70" />
              {user ? 'Sessão ativa' : 'Sessão inativa'}
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card/80 px-3 py-1 text-[11px] font-semibold">
              {user ? roleLabels[user.role] : 'Visitante'}
            </span>
            <div className="relative" ref={sessionMenuRef}>
              <Button
                variant="outline"
                size="sm"
                className="pill-button h-8 px-4 text-[11px]"
                onClick={() => setSessionMenuOpen((prev) => !prev)}
              >
                Detalhes da Sessão
              </Button>
              {sessionMenuOpen && (
                <div className="absolute left-0 mt-2 w-72 rounded-2xl border border-border/60 bg-card shadow-lg p-3 space-y-2 z-20">
                  {user ? (
                    <>
                      <div className="flex flex-col gap-0.5 text-xs text-muted-foreground">
                        <span>Nome</span>
                        <span className="text-sm font-semibold text-foreground">{user.name}</span>
                      </div>
                      <div className="flex flex-col gap-0.5 text-xs text-muted-foreground">
                        <span>Função</span>
                        <span className="text-sm font-semibold text-foreground">{roleLabels[user.role]}</span>
                      </div>
                      <div className="pt-2 border-t border-border/40">
                        <div className="text-[11px] text-muted-foreground mb-1">Email</div>
                        <div className="flex items-center justify-between gap-3 rounded-xl border border-border/50 px-3 py-2">
                          <span className="font-mono text-xs text-muted-foreground truncate">
                            {user.email}
                          </span>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-[11px]"
                            onClick={handleCopyEmail}
                          >
                            {copyFeedback === 'copied' ? 'Copiado' : 'Copiar'}
                          </Button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">Nenhum usuário autenticado.</p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* User Menu + Theme Toggle + Mobile Menu */}
          <div className="flex items-center gap-3 lg:ml-auto">
            <ThemeToggle />
            <UserMenu />
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSidebarOpen(true)}
              className="md:hidden"
            >
              <Menu className="h-5 w-5" />
            </Button>
          </div>
        </div>

        {/* Navegação Principal */}
        <nav className="border-t border-border/60 bg-card">
          <div className="mx-auto w-full max-w-7xl px-2 py-2 hidden md:flex flex-wrap items-center justify-center gap-1.5">
            {navigation.map((item) => {
              const isActive = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link key={item.name} href={item.href}>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    className={cn(
                      'group flex min-w-[140px] items-center gap-3 rounded-full border border-transparent px-6 py-3 text-sm font-semibold tracking-tight transition-all',
                      isActive
                        ? 'bg-primary/15 text-primary border-primary/30 shadow-[0_14px_30px_rgba(99,102,241,0.18)] hover:bg-primary/20 hover:text-primary'
                        : 'border-border/50 text-muted-foreground hover:text-foreground hover:bg-muted/70'
                    )}
                  >
                    <Icon
                      className={cn(
                        'h-5 w-5 transition-colors',
                        isActive ? 'text-primary' : 'text-muted-foreground group-hover:text-primary'
                      )}
                    />
                    <span>{item.name}</span>
                  </motion.button>
                </Link>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Menu Mobile */}
      <AnimatePresence>
        {sidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black bg-opacity-50 md:hidden"
              onClick={() => setSidebarOpen(false)}
            />
            <motion.div
              initial={{ y: -100, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -100, opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed top-20 left-4 right-4 z-50 bg-card border border-border rounded-2xl shadow-2xl md:hidden"
            >
              <nav className="p-4">
                <div className="grid grid-cols-3 gap-3">
                  {navigation.map((item) => {
                    const isActive = pathname === item.href;
                    return (
                      <Link key={item.name} href={item.href}>
                        <motion.div
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          className={`
                            flex flex-col items-center justify-center px-4 py-3 rounded-2xl text-sm font-medium transition-all duration-200 space-y-2 border
                            ${isActive 
                              ? 'bg-primary/15 text-primary border-primary/30 shadow-sm' 
                              : 'text-muted-foreground border-border/40 hover:text-foreground hover:bg-muted/50'}
                          `}
                          onClick={() => setSidebarOpen(false)}
                        >
                          <item.icon className="h-6 w-6" />
                          <span className="text-xs text-center">{item.name}</span>
                        </motion.div>
                      </Link>
                    );
                  })}
                </div>
              </nav>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Conteúdo principal */}
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-7xl px-4 py-6">
          {children}
        </div>
      </main>
    </div>
  );
}
