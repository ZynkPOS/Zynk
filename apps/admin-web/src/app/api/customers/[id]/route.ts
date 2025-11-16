import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { z } from 'zod';

const UpdateCustomerSchema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres').optional(),
  email: z.string().email('Email inválido').optional(),
  document: z.string().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    let { data: customer, error } = await supabaseAdmin
      .from('customers')
      .select(`
        *,
        licenses!fk_licenses_customer (
          id,
          plan,
          status,
          valid_from,
          valid_to,
          seats,
          devices_limit,
          created_at
        )
      `)
      .eq('id', params.id)
      .single();

    if (error) {
      const msg = (error as any)?.message as string | undefined;
      if ((error as any)?.code === 'PGRST204' || (typeof msg === 'string' && msg.includes('more than one relationship'))) {
        const retry = await supabaseAdmin
          .from('customers')
          .select(`*`)
          .eq('id', params.id)
          .single();
        customer = retry.data as any;
        error = retry.error as any;
      }
    }

    if (error || !customer) {
      return NextResponse.json(
        { error: 'Cliente não encontrado' },
        { status: 404 }
      );
    }

    return NextResponse.json({ customer });

  } catch (error) {
    console.error('Erro ao buscar cliente:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const customerData = UpdateCustomerSchema.parse(body);

    // Verificar se cliente existe
    const { data: existingCustomer } = await supabaseAdmin
      .from('customers')
      .select('id')
      .eq('id', params.id)
      .single();

    if (!existingCustomer) {
      return NextResponse.json(
        { error: 'Cliente não encontrado' },
        { status: 404 }
      );
    }

    // Se está atualizando email, verificar se não está em uso
    if (customerData.email) {
      const { data: emailInUse } = await supabaseAdmin
        .from('customers')
        .select('id')
        .eq('email', customerData.email)
        .neq('id', params.id)
        .single();

      if (emailInUse) {
        return NextResponse.json(
          { error: 'Email já está em uso por outro cliente' },
          { status: 409 }
        );
      }
    }

    // Atualizar cliente
    const { data: customer, error } = await supabaseAdmin
      .from('customers')
      .update(customerData)
      .eq('id', params.id)
      .select()
      .single();

    if (error) {
      console.error('Erro ao atualizar cliente:', error);
      return NextResponse.json(
        { error: 'Erro ao atualizar cliente' },
        { status: 500 }
      );
    }

    // Log do evento
    await supabaseAdmin.from('events').insert({
      type: 'customer_updated',
      payload: {
        customer_id: customer.id,
        changes: customerData,
      },
    });

    return NextResponse.json({
      success: true,
      customer,
    });

  } catch (error) {
    console.error('Erro ao atualizar cliente:', error);
    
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

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Verificar se cliente tem licenças ativas
    const { data: activeLicenses } = await supabaseAdmin
      .from('licenses')
      .select('id')
      .eq('customer_id', params.id)
      .eq('status', 'active');

    if (activeLicenses && activeLicenses.length > 0) {
      return NextResponse.json(
        { error: 'Não é possível excluir cliente com licenças ativas' },
        { status: 409 }
      );
    }

    // Verificar se cliente existe
    const { data: customer } = await supabaseAdmin
      .from('customers')
      .select('id, name')
      .eq('id', params.id)
      .single();

    if (!customer) {
      return NextResponse.json(
        { error: 'Cliente não encontrado' },
        { status: 404 }
      );
    }

    // Deletar cliente
    const { error } = await supabaseAdmin
      .from('customers')
      .delete()
      .eq('id', params.id);

    if (error) {
      console.error('Erro ao excluir cliente:', error);
      return NextResponse.json(
        { error: 'Erro ao excluir cliente' },
        { status: 500 }
      );
    }

    // Log do evento
    await supabaseAdmin.from('events').insert({
      type: 'customer_deleted',
      payload: {
        customer_id: params.id,
        name: customer.name,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Cliente excluído com sucesso',
    });

  } catch (error) {
    console.error('Erro ao excluir cliente:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}