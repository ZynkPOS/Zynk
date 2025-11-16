export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase';

const ORIGINS = [
  'http://localhost:1421',
  'http://127.0.0.1:1421',
  process.env.NEXT_PUBLIC_ADMIN_ORIGIN || '',
  'tauri://localhost',
  'app://.',
].filter(Boolean);

function corsHeaders(origin: string) {
  const allowed = ORIGINS.some((o) => origin?.startsWith(o));
  return {
    'Access-Control-Allow-Origin': allowed ? origin : ORIGINS[0] || '*',
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Credentials': 'true',
  };
}

const Body = z.object({
  license_id: z.string().uuid(),
  fingerprint: z.string().min(1),
  app_version: z.string().min(1),
});

export async function OPTIONS(req: NextRequest) {
  const origin = req.headers.get('origin') || '';
  return new NextResponse(null, { status: 200, headers: corsHeaders(origin) });
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin') || '';
  try {
    const json = await req.json().catch(() => ({}));
    const { license_id } = Body.parse(json);

    const { data: licRow, error } = await supabaseAdmin
      .from('licenses')
      .select('id, status, valid_to, grace_days, features')
      .eq('id', license_id)
      .single();

    if (error || !licRow) {
      return NextResponse.json(
        { error: error?.message || 'Licença não encontrada' },
        { status: 404, headers: corsHeaders(origin) }
      );
    }

    const toISO = (value?: string | null) => {
      if (!value) return null;
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? null : date.toISOString();
    };

    const validToISO = toISO(licRow.valid_to);
    const graceDays = licRow.grace_days ?? 5;
    const expMs = validToISO ? new Date(validToISO).getTime() : NaN;

    let status: 'active' | 'revoked' | 'expired' = 'active';
    if (licRow.status === 'revoked') status = 'revoked';
    else if (Number.isNaN(expMs) || Date.now() > expMs + graceDays * 86400000) status = 'expired';

    return NextResponse.json(
      {
        status,
        features: (licRow as { features?: Record<string, boolean> }).features ?? {},
        valid_to: validToISO,
      },
      { headers: corsHeaders(origin) }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erro interno';
    return NextResponse.json(
      { error: message },
      { status: 500, headers: corsHeaders(origin) }
    );
  }
}
