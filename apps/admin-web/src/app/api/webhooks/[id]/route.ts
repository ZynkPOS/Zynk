import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { z } from 'zod';

type WebhookDeliveryRow = {
  id: string;
  status: string;
  response_status: number | null;
  response_body: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
};

type WebhookRow = {
  id: string;
  url: string;
  name: string | null;
  description: string | null;
  secret: string | null;
  events: string[] | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

type WebhookWithDeliveries = WebhookRow & {
  webhook_deliveries: WebhookDeliveryRow[] | null;
};

type WebhookUpdatePayload = {
  url?: string;
  events?: string[];
  name?: string;
  description?: string;
  secret?: string;
  is_active?: boolean;
  updated_at: string;
};

const UpdateWebhookSchema = z.object({
  url: z.string().optional(),
  events: z.array(z.string()).optional(),
  name: z.string().optional(),
  description: z.string().optional(),
  secret: z.string().optional(),
  is_active: z.boolean().optional()
});

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    // Buscar webhook com estatísticas
    const { data: webhook, error: webhookError } = await supabaseAdmin
      .from('webhooks')
      .select(`
        *,
        webhook_deliveries (
          id,
          status,
          response_status,
          response_body,
          error_message,
          created_at,
          updated_at
        )
      `)
  .eq('id', id)
  .single<WebhookWithDeliveries>();

    if (webhookError) {
      if (webhookError.code === 'PGRST116') {
        return NextResponse.json(
          { error: 'Webhook não encontrado' },
          { status: 404 }
        );
      }
      console.error('Erro ao buscar webhook:', webhookError);
      return NextResponse.json(
        { error: 'Erro ao buscar webhook' },
        { status: 500 }
      );
    }

    // Calcular estatísticas
    const deliveries = webhook?.webhook_deliveries ?? [];
    const totalDeliveries = deliveries.length;
    const successfulDeliveries = deliveries.filter((delivery) => delivery.status === 'success').length;
    const failedDeliveries = deliveries.filter((delivery) => delivery.status === 'failed').length;
    const sortedDeliveries = [...deliveries].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
    const lastDelivery = sortedDeliveries[0];

    return NextResponse.json({
      webhook: {
        ...webhook,
        stats: {
          totalDeliveries,
          successfulDeliveries,
          failedDeliveries,
          successRate: totalDeliveries > 0 ? (successfulDeliveries / totalDeliveries) * 100 : 0,
          lastDelivery: lastDelivery?.created_at || null,
          lastStatus: lastDelivery?.status || null
        }
      }
    });

  } catch (error: unknown) {
    console.error('Erro ao buscar webhook:', error);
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
  const { id } = params;
  const rawBody: unknown = await request.json();
  const parsedBody = UpdateWebhookSchema.parse(rawBody);
  const { url, events, name, description, secret, is_active } = parsedBody;

    // Verificar se webhook existe
    const { data: existingWebhook, error: checkError } = await supabaseAdmin
      .from('webhooks')
      .select('id')
      .eq('id', id)
      .single();

    if (checkError || !existingWebhook) {
      return NextResponse.json(
        { error: 'Webhook não encontrado' },
        { status: 404 }
      );
    }

    // Validar dados se fornecidos
    if (url) {
      try {
        new URL(url);
      } catch {
        return NextResponse.json(
          { error: 'URL inválida' },
          { status: 400 }
        );
      }
    }

    if (events) {
      const validEvents = [
        'license.created', 'license.updated', 'license.expired', 'license.renewed',
        'customer.created', 'customer.updated',
        'payment.succeeded', 'payment.failed',
        'client.connected', 'client.disconnected'
      ];

      const invalidEvents = events.filter((event) => !validEvents.includes(event));
      if (invalidEvents.length > 0) {
        return NextResponse.json(
          { error: `Eventos inválidos: ${invalidEvents.join(', ')}` },
          { status: 400 }
        );
      }
    }

    // Atualizar webhook
    const updateData: WebhookUpdatePayload = {
      updated_at: new Date().toISOString()
    };

    if (url !== undefined) updateData.url = url;
    if (events !== undefined) updateData.events = events;
    if (name !== undefined) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (secret !== undefined) updateData.secret = secret;
    if (is_active !== undefined) updateData.is_active = is_active;

    const { data: webhook, error: webhookError } = await supabaseAdmin
      .from('webhooks')
  .update(updateData)
  .eq('id', id)
  .select()
  .single<WebhookRow>();

    if (webhookError) {
      console.error('Erro ao atualizar webhook:', webhookError);
      return NextResponse.json(
        { error: 'Erro ao atualizar webhook' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      webhook,
      message: 'Webhook atualizado com sucesso'
    });

  } catch (error: unknown) {
    console.error('Erro ao atualizar webhook:', error);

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
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    // Verificar se webhook existe
    const { data: existingWebhook, error: checkError } = await supabaseAdmin
      .from('webhooks')
      .select('id')
      .eq('id', id)
      .single();

    if (checkError || !existingWebhook) {
      return NextResponse.json(
        { error: 'Webhook não encontrado' },
        { status: 404 }
      );
    }

    // Deletar webhook (as entregas serão deletadas automaticamente pela FK)
    const { error: deleteError } = await supabaseAdmin
      .from('webhooks')
      .delete()
      .eq('id', id);

    if (deleteError) {
      console.error('Erro ao deletar webhook:', deleteError);
      return NextResponse.json(
        { error: 'Erro ao deletar webhook' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: 'Webhook deletado com sucesso'
    });

  } catch (error: unknown) {
    console.error('Erro ao deletar webhook:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}