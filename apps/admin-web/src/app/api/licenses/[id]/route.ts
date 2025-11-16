import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import logger from '@/lib/logger';

type JoinedCustomer =
  | null
  | undefined
  | {
      id?: string;
      name?: string;
      email?: string;
    }
  | Array<{
      id?: string;
      name?: string;
      email?: string;
    }>;

interface LicenseWithCustomer {
  id: string;
  customer_id: string;
  plan: string;
  status: string;
  key: string;
  seats: number | null;
  devices_limit: number | null;
  grace_days: number | null;
  valid_from: string | null;
  valid_to: string | null;
  created_at: string;
  features: Record<string, boolean> | null;
  customers: JoinedCustomer;
}

interface LicenseLookup {
  id: string;
  key: string;
  customer_id: string;
  customers: JoinedCustomer;
}

interface LicenseStatus {
  id: string;
  status: string;
}

type LicenseUpdatePayload = {
  plan?: string;
  status?: string;
  devices_limit?: number;
  valid_from?: string;
  valid_to?: string;
  grace_days?: number;
  features?: Record<string, boolean>;
};

interface LicenseUpdateRequest {
  plan?: string;
  status?: string;
  maxDevices?: number;
  validFrom?: string;
  validUntil?: string;
  graceDays?: number;
  features?: Record<string, boolean>;
}

interface LicenseStatusUpdateRequest {
  status?: string;
  features?: Record<string, boolean>;
}

function pickCustomer(customer: JoinedCustomer) {
  if (!customer) return undefined;
  return Array.isArray(customer) ? customer[0] : customer;
}

function normalizeFeatures(features: unknown): Record<string, boolean> {
  if (!features || typeof features !== 'object') {
    return {};
  }

  return Object.entries(features as Record<string, unknown>).reduce<Record<string, boolean>>(
    (acc, [key, value]) => {
      acc[key] = Boolean(value);
      return acc;
    },
    {}
  );
}

interface RouteParams {
  params: {
    id: string;
  };
}

export async function GET(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id } = params;

    // Buscar licença específica no Supabase
    let { data: license, error } = await supabaseAdmin
      .from('licenses')
      .select(`
        id,
        customer_id,
        plan,
        status,
        key,
        seats,
        devices_limit,
        grace_days,
        valid_from,
        valid_to,
        features,
        created_at,
        customers!fk_licenses_customer(
          id,
          name,
          email
        )
      `)
      .eq('id', id)
  .single<LicenseWithCustomer>();

    if (error) {
      if ((error as any)?.code === '42703' || (error as any)?.code === 'PGRST204') {
        const retry = await supabaseAdmin
          .from('licenses')
          .select(`
            id,
            customer_id,
            plan,
            status,
            key,
            seats,
            devices_limit,
            grace_days,
            valid_from,
            valid_to,
            created_at,
            customers!fk_licenses_customer(
              id,
              name,
              email
            )
          `)
          .eq('id', id)
          .single<any>();
        license = retry.data as any;
        error = retry.error as any;
      }
      // Fallback adicional: embed ambíguo => reexecuta sem customers
      const msg = (error as any)?.message as string | undefined;
      if (error && typeof msg === 'string' && msg.includes('Could not embed because more than one relationship was found')) {
        const retryNoCustomer = await supabaseAdmin
          .from('licenses')
          .select(`
            id,
            customer_id,
            plan,
            status,
            key,
            seats,
            devices_limit,
            grace_days,
            valid_from,
            valid_to,
            features,
            created_at
          `)
          .eq('id', id)
          .single<any>();
        license = retryNoCustomer.data as any;
        error = retryNoCustomer.error as any;
      }
    }

    if (error || !license) {
      logger.warn('Licença não encontrada', { id, error });
      return NextResponse.json(
        { error: 'Licença não encontrada' },
        { status: 404 }
      );
    }

    // Mapear planos do banco para o frontend
    const frontendPlanMapping: { [key: string]: string } = {
      'trial': 'basic',
      'basic': 'basic',
      'pro': 'premium',
      'enterprise': 'enterprise'
    };

    // Consultar ativações desta licença
    let devicesUsed = 0;
    let lastCheckAt: string | null = null;
    try {
      const { data: acts, error: actsError } = await supabaseAdmin
        .from('activations')
        .select('id, last_heartbeat')
        .eq('license_id', license.id);
      if (!actsError && Array.isArray(acts)) {
        devicesUsed = acts.length;
        for (const a of acts as Array<{ last_heartbeat?: string | null }>) {
          const hb = a.last_heartbeat;
          if (hb) {
            const cur = new Date(hb);
            const prev = lastCheckAt ? new Date(lastCheckAt) : null;
            if (!prev || cur > prev) lastCheckAt = cur.toISOString();
          }
        }
      }
    } catch (_e) {
      // Ambientes sem tabela de ativações: manter defaults
      devicesUsed = 0;
      lastCheckAt = null;
    }

    // Transformar dados para o formato esperado pelo frontend
    const customer = pickCustomer(license.customers);
    const transformedLicense = {
      id: license.id,
      customerId: license.customer_id,
      customerName: customer?.name || 'Cliente não encontrado',
      customerEmail: customer?.email || '',
      plan: frontendPlanMapping[license.plan] || 'basic',
      status: license.status,
      key: license.key,
      seats: license.seats || 1,
      maxDevices: license.devices_limit || 1,
      devicesUsed,
      graceDays: license.grace_days || 5,
      validFrom: license.valid_from,
      validUntil: license.valid_to,
      createdAt: license.created_at,
      lastCheckAt,
      features: normalizeFeatures((license as any).features),
    };

    return NextResponse.json(transformedLicense);

  } catch (error: unknown) {
    logger.error('Erro ao buscar licença específica', { error, id: params.id });
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id } = params;
    const body = (await request.json()) as LicenseUpdateRequest;

    // Verificar se a licença existe
    const { data: existingLicense, error: checkError } = await supabaseAdmin
      .from('licenses')
      .select('id')
      .eq('id', id)
      .single<{ id: string }>();

    if (checkError || !existingLicense) {
      logger.warn('Licença não encontrada para atualização', { id, error: checkError });
      return NextResponse.json(
        { error: 'Licença não encontrada' },
        { status: 404 }
      );
    }

    // Mapear dados do frontend para o banco
    const planMapping: { [key: string]: string } = {
      'basic': 'basic',
      'standard': 'pro',
      'premium': 'pro',
      'enterprise': 'enterprise'
    };

  const updateData: LicenseUpdatePayload = {};
    
    if (body.plan) updateData.plan = planMapping[body.plan] || 'basic';
    if (body.status) updateData.status = body.status;
    if (body.maxDevices) updateData.devices_limit = body.maxDevices;
    if (body.validFrom) updateData.valid_from = body.validFrom;
    if (body.validUntil) updateData.valid_to = body.validUntil;
    if (body.graceDays !== undefined) updateData.grace_days = body.graceDays;
    if (body.features !== undefined) updateData.features = normalizeFeatures(body.features);

    // Atualizar no Supabase
    let { data: updatedLicense, error: updateError } = await supabaseAdmin
      .from('licenses')
      .update(updateData)
      .eq('id', id)
      .select(`
        id,
        customer_id,
        plan,
        status,
        key,
        seats,
        devices_limit,
        grace_days,
        valid_from,
        valid_to,
        features,
        created_at,
        customers!fk_licenses_customer(
          id,
          name,
          email
        )
      `)
  .single<LicenseWithCustomer>();

    if (updateError) {
      if ((updateError as any)?.code === '42703' || (updateError as any)?.code === 'PGRST204') {
        // Se features não existe, remove do update e tenta novamente
        const rest = { ...(updateData as any) };
        delete (rest as any).features;
        const retry = await supabaseAdmin
          .from('licenses')
          .update(rest)
          .eq('id', id)
          .select(`
            id,
            customer_id,
            plan,
            status,
            key,
            seats,
            devices_limit,
            grace_days,
            valid_from,
            valid_to,
            created_at,
            customers!fk_licenses_customer(
              id,
              name,
              email
            )
          `)
          .single<any>();
        updatedLicense = retry.data as any;
        updateError = retry.error as any;
      }
      // Fallback adicional: embed ambíguo => refazer select sem customers
      const msg2 = (updateError as any)?.message as string | undefined;
      if (updateError && typeof msg2 === 'string' && (msg2.includes('Could not embed because more than one relationship was found') || msg2.includes('Cannot coerce the result to a single JSON object'))) {
        const retryNoCustomer = await supabaseAdmin
          .from('licenses')
          .update(updateData)
          .eq('id', id)
          .select(`
            id,
            customer_id,
            plan,
            status,
            key,
            seats,
            devices_limit,
            grace_days,
            valid_from,
            valid_to,
            created_at
          `)
          .single<any>();
        updatedLicense = retryNoCustomer.data as any;
        updateError = retryNoCustomer.error as any;
      }
  // Fallback final: se ainda acusar 42703 (coluna ausente), retentar com select mínimo sem embeds
      if (updateError && (updateError as any)?.code === '42703') {
        const rest = { ...(updateData as any) };
        delete (rest as any).features;
        const retryMinimal = await supabaseAdmin
          .from('licenses')
          .update(rest)
          .eq('id', id)
          .select('id, customer_id, plan, status, key, seats, devices_limit, grace_days, valid_from, valid_to, created_at')
          .single<any>();
        updatedLicense = retryMinimal.data as any;
        updateError = retryMinimal.error as any;
      }
    }

    if (updateError) {
      logger.error('Erro ao atualizar licença no Supabase', { 
        error: updateError,
        id,
        updateData 
      });
      return NextResponse.json(
        { error: 'Erro ao atualizar licença' },
        { status: 500 }
      );
    }

    // Mapear planos do banco para o frontend
    const frontendPlanMapping: { [key: string]: string } = {
      'trial': 'basic',
      'basic': 'basic',
      'pro': 'premium',
      'enterprise': 'enterprise'
    };

    // Transformar dados para o formato esperado pelo frontend
    const ul = updatedLicense as LicenseWithCustomer;
    const customer = pickCustomer(ul.customers);
    // Buscar ativações para preencher devicesUsed/lastCheckAt
    let putDevicesUsed = 0;
    let putLastCheckAt: string | null = null;
    try {
      const { data: acts } = await supabaseAdmin
        .from('activations')
        .select('last_heartbeat')
        .eq('license_id', id);
      if (Array.isArray(acts)) {
        putDevicesUsed = acts.length;
        for (const a of acts as Array<{ last_heartbeat?: string | null }>) {
          const hb = a.last_heartbeat;
          if (hb) {
            const cur = new Date(hb);
            const prev = putLastCheckAt ? new Date(putLastCheckAt) : null;
            if (!prev || cur > prev) putLastCheckAt = cur.toISOString();
          }
        }
      }
    } catch { /* ignore */ }
    const transformedLicense = {
      id: ul.id,
      customerId: ul.customer_id,
      customerName: customer?.name || 'Cliente não encontrado',
      customerEmail: customer?.email || '',
      plan: frontendPlanMapping[ul.plan] || 'basic',
      status: ul.status,
      key: ul.key,
      seats: ul.seats || 1,
      maxDevices: ul.devices_limit || 1,
      devicesUsed: putDevicesUsed,
      graceDays: ul.grace_days || 5,
      validFrom: ul.valid_from,
      validUntil: ul.valid_to,
      createdAt: ul.created_at,
      lastCheckAt: putLastCheckAt,
      features: normalizeFeatures((ul as any).features),
    };

    logger.info('Licença atualizada com sucesso', {
      licenseId: id,
      changes: Object.keys(updateData)
    });

    return NextResponse.json(transformedLicense);

  } catch (error: unknown) {
    logger.error('Erro ao atualizar licença', { error, id: params.id });
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id } = params;
    const body = (await request.json()) as LicenseStatusUpdateRequest;

    // Verificar se a licença existe
    const { data: existingLicense, error: checkError } = await supabaseAdmin
      .from('licenses')
      .select('id, status')
      .eq('id', id)
      .single<LicenseStatus>();

    if (checkError || !existingLicense) {
      logger.warn('Licença não encontrada para atualização de status', { id, error: checkError });
      return NextResponse.json(
        { error: 'Licença não encontrada' },
        { status: 404 }
      );
    }

    const updateData: Partial<{ status: string; features: Record<string, boolean> }> = {};

    if (body.status) {
      updateData.status = body.status;
    }

    if (body.features !== undefined) {
      updateData.features = normalizeFeatures(body.features);
    }

    if (Object.keys(updateData).length === 0) {
      logger.warn('Nenhum campo válido enviado para atualização parcial da licença', { id });
      return NextResponse.json(
        { error: 'Nenhum campo para atualizar' },
        { status: 400 }
      );
    }

    // Atualizar campos solicitados no Supabase
    let { data: updatedLicense, error: updateError } = await supabaseAdmin
      .from('licenses')
      .update(updateData)
      .eq('id', id)
      .select(`
        id,
        customer_id,
        plan,
        status,
        key,
        seats,
        devices_limit,
        grace_days,
        valid_from,
        valid_to,
        features,
        created_at,
        customers!fk_licenses_customer(
          id,
          name,
          email
        )
      `)
  .single<LicenseWithCustomer>();

    if (updateError) {
      if ((updateError as any)?.code === '42703' || (updateError as any)?.code === 'PGRST204') {
        const rest = { ...(updateData as any) };
        delete (rest as any).features;
        const retry = await supabaseAdmin
          .from('licenses')
          .update(rest)
          .eq('id', id)
          .select(`
            id,
            customer_id,
            plan,
            status,
            key,
            seats,
            devices_limit,
            grace_days,
            valid_from,
            valid_to,
            created_at,
            customers!fk_licenses_customer(
              id,
              name,
              email
            )
          `)
          .single<any>();
        updatedLicense = retry.data as any;
        updateError = retry.error as any;
      }
      // Fallback adicional: embed ambíguo => refazer select sem customers
      const msg3 = (updateError as any)?.message as string | undefined;
      if (updateError && typeof msg3 === 'string' && (msg3.includes('Could not embed because more than one relationship was found') || msg3.includes('Cannot coerce the result to a single JSON object'))) {
        const retryNoCustomer = await supabaseAdmin
          .from('licenses')
          .update(updateData)
          .eq('id', id)
          .select(`
            id,
            customer_id,
            plan,
            status,
            key,
            seats,
            devices_limit,
            grace_days,
            valid_from,
            valid_to,
            created_at
          `)
          .single<any>();
        updatedLicense = retryNoCustomer.data as any;
        updateError = retryNoCustomer.error as any;
      }

      // Fallback final: se ainda vier 42703, retenta com select mínimo sem embeds
      if (updateError && (updateError as any)?.code === '42703') {
        const rest = { ...(updateData as any) };
        delete (rest as any).features;
        const retryMinimal = await supabaseAdmin
          .from('licenses')
          .update(rest)
          .eq('id', id)
          .select('id, customer_id, plan, status, key, seats, devices_limit, grace_days, valid_from, valid_to, created_at')
          .single<any>();
        updatedLicense = retryMinimal.data as any;
        updateError = retryMinimal.error as any;
      }
    }

    if (updateError) {
      logger.error('Erro ao atualizar status da licença no Supabase', { 
        error: updateError,
        id,
        newStatus: body.status 
      });
      return NextResponse.json(
        { error: 'Erro ao atualizar status da licença' },
        { status: 500 }
      );
    }

    if (!updatedLicense) {
      logger.error('Falha ao obter licença após atualização parcial')
      return NextResponse.json(
        { error: 'Erro ao atualizar status da licença' },
        { status: 500 }
      );
    }

    logger.info('Licença atualizada parcialmente com sucesso', {
      licenseId: id,
      changes: Object.keys(updateData)
    });

    // Mapear planos do banco para o frontend
    const frontendPlanMapping: { [key: string]: string } = {
      'trial': 'basic',
      'basic': 'basic',
      'pro': 'premium',
      'enterprise': 'enterprise'
    };

    // Transformar dados para o formato esperado pelo frontend
    const customer = pickCustomer(updatedLicense.customers);
    // Buscar ativações para preencher devicesUsed/lastCheckAt
    let patchDevicesUsed = 0;
    let patchLastCheckAt: string | null = null;
    try {
      const { data: acts } = await supabaseAdmin
        .from('activations')
        .select('last_heartbeat')
        .eq('license_id', id);
      if (Array.isArray(acts)) {
        patchDevicesUsed = acts.length;
        for (const a of acts as Array<{ last_heartbeat?: string | null }>) {
          const hb = a.last_heartbeat;
          if (hb) {
            const cur = new Date(hb);
            const prev = patchLastCheckAt ? new Date(patchLastCheckAt) : null;
            if (!prev || cur > prev) patchLastCheckAt = cur.toISOString();
          }
        }
      }
    } catch { /* ignore */ }
    const transformedLicense = {
      id: updatedLicense.id,
      customerId: updatedLicense.customer_id,
      customerName: customer?.name || 'Cliente não encontrado',
      customerEmail: customer?.email || '',
      plan: frontendPlanMapping[updatedLicense.plan] || 'basic',
      status: updatedLicense.status,
      key: updatedLicense.key,
      seats: updatedLicense.seats || 1,
      maxDevices: updatedLicense.devices_limit || 1,
      devicesUsed: patchDevicesUsed,
      graceDays: updatedLicense.grace_days || 5,
      validFrom: updatedLicense.valid_from,
      validUntil: updatedLicense.valid_to,
      createdAt: updatedLicense.created_at,
      lastCheckAt: patchLastCheckAt,
      features: normalizeFeatures((updatedLicense as any).features),
    };

    return NextResponse.json(transformedLicense);

  } catch (error: unknown) {
    logger.error('Erro ao atualizar status da licença', { error, id: params.id });
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id } = params;

    logger.info('Tentativa de exclusão de licença', { licenseId: id });

    // Verificar se a licença existe antes de tentar deletar
    const { data: existingLicense, error: checkError } = await supabaseAdmin
      .from('licenses')
      .select('id, key, customer_id')
      .eq('id', id)
      .single<LicenseLookup>();

    if (checkError || !existingLicense) {
      logger.warn('Licença não encontrada para exclusão', { id, error: checkError });
      return NextResponse.json(
        { error: 'Licença não encontrada' },
        { status: 404 }
      );
    }

    // Deletar a licença do Supabase
    const { error: deleteError } = await supabaseAdmin
      .from('licenses')
      .delete()
      .eq('id', id);

    if (deleteError) {
      logger.error('Erro ao deletar licença no Supabase', { 
        error: deleteError,
        licenseId: id 
      });
      return NextResponse.json(
        { error: 'Erro ao deletar licença' },
        { status: 500 }
      );
    }

    logger.info('Licença deletada com sucesso', {
      licenseId: id,
      licenseKey: existingLicense.key,
      customerId: existingLicense.customer_id,
      customerName: null
    });

    return NextResponse.json(
      { 
        success: true, 
        message: 'Licença deletada com sucesso',
        deletedId: id
      },
      { status: 200 }
    );

  } catch (error: unknown) {
    logger.error('Erro ao processar exclusão de licença', { 
      error, 
      licenseId: params.id 
    });
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}