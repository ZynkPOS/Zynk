import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { z } from 'zod';

type WebhookRow = {
  id: string;
  url: string;
  secret: string | null;
};

const TestWebhookSchema = z.object({
  webhookId: z.string().min(1, 'ID do webhook é obrigatório'),
  testEvent: z.string().optional()
});

export async function POST(request: NextRequest) {
  try {
    const { webhookId, testEvent } = TestWebhookSchema.parse(await request.json());

    // Buscar webhook
    const { data: webhook, error: webhookError } = await supabaseAdmin
      .from('webhooks')
      .select('*')
      .eq('id', webhookId)
      .single<WebhookRow>();

    if (webhookError || !webhook) {
      return NextResponse.json(
        { error: 'Webhook não encontrado' },
        { status: 404 }
      );
    }

    // Dados de teste baseados no evento
    const testData = getTestData(testEvent || 'license.created');

    // Preparar payload do webhook
    const payload = {
      event: testEvent || 'license.created',
      timestamp: new Date().toISOString(),
      data: testData,
      test: true
    };

    // Preparar headers
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'User-Agent': 'ZynkPOS-Webhook-Test/1.0',
      'X-Webhook-ID': webhook.id,
      'X-Webhook-Event': payload.event,
      'X-Webhook-Timestamp': payload.timestamp
    };

    // Adicionar assinatura se houver secret
    if (webhook.secret) {
      const crypto = await import('crypto');
      const signature = crypto.default
        .createHmac('sha256', webhook.secret)
        .update(JSON.stringify(payload))
        .digest('hex');
      headers['X-Webhook-Signature'] = `sha256=${signature}`;
    }

    let responseStatus = 0;
    let responseBody = '';
    let errorMessage = '';

    try {
      // Enviar webhook
      const response = await fetch(webhook.url, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000) // 10 segundos timeout
      });

      responseStatus = response.status;
      responseBody = await response.text();

      // Verificar se foi bem-sucedido
      if (response.ok) {
        // Registrar entrega bem-sucedida
        await supabaseAdmin
          .from('webhook_deliveries')
          .insert({
            webhook_id: webhook.id,
            event: payload.event,
            payload,
            status: 'success',
            response_status: responseStatus,
            response_body: responseBody,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          });

        return NextResponse.json({
          success: true,
          status: responseStatus,
          response: responseBody,
          message: 'Webhook testado com sucesso'
        });
      } else {
        throw new Error(`HTTP ${responseStatus}: ${responseBody}`);
      }

    } catch (error: unknown) {
      errorMessage = error instanceof Error ? error.message : 'Falha desconhecida ao enviar webhook';

      // Registrar entrega falhada
      await supabaseAdmin
        .from('webhook_deliveries')
        .insert({
          webhook_id: webhook.id,
          event: payload.event,
          payload,
          status: 'failed',
          response_status: responseStatus,
          error_message: errorMessage,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        });

      return NextResponse.json({
        success: false,
        status: responseStatus,
        error: errorMessage,
        message: 'Falha no teste do webhook'
      }, { status: 200 }); // Retornar 200 pois o teste foi executado
    }

  } catch (error: unknown) {
    console.error('Erro ao testar webhook:', error);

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

function getTestData(event: string) {
  switch (event) {
    case 'license.created':
      return {
        license: {
          id: 'test-license-123',
          customer_id: 'test-customer-456',
          plan: 'pro',
          status: 'active',
          expires_at: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
          created_at: new Date().toISOString()
        },
        customer: {
          id: 'test-customer-456',
          name: 'Cliente Teste',
          email: 'teste@exemplo.com'
        }
      };

    case 'license.expired':
      return {
        license: {
          id: 'test-license-123',
          customer_id: 'test-customer-456',
          plan: 'pro',
          status: 'expired',
          expired_at: new Date().toISOString(),
          created_at: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString()
        },
        customer: {
          id: 'test-customer-456',
          name: 'Cliente Teste',
          email: 'teste@exemplo.com'
        }
      };

    case 'customer.created':
      return {
        customer: {
          id: 'test-customer-456',
          name: 'Cliente Teste',
          email: 'teste@exemplo.com',
          company: 'Empresa Teste Ltda',
          created_at: new Date().toISOString()
        }
      };

    case 'payment.succeeded':
      return {
        payment: {
          id: 'test-payment-789',
          customer_id: 'test-customer-456',
          license_id: 'test-license-123',
          amount: 299.90,
          currency: 'BRL',
          status: 'completed',
          payment_method: 'credit_card',
          created_at: new Date().toISOString()
        },
        customer: {
          id: 'test-customer-456',
          name: 'Cliente Teste',
          email: 'teste@exemplo.com'
        }
      };

    case 'client.connected':
      return {
        client: {
          id: 'test-client-abc',
          customer_id: 'test-customer-456',
          device_info: {
            platform: 'Linux',
            arch: 'x64',
            version: '1.0.0'
          },
          connected_at: new Date().toISOString()
        },
        customer: {
          id: 'test-customer-456',
          name: 'Cliente Teste',
          email: 'teste@exemplo.com'
        }
      };

    default:
      return {
        message: 'Dados de teste para o evento: ' + event,
        timestamp: new Date().toISOString()
      };
  }
}