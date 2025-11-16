export const runtime = 'nodejs';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase';
import type { LicensePayload } from '@pdv/shared';
import logger from '@/lib/logger';

// Função para lidar com preflight CORS
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
      'Access-Control-Max-Age': '86400',
    },
  });
}

const GenerateLicenseSchema = z.object({
  licenseId: z.string().uuid('ID da licença inválido'),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { licenseId } = GenerateLicenseSchema.parse(body);

    // Buscar licença no banco
    const { data: license, error: licenseError } = await supabaseAdmin
      .from('licenses')
      .select(`
        id,
        customer_id,
        key,
        plan,
        valid_from,
        valid_to,
        devices_limit,
        seats,
        grace_days
      `)
      .eq('id', licenseId)
      .maybeSingle();

    if (licenseError || !license) {
      logger.warn('Licença não encontrada para gerar arquivo', { licenseId, error: licenseError });
      return NextResponse.json(
        { error: 'Licença não encontrada' },
        { status: 404 }
      );
    }

    // Criar payload da licença
  // (Opcional) Nome do arquivo baseado no cliente — não obrigatório para gerar a .lic
  const customer = undefined as unknown as { name?: string } | undefined;

    const licensePayload: LicensePayload = {
      license_id: license.id,
      key: license.key,
      plan: license.plan,
      customer_id: license.customer_id,
      valid_from: typeof license.valid_from === 'string' ? license.valid_from : new Date().toISOString().split('T')[0],
      valid_to: typeof license.valid_to === 'string' ? license.valid_to : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      devices_limit: license.devices_limit || 1,
      seats: license.seats || 1,
      grace_days: license.grace_days || 5,
      nonce: Math.random().toString(36).substring(2, 15),
      issued_at: new Date().toISOString(),
      features: {},
    };

    // Para desenvolvimento, vamos criar um JWT simples manualmente
    // Em produção, usar biblioteca de JWT apropriada
    const header = {
      alg: 'HS256',
      typ: 'JWT'
    };

    const payload = licensePayload;

    let licenseFile: string;
    try {
      const encodedHeader = Buffer.from(JSON.stringify(header)).toString('base64');
      const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64');
      // Assinatura simples para desenvolvimento (NÃO usar em produção)
      const signature = Buffer.from(`${license.key || 'KEY'}_${Date.now()}_signature`).toString('base64');
      licenseFile = `${encodedHeader}.${encodedPayload}.${signature}`;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      logger.error('Falha ao montar arquivo de licença', { msg });
      return NextResponse.json(
        { error: 'Falha ao montar arquivo de licença', details: msg },
        { status: 500 }
      );
    }

    logger.info('Arquivo de licença gerado', {
      licenseId,
      customerId: license.customer_id,
      plan: license.plan
    });

  const customerName = customer?.name?.replace(/\s+/g, '_') || 'license';
    return new NextResponse(licenseFile, {
      headers: {
        'Content-Type': 'text/plain',
        'Content-Disposition': `attachment; filename="${customerName}_${license.plan}.lic"`
      }
    });

  } catch (error) {
    logger.error('Erro ao gerar arquivo de licença', { error });
    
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