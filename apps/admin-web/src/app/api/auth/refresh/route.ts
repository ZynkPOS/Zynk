export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { refreshAccessToken, setAuthCookie, verifyRefreshToken } from '@/lib/auth';
import logger from '@/lib/logger';

export async function POST(request: NextRequest) {
  try {
    // Obter refresh token do cookie
    const refreshToken = request.cookies.get('refresh-token')?.value;
    
    if (!refreshToken) {
      logger.warn('Tentativa de refresh sem token', {
        ip: request.ip || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown'
      });
      
      return NextResponse.json(
        { error: 'Refresh token não encontrado' },
        { status: 401 }
      );
    }

    // Verificar refresh token
    const payload = await verifyRefreshToken(refreshToken);
    if (!payload) {
      logger.warn('Tentativa de refresh com token inválido', {
        ip: request.ip || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown'
      });
      
      return NextResponse.json(
        { error: 'Refresh token inválido' },
        { status: 401 }
      );
    }

    // Gerar novo access token
    const newAccessToken = await refreshAccessToken(refreshToken);
    if (!newAccessToken) {
      logger.error(
        'Falha ao gerar novo access token',
        undefined,
        new Error('Token generation failed')
      );
      
      return NextResponse.json(
        { error: 'Erro interno do servidor' },
        { status: 500 }
      );
    }

    // Definir novo cookie com access token
    setAuthCookie(newAccessToken);

    logger.info('Token renovado com sucesso', {
      userId: payload.userId,
      sessionId: payload.sessionId
    });

    return NextResponse.json({
      message: 'Token renovado com sucesso',
      user: {
        id: payload.userId,
        email: payload.email,
        role: payload.role
      }
    });

  } catch (error) {
    logger.error('Erro no refresh de token', undefined, error as Error);
    
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}