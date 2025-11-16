import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase';
import logger from '@/lib/logger';

interface RouteParams {
  params: {
    id: string;
  };
}

const RenewLicenseSchema = z.object({
  months: z.number().min(1).max(36).default(12), // Renovar por 1 a 36 meses
});

export async function POST(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id } = params;
    const body = await request.json();
    const { months } = RenewLicenseSchema.parse(body);

    // Buscar licença atual
    const { data: license, error: fetchError } = await supabaseAdmin
      .from('licenses')
      .select('id, status, valid_from, valid_to, customer_id, plan')
      .eq('id', id)
      .single();

    if (fetchError || !license) {
      logger.warn('Licença não encontrada para renovação', { id, error: fetchError });
      return NextResponse.json(
        { error: 'Licença não encontrada' },
        { status: 404 }
      );
    }

    // Calcular novas datas
    const now = new Date();
    const currentValidTo = new Date(license.valid_to);
    
    // Se a licença já expirou, começar da data atual
    // Se ainda está válida, estender a partir da data de expiração atual
    const newValidFrom = currentValidTo > now 
      ? license.valid_from 
      : now.toISOString().split('T')[0];
    
    const baseDate = currentValidTo > now ? currentValidTo : now;
    const newValidTo = new Date(baseDate);
    newValidTo.setMonth(newValidTo.getMonth() + months);

    // Atualizar licença
    const { data: updatedLicense, error: updateError } = await supabaseAdmin
      .from('licenses')
      .update({
        valid_from: newValidFrom,
        valid_to: newValidTo.toISOString().split('T')[0],
        status: 'active', // Reativar se estava expirada/revogada
      })
      .eq('id', id)
      .select()
      .single();

    if (updateError) {
      logger.error('Erro ao renovar licença', { id, error: updateError });
      return NextResponse.json(
        { error: 'Erro ao renovar licença' },
        { status: 500 }
      );
    }

    logger.info('Licença renovada com sucesso', {
      licenseId: id,
      customerId: license.customer_id,
      plan: license.plan,
      months,
      newValidTo: newValidTo.toISOString().split('T')[0],
    });

    return NextResponse.json({
      success: true,
      message: `Licença renovada por ${months} ${months === 1 ? 'mês' : 'meses'}`,
      license: {
        id: updatedLicense.id,
        valid_from: updatedLicense.valid_from,
        valid_to: updatedLicense.valid_to,
        status: updatedLicense.status,
      },
    });

  } catch (error) {
    logger.error('Erro ao processar renovação de licença', { error, id: params.id });
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Dados inválidos', details: error.errors },
        { status: 400 }
      );
    }
    
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}
