export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { authenticateUser, generateTokens, setAuthCookies, findUserByEmail, verifyTwoFactorToken } from '@/lib/auth';
import { LoginSchema } from '@/lib/schemas';
import { validateRequestBody } from '@/lib/validation';
import logger from '@/lib/logger';

// Rate limiting simples (em produção usar Redis)
const attemptTracker = new Map<string, { attempts: number; lastAttempt: number }>();
const MAX_ATTEMPTS = 5;
const LOCKOUT_TIME = 15 * 60 * 1000; // 15 minutos

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const attempts = attemptTracker.get(ip);
  
  if (!attempts) {
    return false;
  }
  
  // Reset if lockout period passed
  if (now - attempts.lastAttempt > LOCKOUT_TIME) {
    attemptTracker.delete(ip);
    return false;
  }
  
  return attempts.attempts >= MAX_ATTEMPTS;
}

function recordAttempt(ip: string, success: boolean) {
  const now = Date.now();
  const attempts = attemptTracker.get(ip);
  
  if (success) {
    attemptTracker.delete(ip);
  } else {
    if (!attempts) {
      attemptTracker.set(ip, { attempts: 1, lastAttempt: now });
    } else {
      attemptTracker.set(ip, { 
        attempts: attempts.attempts + 1, 
        lastAttempt: now 
      });
    }
  }
}

export async function POST(request: NextRequest) {
  const ip = request.ip || 'unknown';
  
  try {
    logger.info('Tentativa de login', { ip });
    
    // Rate limiting
    if (isRateLimited(ip)) {
      logger.warn('Rate limit excedido', { ip, endpoint: '/api/auth/login' });
      return NextResponse.json(
        { 
          success: false, 
          error: 'Muitas tentativas de login. Tente novamente em 15 minutos.' 
        },
        { status: 429 }
      );
    }

    // Validação do body
    const validation = await validateRequestBody(request, LoginSchema, 'login');
    if (!validation.success) {
      recordAttempt(ip, false);
      return NextResponse.json(
        { 
          success: false, 
          error: validation.error?.message,
          details: validation.error?.details
        },
        { status: 400 }
      );
    }

    const { email, password, twoFactorToken } = validation.data!;

    // Autenticação
    const user = await authenticateUser(email, password);
    
    if (!user) {
      recordAttempt(ip, false);
      logger.warn('Falha na autenticação', { email, ip });
      
      return NextResponse.json(
        { success: false, error: 'Credenciais inválidas' },
        { status: 401 }
      );
    }

    // Verificar se o usuário tem 2FA ativado
    const fullUser = findUserByEmail(email);
    
    if (fullUser?.isTwoFactorEnabled) {
      // 2FA está ativado - verificar se o token foi fornecido
      if (!twoFactorToken) {
        logger.info('Login requer 2FA', { email, ip });
        return NextResponse.json(
          {
            success: false,
            requiresTwoFactor: true,
            message: 'Autenticação de dois fatores necessária',
          },
          { status: 200 }
        );
      }

      // Verificar o token 2FA
      if (!fullUser.twoFactorSecret) {
        logger.error('Configuração de 2FA inválida', { email });
        return NextResponse.json(
          { success: false, error: 'Configuração de 2FA inválida' },
          { status: 500 }
        );
      }

      const isValid2FA = verifyTwoFactorToken(fullUser.twoFactorSecret, twoFactorToken);

      if (!isValid2FA) {
        recordAttempt(ip, false);
        logger.warn('Código 2FA inválido', { email, ip });
        return NextResponse.json(
          { success: false, error: 'Código 2FA inválido' },
          { status: 401 }
        );
      }

      // Token 2FA válido - gerar tokens com flag de 2FA autenticado
      const tokens = await generateTokens(user, true);
      setAuthCookies(tokens);
      
      recordAttempt(ip, true);
      logger.info('Login com 2FA realizado com sucesso', { userId: user.id, ip });
      
      return NextResponse.json({
        success: true,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role
        }
      });
    }

    // Gerar tokens (sem 2FA)
    const tokens = await generateTokens(user, false);
    
    // Definir cookies seguros
    setAuthCookies(tokens);
    
    // Sucesso
    recordAttempt(ip, true);
    logger.info('Login realizado com sucesso', { userId: user.id, ip });
    
    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });

  } catch (error) {
    logger.error('Erro no processo de login', undefined, error as Error);
    
    return NextResponse.json(
      { success: false, error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}