import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase';

const CreateCustomerSchema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  email: z.string().email('Email inválido'),
  document: z.string().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const customerData = CreateCustomerSchema.parse(body);

    // Verificar se email já existe
    const { data: existingCustomer } = await supabaseAdmin
      .from('customers')
      .select('id')
      .eq('email', customerData.email)
      .single();

    if (existingCustomer) {
      return NextResponse.json(
        { error: 'Email já está em uso por outro cliente' },
        { status: 409 }
      );
    }

    // Criar novo cliente
    let { data: newCustomer, error } = await supabaseAdmin
      .from('customers')
      .insert({
        name: customerData.name,
        email: customerData.email,
        document: customerData.document,
      })
      .select(`
        *,
        licenses!fk_licenses_customer(count)
      `)
      .single();

    if (error) {
      // Fallback: ambiguidade de relacionamento ou cache do PostgREST
      const msg = (error as any)?.message as string | undefined;
      if ((error as any)?.code === 'PGRST204' || (typeof msg === 'string' && msg.includes('more than one relationship'))) {
        const retry = await supabaseAdmin
          .from('customers')
          .insert({
            name: customerData.name,
            email: customerData.email,
            document: customerData.document,
          })
          .select(`*`)
          .single();
        newCustomer = retry.data as any;
        error = retry.error as any;
      }
    }

    if (error) {
      console.error('Erro ao criar cliente:', error);
      return NextResponse.json(
        { error: 'Erro ao criar cliente' },
        { status: 500 }
      );
    }

    // Formatar resposta
    const customer = {
      id: newCustomer.id,
      name: newCustomer.name,
      email: newCustomer.email,
      document: newCustomer.document,
      phone: customerData.phone || '',
      address: customerData.address || '',
      created_at: newCustomer.created_at,
      licenses_count: (newCustomer as any).licenses?.[0]?.count || 0,
    };

    return NextResponse.json({
      success: true,
      customer,
    });

  } catch (error) {
    console.error('Erro ao criar cliente:', error);
    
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

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');
    const search = searchParams.get('search') || '';

    // Construir query do Supabase
    let query = supabaseAdmin
      .from('customers')
      .select(`
        *,
        licenses!fk_licenses_customer(count)
      `);

    // Aplicar filtro de busca
    if (search) {
      query = query.or(`name.ilike.%${search}%,email.ilike.%${search}%,document.ilike.%${search}%`);
    }

    // Aplicar ordenação
    query = query.order('created_at', { ascending: false });

    // Aplicar paginação
    const from = (page - 1) * limit;
    const to = from + limit - 1;
    query = query.range(from, to);

    let { data: customers, error, count } = await query;

    if (error) {
      const msg = (error as any)?.message as string | undefined;
      if ((error as any)?.code === 'PGRST204' || (typeof msg === 'string' && msg.includes('more than one relationship'))) {
        // Reexecuta sem embed de licenses
        let q2 = supabaseAdmin
          .from('customers')
          .select(`*`);
        if (search) q2 = q2.or(`name.ilike.%${search}%,email.ilike.%${search}%,document.ilike.%${search}%`);
        q2 = q2.order('created_at', { ascending: false });
        q2 = q2.range(from, to);
        const retry = await q2;
        customers = retry.data as any;
        error = retry.error as any;
        count = retry.count as any;
      }
    }

    if (error) {
      console.error('Erro ao buscar clientes:', error);
      return NextResponse.json(
        { error: 'Erro ao buscar clientes' },
        { status: 500 }
      );
    }

    // Formatar resposta
    const formattedCustomers = customers?.map(customer => ({
      id: customer.id,
      name: customer.name,
      email: customer.email,
      document: customer.document,
      phone: '', // Campo não existe na tabela, manter vazio
      address: '', // Campo não existe na tabela, manter vazio
      created_at: customer.created_at,
      licenses_count: customer.licenses?.[0]?.count || 0,
    })) || [];

    return NextResponse.json({
      customers: formattedCustomers,
      pagination: {
        page,
        limit,
        total: count || 0,
        pages: Math.ceil((count || 0) / limit),
      },
    });

  } catch (error) {
    console.error('Erro na listagem de clientes:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}