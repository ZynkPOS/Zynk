'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import logger from '@/lib/logger';

interface User {
  id: string;
  name: string;
  email: string;
  role: 'administrator' | 'manager' | 'user';
  avatar?: string | null;
}

interface LoginResult {
  success: boolean;
  requiresTwoFactor?: boolean;
  message?: string;
}

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string, options?: { twoFactorToken?: string }) => Promise<LoginResult>;
  logout: () => Promise<void>;
  isLoading: boolean;
  updateUser: (updates: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const syncUserState = (nextUser: User | null) => {
    setUser(nextUser);

    if (nextUser) {
      localStorage.setItem('admin-user', JSON.stringify(nextUser));
    } else {
      localStorage.removeItem('admin-user');
    }
  };

  const updateUser = (updates: Partial<User>) => {
    setUser((previous) => {
      if (!previous) {
        return previous;
      }

      const mergedUser = {
        ...previous,
        ...updates,
      };

      localStorage.setItem('admin-user', JSON.stringify(mergedUser));
      return mergedUser;
    });
  };

  // Verificar usuário atual ao carregar
  useEffect(() => {
    const checkCurrentUser = async () => {
      try {
        // Verificar se há dados de usuário no localStorage (modo desenvolvimento)
        const savedUser = localStorage.getItem('admin-user');
        if (savedUser) {
          const userData = JSON.parse(savedUser);
          syncUserState(userData);
          setIsLoading(false);
          return;
        }

        // Se não há usuário salvo, tentar verificar via API (com fallback rápido)
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 2000); // Timeout de 2s
        
        const response = await fetch('/api/auth/me', {
          method: 'GET',
          credentials: 'include',
          signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (response.ok) {
          const data = await response.json();
          if (data.success && data.user) {
            syncUserState(data.user);
          }
        }
      } catch (error) {
        // Em caso de erro, apenas não autentica (não trava)
        logger.debug('Sessão não encontrada, usuário não logado');
      } finally {
        setIsLoading(false);
      }
    };

    checkCurrentUser();
  }, []);

  const login = async (
    email: string,
    password: string,
    options?: { twoFactorToken?: string }
  ): Promise<LoginResult> => {
    setIsLoading(true);
    
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email,
          password,
          twoFactorToken: options?.twoFactorToken,
        }),
        credentials: 'include'
      });

      const data = await response.json();

      if (data.requiresTwoFactor) {
        return {
          success: false,
          requiresTwoFactor: true,
          message: data.message || 'Autenticação de dois fatores necessária.',
        };
      }

      if (response.ok && data.success && data.user) {
        syncUserState(data.user);
        return { success: true };
      }

      return {
        success: false,
        message: data.error || 'Credenciais inválidas.',
      };
    } catch (error) {
      logger.error('Erro no login do cliente', { email }, error as Error);
      return {
        success: false,
        message: 'Erro inesperado ao efetuar login. Tente novamente.',
      };
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      // Limpar localStorage
      // Tentar logout via API
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include'
      });
    } catch (error) {
      logger.error('Erro no logout do cliente', undefined, error as Error);
    } finally {
      syncUserState(null);
    }
  };

  const value = {
    user,
    login,
    logout,
    isLoading,
    updateUser,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
