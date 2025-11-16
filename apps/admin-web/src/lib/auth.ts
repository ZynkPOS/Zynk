import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';
import { authenticator } from 'otplib';
import qrcode from 'qrcode';

// Configurações de segurança
const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'fallback-secret-key-for-development');
const REFRESH_SECRET = new TextEncoder().encode(process.env.REFRESH_SECRET || 'fallback-refresh-secret-key');
const TOKEN_EXPIRY = '15m'; // Token de acesso mais curto para maior segurança
const REFRESH_TOKEN_EXPIRY = '7d';
const SESSION_TIMEOUT = 30 * 60 * 1000; // 30 minutos em ms

// Tipos
export interface User {
  id: string;
  name: string;
  email: string;
  role: 'administrator' | 'manager' | 'user';
  twoFactorSecret?: string | null;
  isTwoFactorEnabled?: boolean;
}

export type UserRecord = User & { passwordHash: string };

export interface CustomJWTPayload extends Record<string, unknown> {
  userId: string;
  email: string;
  role: string;
  isTwoFactorAuthenticated?: boolean; // Adicionado para 2FA
  type?: 'access' | 'refresh';
  sessionId?: string;
  iat?: number;
  exp?: number;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface SessionInfo {
  sessionId: string;
  userId: string;
  createdAt: number;
  lastActivity: number;
  isActive: boolean;
}

// Armazena sessões ativas em memória (em produção usar Redis)
const activeSessions = new Map<string, SessionInfo>();

// Limpeza de sessões expiradas a cada 10 minutos
setInterval(() => {
  const now = Date.now();
  for (const [sessionId, session] of activeSessions.entries()) {
    if (now - session.lastActivity > SESSION_TIMEOUT || !session.isActive) {
      activeSessions.delete(sessionId);
    }
  }
}, 10 * 60 * 1000);

type EnvUserConfig = {
  id?: string;
  name?: string;
  email: string;
  role?: 'administrator' | 'manager' | 'user';
  password: string;
  twoFactorSecret?: string | null;
};

function loadSystemUsers(): Array<UserRecord> {
  const raw = process.env.ADMIN_USERS;
  if (!raw) {
    return [
      {
        id: 'admin_001',
        name: 'Administrador',
        email: 'admin@zynkpos.com',
        passwordHash: '$2a$12$4AZgGQdJNhkYedKpEv3iKuemJxzG7HagpY.tdZtSF5pbxp7uHkt/K',
        role: 'administrator',
        twoFactorSecret: null,
        isTwoFactorEnabled: false,
      },
      {
        id: 'manager_001',
        name: 'Gerente',
        email: 'manager@zynkpos.com',
        passwordHash: '$2a$12$8Bb5wgxZ8hgRwkeiobX.S.JEYaPR1cu5ixLh4SmG9T/G9rPfbImQm',
        role: 'manager',
        twoFactorSecret: null,
        isTwoFactorEnabled: false,
      },
      {
        id: 'user_001',
        name: 'Usuário',
        email: 'user@zynkpos.com',
        passwordHash: '$2a$12$tQNox/MJz4gck9liQw3BKuBeoSDe80J5WED40GDvWbrT.b9sHNGNW',
        role: 'user',
        twoFactorSecret: null,
        isTwoFactorEnabled: false,
      },
    ];
  }

  try {
    const parsed = JSON.parse(raw) as EnvUserConfig[];
    return parsed
      .filter((entry) => entry && entry.email && entry.password)
      .map<UserRecord>((entry, idx) => {
        const normalizedEmail = entry.email.toLowerCase().trim();
        const isBcrypt = entry.password.startsWith('$2a$') || entry.password.startsWith('$2b$');
        const passwordHash = isBcrypt ? entry.password : bcrypt.hashSync(entry.password, 12);
        return {
          id: entry.id || `admin_env_${idx}`,
          name: entry.name || normalizedEmail,
          email: normalizedEmail,
          passwordHash,
          role: entry.role || 'administrator',
          twoFactorSecret: entry.twoFactorSecret || null,
          isTwoFactorEnabled: Boolean(entry.twoFactorSecret),
        };
      });
  } catch (error) {
    console.error('ADMIN_USERS inválido. Usando usuários padrão.', error);
    return loadSystemUsersFallback();
  }
}

function loadSystemUsersFallback(): Array<UserRecord> {
  return [
    {
      id: 'admin_001',
      name: 'Administrador',
      email: 'admin@zynkpos.com',
      passwordHash: '$2a$12$4AZgGQdJNhkYedKpEv3iKuemJxzG7HagpY.tdZtSF5pbxp7uHkt/K',
      role: 'administrator',
      twoFactorSecret: null,
      isTwoFactorEnabled: false,
    },
    {
      id: 'manager_001',
      name: 'Gerente',
      email: 'manager@zynkpos.com',
      passwordHash: '$2a$12$8Bb5wgxZ8hgRwkeiobX.S.JEYaPR1cu5ixLh4SmG9T/G9rPfbImQm',
      role: 'manager',
      twoFactorSecret: null,
      isTwoFactorEnabled: false,
    },
    {
      id: 'user_001',
      name: 'Usuário',
      email: 'user@zynkpos.com',
      passwordHash: '$2a$12$tQNox/MJz4gck9liQw3BKuBeoSDe80J5WED40GDvWbrT.b9sHNGNW',
      role: 'user',
      twoFactorSecret: null,
      isTwoFactorEnabled: false,
    },
  ];
}

const SYSTEM_USERS: Array<UserRecord> = loadSystemUsers();

/**
 * Autentica usuário com email e senha
 */
export async function authenticateUser(email: string, password: string): Promise<User | null> {
  try {
    // Sanitizar email
    const sanitizedEmail = email.toLowerCase().trim();
    
    // Buscar usuário
    const user = SYSTEM_USERS.find(u => u.email === sanitizedEmail);
    if (!user) {
      // Delay para evitar timing attacks
      await new Promise(resolve => setTimeout(resolve, 1000));
      return null;
    }

    // Verificar senha
    const isValidPassword = await bcrypt.compare(password, user.passwordHash);
    if (!isValidPassword) {
      return null;
    }

    // Retornar dados do usuário (sem senha)
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isTwoFactorEnabled: user.isTwoFactorEnabled, // Retornar status do 2FA
    };
  } catch (error) {
    console.error('Erro na autenticação:', error);
    return null;
  }
}

/**
 * Gera sessão e tokens JWT seguros
 */
export async function generateTokens(user: User, isTwoFactorAuthenticated: boolean = false): Promise<AuthTokens> {
  try {
    // Criar nova sessão
    const sessionId = `session_${user.id}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const now = Date.now();
    
    const sessionInfo: SessionInfo = {
      sessionId,
      userId: user.id,
      createdAt: now,
      lastActivity: now,
      isActive: true,
    };
    
    activeSessions.set(sessionId, sessionInfo);

    // Payload base
    const basePayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
      sessionId,
      isTwoFactorAuthenticated, // Incluir status da autenticação 2FA
    };

    // Gerar access token
    const accessToken = await new SignJWT({
      ...basePayload,
      type: 'access',
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime(TOKEN_EXPIRY)
      .setIssuer('zynkpos-admin')
      .setAudience('zynkpos-admin')
      .sign(JWT_SECRET);

    // Gerar refresh token
    const refreshToken = await new SignJWT({
      ...basePayload,
      type: 'refresh',
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime(REFRESH_TOKEN_EXPIRY)
      .setIssuer('zynkpos-admin')
      .setAudience('zynkpos-admin')
      .sign(REFRESH_SECRET);

    return { accessToken, refreshToken };
  } catch (error) {
    console.error('Erro ao gerar tokens:', error);
    throw new Error('Erro ao gerar tokens de autenticação');
  }
}

/**
 * Gera apenas access token (compatibilidade)
 */
export async function generateToken(user: User): Promise<string> {
  const tokens = await generateTokens(user);
  return tokens.accessToken;
}

/**
 * Verifica e decodifica access token
 */
export async function verifyToken(token: string): Promise<CustomJWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET, {
      issuer: 'zynkpos-admin',
      audience: 'zynkpos-admin'
    });

    const decodedPayload = payload as CustomJWTPayload;
    
    // Verificar se a sessão ainda é válida
    if (decodedPayload.sessionId) {
      const session = activeSessions.get(decodedPayload.sessionId);
      if (!session || !session.isActive) {
        return null;
      }
      
      // Atualizar última atividade
      session.lastActivity = Date.now();
      activeSessions.set(decodedPayload.sessionId, session);
    }

    return decodedPayload;
  } catch (error) {
    console.error('Token inválido:', error);
    return null;
  }
}

/**
 * Verifica refresh token
 */
export async function verifyRefreshToken(token: string): Promise<CustomJWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, REFRESH_SECRET, {
      issuer: 'zynkpos-admin',
      audience: 'zynkpos-admin'
    });

    const decodedPayload = payload as CustomJWTPayload;
    
    // Verificar tipo do token
    if (decodedPayload.type !== 'refresh') {
      return null;
    }
    
    // Verificar se a sessão ainda é válida
    if (decodedPayload.sessionId) {
      const session = activeSessions.get(decodedPayload.sessionId);
      if (!session || !session.isActive) {
        return null;
      }
    }

    return decodedPayload;
  } catch (error) {
    console.error('Refresh token inválido:', error);
    return null;
  }
}

/**
 * Renova access token usando refresh token
 */
export async function refreshAccessToken(refreshToken: string): Promise<string | null> {
  try {
    // Verificar refresh token
    const payload = await verifyRefreshToken(refreshToken);
    if (!payload) {
      return null;
    }

    // Buscar usuário
    const user = SYSTEM_USERS.find(u => u.id === payload.userId);
    if (!user) {
      return null;
    }

    // Gerar novo access token mantendo a mesma sessão
    const userData: User = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    };

    const newAccessToken = await new SignJWT({
      userId: userData.id,
      email: userData.email,
      role: userData.role,
      sessionId: payload.sessionId,
      type: 'access',
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime(TOKEN_EXPIRY)
      .setIssuer('zynkpos-admin')
      .setAudience('zynkpos-admin')
      .sign(JWT_SECRET);

    return newAccessToken;
  } catch (error) {
    console.error('Erro ao renovar token:', error);
    return null;
  }
}

/**
 * Define cookies seguros com ambos os tokens
 */
export function setAuthCookies(tokens: AuthTokens) {
  const accessCookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    maxAge: 15 * 60, // 15 minutos
    path: '/'
  };

  const refreshCookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    maxAge: 7 * 24 * 60 * 60, // 7 dias
    path: '/'
  };

  cookies().set('auth-token', tokens.accessToken, accessCookieOptions);
  cookies().set('refresh-token', tokens.refreshToken, refreshCookieOptions);
}

/**
 * Define cookie seguro com token (compatibilidade)
 */
export function setAuthCookie(token: string) {
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    maxAge: 15 * 60, // 15 minutos
    path: '/'
  };

  cookies().set('auth-token', token, cookieOptions);
}

/**
 * Remove cookies de autenticação
 */
export function clearAuthCookie() {
  cookies().set('auth-token', '', { maxAge: 0, path: '/' });
  cookies().set('refresh-token', '', { maxAge: 0, path: '/' });
}

/**
 * Obtém usuário atual a partir do cookie - versão otimizada
 */
export async function getCurrentUser(): Promise<User | null> {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get('auth-token')?.value;
    
    // Resposta rápida se não há token
    if (!token) {
      return null;
    }

    // Timeout mais agressivo para verificação de token
    const verifyPromise = verifyToken(token);
    const timeoutPromise = new Promise<null>((_, reject) => {
      setTimeout(() => reject(new Error('Token verification timeout')), 2000);
    });

    const payload = await Promise.race([verifyPromise, timeoutPromise]);
    if (!payload) {
      return null;
    }

    // Buscar dados completos do usuário
    const user = SYSTEM_USERS.find(u => u.id === payload.userId);
    if (!user) {
      return null;
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isTwoFactorEnabled: user.isTwoFactorEnabled ?? false,
    };
  } catch (error) {
    console.error('Erro ao obter usuário atual:', error);
    return null;
  }
}

/**
 * Middleware para verificar permissões
 */
export function hasPermission(userRole: string, requiredRole: string): boolean {
  const roleHierarchy = {
    'user': 1,
    'manager': 2,
    'administrator': 3
  };

  const userLevel = roleHierarchy[userRole as keyof typeof roleHierarchy] || 0;
  const requiredLevel = roleHierarchy[requiredRole as keyof typeof roleHierarchy] || 999;

  return userLevel >= requiredLevel;
}

/**
 * Sanitiza entrada do usuário
 */
export function sanitizeInput(input: string): string {
  return input
    .trim()
    .replace(/[<>]/g, '') // Remove caracteres HTML básicos
    .substring(0, 1000); // Limita tamanho
}

/**
 * Valida format de email
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email) && email.length <= 254;
}

/**
 * Invalida sessão específica
 */
export function invalidateSession(sessionId: string): boolean {
  const session = activeSessions.get(sessionId);
  if (session) {
    session.isActive = false;
    activeSessions.set(sessionId, session);
    return true;
  }
  return false;
}

/**
 * Invalida todas as sessões do usuário
 */
export function invalidateUserSessions(userId: string): number {
  let count = 0;
  for (const [sessionId, session] of activeSessions.entries()) {
    if (session.userId === userId && session.isActive) {
      session.isActive = false;
      activeSessions.set(sessionId, session);
      count++;
    }
  }
  return count;
}

/**
 * Lista sessões ativas do usuário
 */
export function getUserActiveSessions(userId: string): SessionInfo[] {
  const sessions: SessionInfo[] = [];
  for (const session of activeSessions.values()) {
    if (session.userId === userId && session.isActive) {
      sessions.push({ ...session });
    }
  }
  return sessions.sort((a, b) => b.lastActivity - a.lastActivity);
}

/**
 * Verifica se sessão está ativa e dentro do timeout
 */
export function isSessionValid(sessionId: string): boolean {
  const session = activeSessions.get(sessionId);
  if (!session || !session.isActive) {
    return false;
  }
  
  const now = Date.now();
  return (now - session.lastActivity) <= SESSION_TIMEOUT;
}

// --- Funções para Autenticação de Dois Fatores (2FA) ---

/**
 * Gera um segredo 2FA e o OTPAuth URL para o QR Code.
 */
export async function generateTwoFactorSecret(email: string) {
  const secret = authenticator.generateSecret();
  const otpauthUrl = authenticator.keyuri(email, 'ZynkPOS Admin', secret);

  // Salvar o segredo temporariamente ou associado ao usuário no DB
  const user = SYSTEM_USERS.find(u => u.email === email);
  if (user) {
    user.twoFactorSecret = secret; // Em produção, isso seria uma atualização no DB
  }

  const qrCodeDataUrl = await qrcode.toDataURL(otpauthUrl);

  return { secret, qrCodeDataUrl };
}

/**
 * Verifica o token 2FA fornecido pelo usuário.
 */
export function verifyTwoFactorToken(secret: string, token: string): boolean {
  // O `window` define uma janela de tolerância para tokens que acabaram de expirar
  return authenticator.verify({ token, secret });
}

/**
 * Ativa o 2FA para um usuário após verificação bem-sucedida.
 */
export function enableTwoFactorForUser(email: string): boolean {
  const user = SYSTEM_USERS.find(u => u.email === email);
  if (user && user.twoFactorSecret) {
    user.isTwoFactorEnabled = true; // Em produção, isso seria uma atualização no DB
    return true;
  }
  return false;
}

/**
 * Desativa o 2FA para um usuário.
 */
export function disableTwoFactorForUser(email: string): boolean {
  const user = SYSTEM_USERS.find(u => u.email === email);
  if (user) {
    user.isTwoFactorEnabled = false;
    user.twoFactorSecret = null; // Em produção, isso seria uma atualização no DB
    return true;
  }
  return false;
}

/**
 * Busca um usuário pelo email (função auxiliar).
 */
export function findUserByEmail(email: string): UserRecord | undefined {
  const user = SYSTEM_USERS.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (!user) return undefined;

  // Retorna uma cópia para evitar mutação direta do objeto original
  return { ...user };
}
