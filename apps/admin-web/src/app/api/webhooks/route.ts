import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { z } from 'zod';

type WebhookDeliveryRow = {
  id: string;
  status: string;
  response_status: number | null;
  created_at: string;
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

type WebhookWithStatsRow = WebhookRow & {
  webhook_deliveries: WebhookDeliveryRow[] | null;
};

const CreateWebhookSchema = z.object({
  url: z.string(),
  events: z.array(z.string()).min(1),
  name: z.string(),
  description: z.string().optional(),
  secret: z.string().optional(),
  is_active: z.boolean().optional()
});

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const offset = (page - 1) * limit;

    // Buscar webhooks com estatísticas
    const { data: webhooks, error: webhooksError, count } = await supabaseAdmin
      .from('webhooks')
      .select(`
        *,
        webhook_deliveries (
          id,
          status,
          response_status,
          created_at
        )
      `, { count: 'exact' })
      .range(offset, offset + limit - 1)
      .order('created_at', { ascending: false })
      .returns<WebhookWithStatsRow[]>();

    if (webhooksError) {
      console.error('Erro ao buscar webhooks:', webhooksError);
      return NextResponse.json(
        { error: 'Erro ao buscar webhooks' },
        { status: 500 }
      );
    }

    // Calcular estatísticas para cada webhook
    const webhooksWithStats = webhooks?.map((webhook) => {
      const { webhook_deliveries: rawDeliveries, ...restOfWebhook } = webhook;
      const deliveries = rawDeliveries ?? [];

      const totalDeliveries = deliveries.length;
      const successfulDeliveries = deliveries.filter((delivery) => delivery.status === 'success').length;
      const failedDeliveries = deliveries.filter((delivery) => delivery.status === 'failed').length;

      const sortedDeliveries = [...deliveries].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
      const lastDelivery = sortedDeliveries[0] || null;

      return {
        ...restOfWebhook,
        stats: {
          totalDeliveries,
          successfulDeliveries,
          failedDeliveries,
          successRate: totalDeliveries > 0 ? (successfulDeliveries / totalDeliveries) * 100 : 0,
          lastDelivery: lastDelivery?.created_at || null,
          lastStatus: lastDelivery?.status || null
        }
      };
    });

    return NextResponse.json({
      webhooks: webhooksWithStats,
      pagination: {
        page,
        limit,
        total: count || 0,
        totalPages: Math.ceil((count || 0) / limit)
      }
    });

  } catch (error: unknown) {
    console.error('Erro ao buscar webhooks:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const payload = CreateWebhookSchema.parse(await request.json());
    const { url, events, name, description, secret, is_active } = payload;

    // Validar URL
    try {
      new URL(url);
    } catch {
      return NextResponse.json(
        { error: 'URL inválida' },
        { status: 400 }
      );
    }

    // Validar eventos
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

    // Criar webhook
    const { data: webhook, error: webhookError } = await supabaseAdmin
      .from('webhooks')
      .insert({
        url,
        events,
        name,
        description,
        secret: secret || null,
        is_active: is_active !== undefined ? is_active : true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
  .select()
  .single<WebhookRow>();

    if (webhookError) {
      console.error('Erro ao criar webhook:', webhookError);
      return NextResponse.json(
        { error: 'Erro ao criar webhook' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      webhook,
      message: 'Webhook criado com sucesso'
    }, { status: 201 });

  } catch (error: unknown) {
    console.error('Erro ao criar webhook:', error);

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