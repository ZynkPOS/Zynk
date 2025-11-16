export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { 
  getCurrentUser, 
  getUserActiveSessions, 
  invalidateSession, 
  invalidateUserSessions 
} from '@/lib/auth';
import logger from '@/lib/logger';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Não autorizado' },
        { status: 401 }
      );
    }

    const sessions = getUserActiveSessions(user.id);
    
    return NextResponse.json({
      sessions: sessions.map(session => ({
        sessionId: session.sessionId,
        createdAt: new Date(session.createdAt).toISOString(),
        lastActivity: new Date(session.lastActivity).toISOString(),
        isActive: session.isActive,
      }))
    });

  } catch (error) {
    logger.error('Erro ao listar sessões', undefined, error as Error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Não autorizado' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('sessionId');
    const action = searchParams.get('action');

    if (action === 'all') {
      // Invalidar todas as sessões do usuário
      const count = invalidateUserSessions(user.id);
      
      logger.info('Todas as sessões do usuário invalidadas', { 
        userId: user.id, 
        count 
      });

      return NextResponse.json({
        message: `${count} sessões invalidadas`,
        count
      });
    }

    if (!sessionId) {
      return NextResponse.json(
        { error: 'sessionId é obrigatório' },
        { status: 400 }
      );
    }

    // Invalidar sessão específica
    const success = invalidateSession(sessionId);
    
    if (!success) {
      return NextResponse.json(
        { error: 'Sessão não encontrada' },
        { status: 404 }
      );
    }

    logger.info('Sessão invalidada', { 
      userId: user.id, 
      sessionId 
    });

    return NextResponse.json({
      message: 'Sessão invalidada com sucesso'
    });

  } catch (error) {
    logger.error('Erro ao invalidar sessão', undefined, error as Error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}