import { supabaseAdmin } from '@/lib/supabase';

type JsonPrimitive = string | number | boolean | null;
type JsonValue = JsonPrimitive | JsonValue[] | JsonObject;
type JsonObject = { [key: string]: JsonValue };

export interface WebhookEvent {
  event: string;
  data: JsonValue;
  customerId?: string;
}

interface WebhookRecord {
  id: string;
  url: string;
  secret: string | null;
  events: string[] | null;
  is_active: boolean;
}

export class WebhookService {
  static async triggerEvent(eventData: WebhookEvent) {
    try {
      // Buscar webhooks ativos que escutam este evento
      const { data: webhooks, error } = await supabaseAdmin
        .from('webhooks')
        .select('*')
        .eq('is_active', true)
        .contains('events', [eventData.event])
        .returns<WebhookRecord[]>();

      if (error) {
        console.error('Erro ao buscar webhooks:', error);
        return;
      }

      if (!webhooks || webhooks.length === 0) {
        return; // Nenhum webhook configurado para este evento
      }

      // Disparar webhooks em paralelo
      const webhookPromises = webhooks.map(webhook =>
        this.sendWebhook(webhook, eventData)
      );

      await Promise.allSettled(webhookPromises);

    } catch (error: unknown) {
      console.error('Erro ao disparar evento webhook:', error);
    }
  }

  private static async sendWebhook(webhook: WebhookRecord, eventData: WebhookEvent) {
    try {
      // Preparar payload
      const payload: { event: string; timestamp: string; data: JsonValue } = {
        event: eventData.event,
        timestamp: new Date().toISOString(),
        data: eventData.data
      };

      // Preparar headers
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'User-Agent': 'ZynkPOS-Webhook/1.0',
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

      // Enviar webhook com timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 segundos

      const response = await fetch(webhook.url, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      const responseBody = await response.text();
      const responseStatus = response.status;

      // Registrar entrega
      await supabaseAdmin
        .from('webhook_deliveries')
        .insert({
          webhook_id: webhook.id,
          event: payload.event,
          payload,
          status: response.ok ? 'success' : 'failed',
          response_status: responseStatus,
          response_body: responseBody,
          error_message: response.ok ? null : `HTTP ${responseStatus}: ${responseBody}`,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        });

      if (response.ok) {
        console.log(`Webhook ${webhook.id} enviado com sucesso para ${webhook.url}`);
      } else {
        console.error(`Webhook ${webhook.id} falhou: HTTP ${responseStatus}`);
      }

    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Erro desconhecido';
      console.error(`Erro ao enviar webhook ${webhook.id}:`, error);

      // Registrar falha
      await supabaseAdmin
        .from('webhook_deliveries')
        .insert({
          webhook_id: webhook.id,
          event: eventData.event,
          payload: {
            event: eventData.event,
            timestamp: new Date().toISOString(),
            data: eventData.data
          },
          status: 'failed',
          response_status: null,
          error_message: errorMessage,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        });
    }
  }

  // Método para limpar entregas antigas (manutenção)
  static async cleanupOldDeliveries(daysOld: number = 30) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysOld);

      const { error } = await supabaseAdmin
        .from('webhook_deliveries')
        .delete()
        .lt('created_at', cutoffDate.toISOString());

      if (error) {
        console.error('Erro ao limpar entregas antigas:', error);
      } else {
        console.log(`Entregas de webhook mais antigas que ${daysOld} dias foram removidas`);
      }
    } catch (error: unknown) {
      console.error('Erro na limpeza de entregas:', error);
    }
  }
}

// Funções de conveniência para eventos comuns
export const triggerLicenseCreated = (license: JsonValue, customer: JsonObject & { id: string }) => {
  return WebhookService.triggerEvent({
    event: 'license.created',
    data: { license, customer },
    customerId: customer.id
  });
};

export const triggerLicenseExpired = (license: JsonValue, customer: JsonObject & { id: string }) => {
  return WebhookService.triggerEvent({
    event: 'license.expired',
    data: { license, customer },
    customerId: customer.id
  });
};

export const triggerCustomerCreated = (customer: JsonObject & { id: string }) => {
  return WebhookService.triggerEvent({
    event: 'customer.created',
    data: { customer },
    customerId: customer.id
  });
};

export const triggerPaymentSucceeded = (payment: JsonValue, customer: JsonObject & { id: string }) => {
  return WebhookService.triggerEvent({
    event: 'payment.succeeded',
    data: { payment, customer },
    customerId: customer.id
  });
};

export const triggerClientConnected = (client: JsonValue, customer: JsonObject & { id: string }) => {
  return WebhookService.triggerEvent({
    event: 'client.connected',
    data: { client, customer },
    customerId: customer.id
  });
};

export const triggerClientDisconnected = (client: JsonValue, customer: JsonObject & { id: string }) => {
  return WebhookService.triggerEvent({
    event: 'client.disconnected',
    data: { client, customer },
    customerId: customer.id
  });
};