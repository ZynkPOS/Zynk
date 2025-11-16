export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { getCurrentUser, generateTwoFactorSecret } from '@/lib/auth';

export async function POST() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    // Gerar segredo e QR code
    const { secret, qrCodeDataUrl } = await generateTwoFactorSecret(user.email);

    // Retornar o QR code e o segredo para o frontend
    // O segredo é retornado para que o usuário possa anotá-lo como backup
    return NextResponse.json({ secret, qrCodeDataUrl });
  } catch (error) {
    console.error('Erro ao configurar 2FA:', error);
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 });
  }
}
