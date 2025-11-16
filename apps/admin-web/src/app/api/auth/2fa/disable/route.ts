export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { getCurrentUser, disableTwoFactorForUser, findUserByEmail } from '@/lib/auth';
import bcrypt from 'bcryptjs';

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const { password } = await request.json();
    
    // Para desativar, exigimos a senha do usuário como medida de segurança
    if (!password) {
      return NextResponse.json({ error: 'Senha é obrigatória' }, { status: 400 });
    }

    // Buscar o hash da senha para verificação
  const fullUser = findUserByEmail(user.email);
  if (!fullUser || !fullUser.passwordHash) {
        return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 });
    }

  const isPasswordValid = await bcrypt.compare(password, fullUser.passwordHash);
    if (!isPasswordValid) {
        return NextResponse.json({ error: 'Senha inválida' }, { status: 403 });
    }

    // Desativar 2FA
    const success = disableTwoFactorForUser(user.email);

    if (success) {
      return NextResponse.json({ message: '2FA desativado com sucesso.' });
    } else {
      return NextResponse.json({ error: 'Não foi possível desativar o 2FA.' }, { status: 500 });
    }
  } catch (error) {
    console.error('Erro ao desativar 2FA:', error);
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 });
  }
}
