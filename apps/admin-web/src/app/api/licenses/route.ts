import { NextResponse } from 'next/server';
import { CreateLicenseSchema } from '@/lib/schemas';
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

interface LicenseRow {
  id: string;
  customer_id: string;
  store_id: string | null;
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

// Função para gerar chave de licença única
function generateLicenseKey(plan: string): string {
  const planPrefix = {
    basic: 'BSC',
    standard: 'STD', 
    premium: 'PRM',
    enterprise: 'ENT'
  }[plan] || 'UNK';
  
  const year = new Date().getFullYear();
  const randomPart = Math.random().toString(36).substring(2, 8).toUpperCase();
  const timestamp = Date.now().toString(36).toUpperCase();
  
  return `${planPrefix}-${year}-${randomPart}-${timestamp}`;
}

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    
    // Validar dados de entrada
    const result = CreateLicenseSchema.safeParse(body);
    if (!result.success) {
      logger.warn('Dados inválidos para criação de licença', { 
        errors: result.error.errors,
        body 
      });
      return NextResponse.json(
        { error: 'Dados inválidos', details: result.error.errors },
        { status: 400 }
      );
    }

    const licenseData = result.data;

    // Verificar se o cliente existe no Supabase
    const { data: customer, error: customerError } = await supabaseAdmin
      .from('customers')
      .select('id, name, email')
      .eq('id', licenseData.customerId)
      .single();

    if (customerError || !customer) {
      logger.warn('Cliente não encontrado no Supabase', { 
        customerId: licenseData.customerId,
        error: customerError 
      });
      return NextResponse.json(
        { error: 'Cliente não encontrado' },
        { status: 404 }
      );
    }

    // Gerar chave da licença
    const licenseKey = generateLicenseKey(licenseData.plan);

    // Mapear planos para o schema existente
    const planMapping: { [key: string]: string } = {
      'basic': 'basic',
      'standard': 'pro', // Mapear standard para pro
      'premium': 'pro',  // Mapear premium para pro 
      'enterprise': 'enterprise'
    };

    // Preparar dados para inserção no Supabase (usando apenas colunas existentes)
    const licenseForDB = {
      customer_id: licenseData.customerId,
      plan: planMapping[licenseData.plan] || 'basic',
      status: 'active' as const, // Licença criada como active (pronta para uso)
      key: licenseKey,
      seats: 1, // Valor fixo até o schema ser atualizado
      devices_limit: licenseData.maxDevices || 1,
      features: normalizeFeatures(licenseData.features ?? {}),
      valid_from: typeof licenseData.validFrom === 'string' ? licenseData.validFrom.split('T')[0] : licenseData.validFrom.toISOString().split('T')[0],
      valid_to: typeof licenseData.validUntil === 'string' ? licenseData.validUntil.split('T')[0] : licenseData.validUntil.toISOString().split('T')[0],
      grace_days: 5
    };

    // Inserir no Supabase
    let { data: newLicense, error: insertError } = await supabaseAdmin
      .from('licenses')
      .insert([licenseForDB])
      .select(`*`)
      .single();

    if (insertError) {
      // Fallback: banco ainda não tem coluna features (erro Postgres 42703 ou PostgREST PGRST204)
      if ((insertError as any)?.code === '42703' || (insertError as any)?.code === 'PGRST204') {
        const withoutFeatures = { ...(licenseForDB as any) };
        delete (withoutFeatures as any).features;
        const retry = await supabaseAdmin
          .from('licenses')
          .insert([withoutFeatures])
          .select(`*`)
          .single();
        newLicense = retry.data as any;
        insertError = retry.error as any;
      }
      if (insertError) {
        logger.error('Erro ao inserir licença no Supabase', { 
          error: insertError,
          licenseData: licenseForDB 
        });
        return NextResponse.json(
          { error: 'Erro ao criar licença' },
          { status: 500 }
        );
      }
    }

    // Transformar dados para o formato esperado pelo frontend
    const transformedLicense = {
      id: newLicense.id,
      customerId: newLicense.customer_id,
      customerName: newLicense.customers?.name || customer.name,
      plan: newLicense.plan,
      status: newLicense.status,
      key: newLicense.key,
      storeId: (newLicense as any).store_id || null,
      maxDevices: newLicense.devices_limit || licenseData.maxDevices,
      validFrom: newLicense.valid_from,
      validUntil: newLicense.valid_to,
      graceDays: newLicense.grace_days || 5,
      seats: newLicense.seats || 1,
      createdAt: newLicense.created_at,
      features: normalizeFeatures((newLicense as any).features)
    };

    logger.info('Licença criada com sucesso no Supabase', {
      licenseId: transformedLicense.id,
      customerId: licenseData.customerId,
      plan: licenseData.plan
    });

    return NextResponse.json(transformedLicense, { status: 201 });

  } catch (error: unknown) {
    logger.error('Erro ao criar licença', { error });
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const page = parseInt(url.searchParams.get('page') || '1');
    const limit = parseInt(url.searchParams.get('limit') || '10');
    const search = url.searchParams.get('search') || '';
    const status = url.searchParams.get('status') || '';
    const plan = url.searchParams.get('plan') || '';
    const customerId = url.searchParams.get('customerId') || '';
    const sortByParam = url.searchParams.get('sortBy') || 'created_at';
    const sortOrder = url.searchParams.get('sortOrder') || 'desc';

    // Sanitizar sortBy para evitar erros no Supabase
    const allowedSort: Record<string, true> = {
      created_at: true,
      valid_from: true,
      valid_to: true,
      status: true,
      plan: true,
      key: true,
    };
    const sortBy = allowedSort[sortByParam] ? sortByParam : 'created_at';

    // Construir query do Supabase
    let query = supabaseAdmin
      .from('licenses')
      .select(
        `
        id,
        customer_id,
        plan,
        status,
        key,
        store_id,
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
      `,
        { count: 'exact' }
      );

    // Aplicar filtros
    if (search) {
      // Filtro server-side apenas por key; busca por nome do cliente é feita client-side
      query = query.ilike('key', `%${search}%`);
    }

    if (status) {
      query = query.eq('status', status);
    }

    if (plan) {
      query = query.eq('plan', plan);
    }

    if (customerId) {
      query = query.eq('customer_id', customerId);
    }

    // Aplicar ordenação
    query = query.order(sortBy, { ascending: sortOrder === 'asc' });

    // Aplicar paginação
    const from = (page - 1) * limit;
    const to = from + limit - 1;
    query = query.range(from, to);

  let { data: licenses, error, count } = await query.returns<LicenseRow[]>();

    if (error) {
    // Fallback: se coluna features não existe, reexecuta select sem a coluna
    if ((error as any)?.code === '42703' || (error as any)?.code === 'PGRST204') {
      let q2 = supabaseAdmin
        .from('licenses')
        .select(
          `
          id,
          customer_id,
          plan,
          status,
          key,
          store_id,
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
        `,
          { count: 'exact' }
        );

      if (status) q2 = q2.eq('status', status);
      if (plan) q2 = q2.eq('plan', plan);
      if (customerId) q2 = q2.eq('customer_id', customerId);
      if (search) q2 = q2.ilike('key', `%${search}%`);
      q2 = q2.order(sortBy, { ascending: sortOrder === 'asc' });
      q2 = q2.range(from, to);

      const retry = await q2.returns<any[]>();
      licenses = retry.data as any;
      error = retry.error as any;
      count = retry.count as any;
    }
    // Fallback adicional: erro de embed ambíguo entre licenses e customers => reexecutar sem customers
    const msg = (error as any)?.message as string | undefined;
    if (error && typeof msg === 'string' && msg.includes('Could not embed because more than one relationship was found')) {
      let q3 = supabaseAdmin
        .from('licenses')
        .select(
          `
          id,
          customer_id,
          plan,
          status,
          key,
          store_id,
          seats,
          devices_limit,
          grace_days,
          valid_from,
          valid_to,
          features,
          created_at
        `,
          { count: 'exact' }
        );

      if (status) q3 = q3.eq('status', status);
      if (plan) q3 = q3.eq('plan', plan);
      if (customerId) q3 = q3.eq('customer_id', customerId);
      if (search) q3 = q3.ilike('key', `%${search}%`);
      q3 = q3.order(sortBy, { ascending: sortOrder === 'asc' });
      q3 = q3.range(from, to);

      const retry2 = await q3.returns<any[]>();
      licenses = retry2.data as any;
      error = retry2.error as any;
      count = retry2.count as any;
    }
    if (error) {
      logger.error('Erro ao buscar licenças no Supabase', { error });
      return NextResponse.json(
        { error: 'Erro ao buscar licenças' },
        { status: 500 }
      );
    }
    }

    // Mapear planos do banco para o frontend
    const frontendPlanMapping: { [key: string]: string } = {
      'trial': 'basic',
      'basic': 'basic',
      'pro': 'premium', // Mapear pro do banco para premium no frontend
      'enterprise': 'enterprise'
    };

    // Buscar ativações para as licenças retornadas (contagem e último heartbeat)
    const licenseList: LicenseRow[] = licenses ?? [];
    const licenseIds = licenseList.map((l) => l.id).filter(Boolean);

    let activationsByLicense: Record<string, { count: number; lastHeartbeat: string | null }> = {};
    if (licenseIds.length > 0) {
      try {
        const { data: acts, error: actsError } = await supabaseAdmin
          .from('activations')
          .select('license_id, last_heartbeat')
          .in('license_id', licenseIds);

        if (!actsError && Array.isArray(acts)) {
          activationsByLicense = acts.reduce<Record<string, { count: number; lastHeartbeat: string | null }>>(
            (acc, row: any) => {
              const licId = row.license_id as string;
              const hb = row.last_heartbeat as string | null;
              if (!acc[licId]) acc[licId] = { count: 0, lastHeartbeat: null };
              acc[licId].count += 1;
              if (hb) {
                const prev = acc[licId].lastHeartbeat ? new Date(acc[licId].lastHeartbeat) : null;
                const cur = new Date(hb);
                if (!prev || cur > prev) acc[licId].lastHeartbeat = cur.toISOString();
              }
              return acc;
            },
            {}
          );
        }
      } catch (_e) {
        // Tabela de ativações pode não existir em ambientes antigos; segue com defaults
        activationsByLicense = {};
      }
    }

    // Transformar dados para o formato esperado pelo frontend
    const transformedLicenses = licenseList.map((license) => {
      const customer = pickCustomer(license.customers);
      const activationsInfo = activationsByLicense[license.id] || { count: 0, lastHeartbeat: null };
      return {
        id: license.id,
        customerId: license.customer_id,
        customerName: customer?.name || 'Cliente não encontrado',
        customerEmail: customer?.email || '',
        storeId: license.store_id || null,
        plan: frontendPlanMapping[license.plan] || 'basic',
        status: license.status,
        key: license.key,
        seats: license.seats || 1,
        maxDevices: license.devices_limit || 1,
        devicesUsed: activationsInfo.count || 0,
        graceDays: license.grace_days || 5,
        validFrom: license.valid_from,
        validUntil: license.valid_to,
        createdAt: license.created_at,
        lastCheckAt: activationsInfo.lastHeartbeat,
        features: normalizeFeatures((license as any).features)
      };
    }) || [];

    return NextResponse.json({
      licenses: transformedLicenses,
      pagination: {
        page,
        limit,
        total: count || 0,
        pages: Math.ceil((count || 0) / limit),
      }
    });

  } catch (error: unknown) {
    logger.error('Erro ao buscar licenças', { error });
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}
