export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { 
  getCurrentUser, 
  verifyTwoFactorToken, 
  enableTwoFactorForUser,
  findUserByEmail,
  generateTokens,
  setAuthCookies
} from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const { token } = await request.json();
    if (!token) {
      return NextResponse.json({ error: 'Token 2FA é obrigatório' }, { status: 400 });
    }

    // Precisamos buscar o usuário novamente para obter o segredo 2FA
    const fullUser = findUserByEmail(user.email);
    if (!fullUser || !fullUser.twoFactorSecret) {
      return NextResponse.json({ error: 'Configuração 2FA não iniciada' }, { status: 400 });
    }

    // Verificar o token
    const isValid = verifyTwoFactorToken(fullUser.twoFactorSecret, token);

    if (!isValid) {
      return NextResponse.json({ error: 'Token 2FA inválido' }, { status: 400 });
    }

    // Ativar 2FA para o usuário
    enableTwoFactorForUser(user.email);

    // Gerar novos tokens de autenticação com o status 2FA
    // O `true` indica que a sessão atual foi autenticada com 2FA
    const tokens = await generateTokens(user, true);
    setAuthCookies(tokens);

    return NextResponse.json({ message: '2FA ativado com sucesso!' });
  } catch (error) {
    console.error('Erro ao verificar 2FA:', error);
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 });
  }
}
