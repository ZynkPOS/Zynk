export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@supabase/supabase-js';
import { decodeJwsPayload } from '@/lib/jws';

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
  lic: z.string().min(1),
  fingerprint: z.string().min(1),
});

// Supabase Admin Client
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false } }
);

export async function OPTIONS(req: NextRequest) {
  const origin = req.headers.get('origin') || '';
  return new NextResponse(null, { status: 200, headers: corsHeaders(origin) });
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin') || '';
  try {
    // Tentar parser do corpo de forma mais resiliente (alguns proxies/dev podem quebrar req.json())
    const raw = await req.text().catch(() => '');
    let body: unknown = {};
    if (raw && raw.trim().length) {
      try {
        body = JSON.parse(raw);
      } catch {
        body = {};
      }
    }

    // Atalho de DEV: se habilitado, não exige payload
    if (process.env.DEV_VALIDATE_ALWAYS_TRUE === '1') {
      const now = new Date();
      const plus30 = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      return NextResponse.json(
        {
          valid: true,
          license: {
            license_id: '00000000-0000-0000-0000-DEV-DEV-DEV',
            status: 'active',
            customer_name: 'Dev Customer',
            plan: 'pro',
            plan_type: 'pro',
            valid_from: now.toISOString(),
            valid_to: plus30.toISOString(),
            grace_days: 5,
            key: 'DEV-KEY',
            devices_limit: 3,
            store_id: null,
            created_at: now.toISOString(),
            updated_at: now.toISOString(),
          },
        },
        { headers: corsHeaders(origin) },
      );
    }

    // Validar corpo (lic e fingerprint obrigatórios)
    const parsed = Body.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { valid: false, step: 'body', error: parsed.error.issues },
        { status: 400, headers: corsHeaders(origin) },
      );
    }
    const { lic } = parsed.data;

    // === Caminho real (sem DEV_VALIDATE_ALWAYS_TRUE) ===
    // 1) Decodifica o JWS (base64url, sem verificar assinatura aqui)
    let payload: { license_id?: string };
    try {
      payload = decodeJwsPayload<{ license_id?: string }>(lic);
    } catch (err) {
      return NextResponse.json(
        { valid: false, step: 'jws', error: 'Formato JWS inválido' },
        { status: 400, headers: corsHeaders(origin) },
      );
    }
    if (!payload.license_id) {
      return NextResponse.json(
        { valid: false, step: 'payload', error: 'license_id ausente no payload' },
        { status: 400, headers: corsHeaders(origin) },
      );
    }

  // 2) Busca no banco (inclui features e, quando possível, nome do cliente via join)
    let { data: licRow, error: dbErr } = await supabaseAdmin
      .from('licenses')
      .select(`
        id,
        status,
        plan,
        valid_from,
        valid_to,
        grace_days,
        key,
        devices_limit,
        created_at,
        features,
        customers!fk_licenses_customer(name)
      `)
      .eq('id', payload.license_id)
      .maybeSingle();

  // Fallback: se a coluna features não existir (42703) ou não estiver no cache (PGRST204), refaz sem essas colunas
    if (dbErr && ((dbErr as any).code === '42703' || (dbErr as any).code === 'PGRST204')) {
      const retry = await supabaseAdmin
        .from('licenses')
        .select(`
          id,
          status,
          plan,
          valid_from,
          valid_to,
          grace_days,
          key,
          devices_limit,
          created_at,
          customers!fk_licenses_customer(name)
        `)
        .eq('id', payload.license_id)
        .maybeSingle();
      licRow = retry.data as any;
      dbErr = retry.error as any;
    }

    // Fallback adicional: quando o PostgREST não consegue reduzir a resposta a um único objeto
    // (ex.: join multiplicando linhas por falta de FK) OU quando o embed é ambíguo entre licenses e customers,
    // remove o join de customers.
    const msg = (dbErr as any)?.message as string | undefined;
    if (dbErr && typeof msg === 'string' && (msg.includes('Cannot coerce the result to a single JSON object') || msg.includes('Could not embed because more than one relationship was found'))) {
      const retryNoCustomer = await supabaseAdmin
        .from('licenses')
        .select(`
          id,
          status,
          plan,
          valid_from,
          valid_to,
          grace_days,
          key,
          devices_limit,
          created_at,
          features
        `)
        .eq('id', payload.license_id)
        .maybeSingle();
      licRow = retryNoCustomer.data as any;
      dbErr = retryNoCustomer.error as any;

  // E se ainda falhar por ausência de features, retenta sem essas colunas
      if (dbErr && ((dbErr as any).code === '42703' || (dbErr as any).code === 'PGRST204')) {
        const retryNoCustomerNoFeatures = await supabaseAdmin
          .from('licenses')
          .select(`
            id,
            status,
            plan,
            valid_from,
            valid_to,
            grace_days,
            key,
            devices_limit,
            created_at
          `)
          .eq('id', payload.license_id)
          .maybeSingle();
        licRow = retryNoCustomerNoFeatures.data as any;
        dbErr = retryNoCustomerNoFeatures.error as any;
      }
    }

    if (dbErr || !licRow) {
      return NextResponse.json(
        { valid: false, step: 'db', error: dbErr?.message || 'Licença não encontrada' },
        { status: 404, headers: corsHeaders(origin) },
      );
    }

    const toISO = (value?: string | null) => {
      if (!value) return null;
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? null : date.toISOString();
    };

  const validFromISO = toISO((licRow as any).valid_from) ?? new Date().toISOString();
  const validToISO = toISO((licRow as any).valid_to) ?? new Date(Date.now() + 30 * 86400000).toISOString();
  const graceDays = (licRow as any).grace_days ?? 5;
    const expMs = new Date(validToISO).getTime();
    const valid = licRow.status === 'active' && !Number.isNaN(expMs) && Date.now() <= expMs + graceDays * 86400000;

    // ✅ Sempre devolva o objeto license completo com datas em ISO e feature map
    return NextResponse.json(
      {
        valid,
        license: {
          license_id: licRow.id,
          status: licRow.status,
          customer_name: (licRow as any).customers?.name ?? null,
          plan: (licRow as any).plan ?? 'basic',
          plan_type: (licRow as any).plan ?? 'basic',
          valid_from: validFromISO,
          valid_to: validToISO,
          grace_days: graceDays,
          key: licRow.key,
          devices_limit: (licRow as any).devices_limit ?? 1,
          store_id: (licRow as any).store_id,
          created_at: toISO((licRow as any).created_at),
          updated_at: toISO((licRow as any).updated_at) ?? toISO((licRow as any).created_at) ?? validFromISO,
          features: ((licRow as any).features as Record<string, boolean> | undefined) ?? {},
        },
      },
      { headers: corsHeaders(origin) },
    );
  } catch (err: unknown) {
    if (err instanceof Error) {
      console.error('VALIDATE 500:', err.message, err);
    } else {
      console.error('VALIDATE 500: erro não identificado', err);
    }
    return NextResponse.json(
      {
        valid: false,
        step: 'catch',
        error: err instanceof Error ? err.message : 'Erro interno',
      },
      { status: 500, headers: corsHeaders(origin) },
    );
  }
}
