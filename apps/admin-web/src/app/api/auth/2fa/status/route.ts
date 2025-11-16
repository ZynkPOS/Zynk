import { NextResponse } from 'next/server';
import { getCurrentUser, findUserByEmail } from '@/lib/auth';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const fullUser = findUserByEmail(user.email);

    const hasSecret = !!fullUser?.twoFactorSecret;
    const isTwoFactorEnabled = !!fullUser?.isTwoFactorEnabled;

    return NextResponse.json({
      isTwoFactorEnabled,
      requiresTwoFactorSetup: hasSecret && !isTwoFactorEnabled,
    });
  } catch (error) {
    console.error('Erro ao obter status do 2FA:', error);
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 });
  }
}
