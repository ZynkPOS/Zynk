export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase';
import { decodeJwsPayload } from '@/lib/jws';

const ORIGINS = [
  'http://localhost:1421',
  'http://127.0.0.1:1421',
  process.env.NEXT_PUBLIC_ADMIN_ORIGIN || '',
  'tauri://localhost',
  'app://.',
].filter(Boolean);

const ActivationSchema = z.object({
  fingerprint: z.string().min(8, 'Fingerprint inválido'),
  key: z.string().optional(),
  lic: z.string().optional(),
}).superRefine((data, ctx) => {
  if (!data.key && !data.lic) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Informe uma license key ou payload lic',
      path: ['key'],
    })
  }
});

function corsHeaders(origin: string) {
  const allowed = ORIGINS.some((o) => origin?.startsWith(o));
  return {
    'Access-Control-Allow-Origin': allowed ? origin : ORIGINS[0] || '*',
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Credentials': 'true',
  };
}

export async function OPTIONS(req: NextRequest) {
  const origin = req.headers.get('origin') || '';
  return new NextResponse(null, { status: 200, headers: corsHeaders(origin) });
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin') || '';
  try {
    const body = await req.json().catch(() => ({}));
    const parsed = ActivationSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          step: 'validation',
          error: parsed.error.format(),
        },
        { status: 400, headers: corsHeaders(origin) },
      );
    }

    const { fingerprint, key, lic } = parsed.data;

    let licenseId: string | null = null;
    let licenseKey = key ?? null;

    if (lic) {
      try {
        const payload = decodeJwsPayload<{ license_id?: string; key?: string }>(lic);
        licenseId = payload.license_id ?? null;
        if (!licenseKey && payload.key) {
          licenseKey = payload.key;
        }
      } catch (error) {
        return NextResponse.json(
          {
            success: false,
            step: 'decode',
            error: 'Payload de licença inválido',
          },
          { status: 400, headers: corsHeaders(origin) },
        );
      }
    }

    if (!licenseId && !licenseKey) {
      return NextResponse.json(
        {
          success: false,
          step: 'lookup',
          error: 'Não foi possível determinar a licença',
        },
        { status: 400, headers: corsHeaders(origin) },
      );
    }

    let query = supabaseAdmin
      .from('licenses')
      .select('id, key, status, devices_limit')
      .limit(1);

    if (licenseId) {
      query = query.eq('id', licenseId);
    } else if (licenseKey) {
      query = query.eq('key', licenseKey);
    }

    const { data: license, error: licenseError } = await query.single();

    if (licenseError || !license) {
      return NextResponse.json(
        {
          success: false,
          step: 'license',
          error: 'Licença não encontrada',
        },
        { status: 404, headers: corsHeaders(origin) },
      );
    }

    if (license.status !== 'active') {
      return NextResponse.json(
        {
          success: false,
          step: 'license',
          error: `Licença ${license.status}`,
        },
        { status: 403, headers: corsHeaders(origin) },
      );
    }

    const { data: activations, error: activationsError, count } = await supabaseAdmin
      .from('activations')
      .select('id, device_fingerprint, activated_at, last_heartbeat', { count: 'exact' })
      .eq('license_id', license.id);

    if (activationsError) {
      return NextResponse.json(
        {
          success: false,
          step: 'activations',
          error: 'Erro ao consultar ativações',
        },
        { status: 500, headers: corsHeaders(origin) },
      );
    }

    const existingActivation = activations?.find((act) => act.device_fingerprint === fingerprint);
    const nowIso = new Date().toISOString();

    if (existingActivation) {
      const { error: updateError } = await supabaseAdmin
        .from('activations')
        .update({ last_heartbeat: nowIso })
        .eq('id', existingActivation.id);

      if (updateError) {
        return NextResponse.json(
          {
            success: false,
            step: 'update',
            error: 'Erro ao atualizar ativação existente',
          },
          { status: 500, headers: corsHeaders(origin) },
        );
      }

      return NextResponse.json(
        {
          success: true,
          status: 'already-activated',
          activation_id: existingActivation.id,
          license_id: license.id,
          last_heartbeat: nowIso,
        },
        { status: 200, headers: corsHeaders(origin) },
      );
    }

    const devicesLimit = license.devices_limit ?? 1;
    const currentActivations = count ?? activations?.length ?? 0;

    if (currentActivations >= devicesLimit) {
      return NextResponse.json(
        {
          success: false,
          step: 'limit',
          error: 'Limite de dispositivos atingido',
          limit: devicesLimit,
        },
        { status: 403, headers: corsHeaders(origin) },
      );
    }

    const { data: newActivation, error: insertError } = await supabaseAdmin
      .from('activations')
      .insert({
        license_id: license.id,
        device_fingerprint: fingerprint,
        activated_at: nowIso,
        last_heartbeat: nowIso,
      })
      .select('id, activated_at, last_heartbeat')
      .single();

    if (insertError || !newActivation) {
      return NextResponse.json(
        {
          success: false,
          step: 'insert',
          error: 'Erro ao registrar ativação',
        },
        { status: 500, headers: corsHeaders(origin) },
      );
    }

    return NextResponse.json(
      {
        success: true,
        status: 'activated',
        activation_id: newActivation.id,
        license_id: license.id,
        activated_at: newActivation.activated_at,
        remaining_slots: devicesLimit - (currentActivations + 1),
      },
      { status: 200, headers: corsHeaders(origin) },
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erro interno';
    return NextResponse.json(
      { success: false, step: 'catch', error: message },
      { status: 500, headers: corsHeaders(origin) },
    );
  }
}
