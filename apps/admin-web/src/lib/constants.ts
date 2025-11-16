// Configurações centralizadas da aplicação

export const APP_CONFIG = {
  name: 'ZynkPOS Admin',
  version: '1.0.0',
  description: 'Sistema de Gerenciamento de Licenças ZynkPOS',
  
  // URLs
  urls: {
    base: process.env.NODE_ENV === 'production' ? 'https://admin.zynkpos.com' : 'http://localhost:3000',
    api: '/api',
    docs: '/docs',
  },

  // Limites
  limits: {
    maxFileSize: 10 * 1024 * 1024, // 10MB
    maxImageSize: 2 * 1024 * 1024,  // 2MB
    pageSize: 20,
    maxSearchResults: 100,
    sessionTimeout: 24 * 60 * 60 * 1000, // 24 horas
  },

  // Rate limiting
  rateLimiting: {
    login: {
      maxAttempts: 5,
      windowMs: 15 * 60 * 1000, // 15 minutos
    },
    api: {
      maxRequests: 100,
      windowMs: 15 * 60 * 1000, // 15 minutos
    }
  },

  // Formato de dados
  formats: {
    date: 'dd/MM/yyyy',
    datetime: 'dd/MM/yyyy HH:mm',
    currency: 'BRL',
  }
} as const;

export const STATUS_OPTIONS = [
  { value: 'all', label: 'Todos os Status' },
  { value: 'active', label: 'Ativo' },
  { value: 'inactive', label: 'Inativo' },
  { value: 'pending', label: 'Pendente' },
  { value: 'expired', label: 'Expirado' },
  { value: 'revoked', label: 'Revogado' }
] as const;

export const PLAN_OPTIONS = [
  { value: 'all', label: 'Todos os Planos' },
  { value: 'trial', label: 'Trial' },
  { value: 'basic', label: 'Básico' },
  { value: 'pro', label: 'Pro' },
  { value: 'enterprise', label: 'Enterprise' }
] as const;

export const ROLE_OPTIONS = [
  { value: 'all', label: 'Todos os Papéis' },
  { value: 'administrator', label: 'Administrador' },
  { value: 'manager', label: 'Gerente' },
  { value: 'user', label: 'Usuário' }
] as const;

export const THEME_OPTIONS = [
  { value: 'white', label: 'White' },
  { value: 'blue', label: 'Blue' },
  { value: 'dark', label: 'Dark' }
] as const;

// Labels e cores para status
export const STATUS_CONFIG = {
  active: { 
    label: 'Ativo', 
    color: 'text-success bg-success/15',
    icon: 'CheckCircle'
  },
  inactive: { 
    label: 'Inativo', 
    color: 'text-muted-foreground bg-muted/40',
    icon: 'Circle'
  },
  pending: { 
    label: 'Pendente', 
    color: 'text-warning bg-warning/15',
    icon: 'Clock'
  },
  expired: { 
    label: 'Expirado', 
    color: 'text-danger bg-danger/15',
    icon: 'XCircle'
  },
  revoked: { 
    label: 'Revogado', 
    color: 'text-danger bg-danger/15',
    icon: 'Ban'
  }
} as const;

// Labels e cores para planos
export const PLAN_CONFIG = {
  trial: { 
    label: 'Trial', 
    color: 'text-muted-foreground bg-muted/40',
    features: ['1 usuário', '30 dias', 'Suporte básico']
  },
  basic: { 
    label: 'Básico', 
    color: 'text-primary bg-primary/15',
    features: ['5 usuários', 'Relatórios', 'Email suporte']
  },
  pro: { 
    label: 'Pro', 
    color: 'text-accent bg-accent/15',
    features: ['25 usuários', 'API access', 'Priority support']
  },
  enterprise: { 
    label: 'Enterprise', 
    color: 'text-success bg-success/15',
    features: ['Usuários ilimitados', 'White-label', 'Dedicated support']
  }
} as const;

// Labels e cores para roles
export const ROLE_CONFIG = {
  administrator: {
    label: 'Administrador',
    color: 'text-danger bg-danger/15',
    icon: 'Crown',
    permissions: ['all']
  },
  manager: {
    label: 'Gerente',
    color: 'text-primary bg-primary/15',
    icon: 'Shield',
    permissions: ['read', 'create', 'update']
  },
  user: {
    label: 'Usuário',
    color: 'text-muted-foreground bg-muted/40',
    icon: 'User',
    permissions: ['read']
  }
} as const;

// Tipos derivados para TypeScript
export type StatusType = keyof typeof STATUS_CONFIG;
export type PlanType = keyof typeof PLAN_CONFIG;
export type RoleType = keyof typeof ROLE_CONFIG;
