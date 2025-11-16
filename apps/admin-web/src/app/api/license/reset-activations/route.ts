import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import logger from '@/lib/logger';

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const licenseId = searchParams.get('licenseId');
    
    if (!licenseId) {
      return NextResponse.json(
        { error: 'License ID é obrigatório' },
        { status: 400 }
      );
    }

    // Remover todas as ativações para a licença
    const { error: deleteError } = await supabaseAdmin
      .from('activations')
      .delete()
      .eq('license_id', licenseId);

    if (deleteError) {
      console.error('Erro ao remover ativações:', deleteError);
      return NextResponse.json(
        { error: 'Erro ao remover ativações' },
        { status: 500 }
      );
    }

    logger.info('Ativações removidas para desenvolvimento', { licenseId });

    return NextResponse.json({
      success: true,
      message: 'Ativações removidas com sucesso'
    });

  } catch (error) {
    logger.error('Erro ao remover ativações', { error });
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}