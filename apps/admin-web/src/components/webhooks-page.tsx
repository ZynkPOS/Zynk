'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Webhook,
  Plus,
  Edit,
  Trash2,
  Play,
  CheckCircle,
  XCircle,
  Clock
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';

interface WebhookData {
  id: string;
  name: string;
  description?: string;
  url: string;
  events: string[];
  is_active: boolean;
  secret?: string;
  created_at: string;
  updated_at: string;
  stats: {
    totalDeliveries: number;
    successfulDeliveries: number;
    failedDeliveries: number;
    successRate: number;
    lastDelivery: string | null;
    lastStatus: string | null;
  };
}

interface WebhookFormData {
  name: string;
  description: string;
  url: string;
  events: string[];
  secret: string;
  is_active: boolean;
}

interface WebhookListResponse {
  webhooks?: WebhookData[];
}

interface ApiErrorResponse {
  error?: string;
  message?: string;
}

interface WebhookTestResponse {
  success: boolean;
  status?: number;
  error?: string;
}

const AVAILABLE_EVENTS = [
  { value: 'license.created', label: 'Licença Criada' },
  { value: 'license.updated', label: 'Licença Atualizada' },
  { value: 'license.expired', label: 'Licença Expirada' },
  { value: 'license.renewed', label: 'Licença Renovada' },
  { value: 'customer.created', label: 'Cliente Criado' },
  { value: 'customer.updated', label: 'Cliente Atualizado' },
  { value: 'payment.succeeded', label: 'Pagamento Aprovado' },
  { value: 'payment.failed', label: 'Pagamento Reprovado' },
  { value: 'client.connected', label: 'Cliente Conectado' },
  { value: 'client.disconnected', label: 'Cliente Desconectado' }
];

const extractErrorMessage = async (response: Response, fallbackMessage: string): Promise<string> => {
  try {
    const payload = (await response.json()) as ApiErrorResponse;
    return payload.error || payload.message || fallbackMessage;
  } catch {
    return fallbackMessage;
  }
};

export function WebhooksPage() {
  const [webhooks, setWebhooks] = useState<WebhookData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingWebhook, setEditingWebhook] = useState<WebhookData | null>(null);
  const [isTesting, setIsTesting] = useState<string | null>(null);
  const [formData, setFormData] = useState<WebhookFormData>({
    name: '',
    description: '',
    url: '',
    events: [],
    secret: '',
    is_active: true
  });
  const { toast } = useToast();

  const fetchWebhooks = useCallback(async () => {
    try {
      const response = await fetch('/api/webhooks');
      if (!response.ok) throw new Error('Erro ao carregar webhooks');

      const data = (await response.json()) as WebhookListResponse;
      setWebhooks(data.webhooks || []);
    } catch (error: unknown) {
      const err = error instanceof Error ? error : new Error('Erro ao carregar webhooks');
      console.error('Erro ao carregar webhooks:', err);
      toast({
        title: 'Erro ao carregar webhooks',
        description: err.message || 'Não foi possível carregar a lista de webhooks',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchWebhooks();
  }, [fetchWebhooks]);

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      url: '',
      events: [],
      secret: '',
      is_active: true
    });
  };

  const handleCreateWebhook = async () => {
    try {
      const response = await fetch('/api/webhooks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      if (!response.ok) {
        const message = await extractErrorMessage(response, 'Erro ao criar webhook');
        throw new Error(message);
      }

      toast({
        title: 'Webhook criado',
        description: 'O webhook foi criado com sucesso',
      });

      setIsCreateDialogOpen(false);
      resetForm();
      fetchWebhooks();
    } catch (error: unknown) {
      const err = error instanceof Error ? error : new Error('Erro ao criar webhook');
      toast({
        title: 'Erro ao criar webhook',
        description: err.message,
        variant: 'destructive',
      });
    }
  };

  const handleEditWebhook = async () => {
    if (!editingWebhook) return;

    try {
      const response = await fetch(`/api/webhooks/${editingWebhook.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      if (!response.ok) {
        const message = await extractErrorMessage(response, 'Erro ao atualizar webhook');
        throw new Error(message);
      }

      toast({
        title: 'Webhook atualizado',
        description: 'O webhook foi atualizado com sucesso',
      });

      setIsEditDialogOpen(false);
      setEditingWebhook(null);
      resetForm();
      fetchWebhooks();
    } catch (error: unknown) {
      const err = error instanceof Error ? error : new Error('Erro ao atualizar webhook');
      toast({
        title: 'Erro ao atualizar webhook',
        description: err.message,
        variant: 'destructive',
      });
    }
  };

  const handleDeleteWebhook = async (webhookId: string) => {
    try {
      const response = await fetch(`/api/webhooks/${webhookId}`, {
        method: 'DELETE'
      });

      if (!response.ok) {
        const message = await extractErrorMessage(response, 'Erro ao deletar webhook');
        throw new Error(message);
      }

      toast({
        title: 'Webhook deletado',
        description: 'O webhook foi deletado com sucesso',
      });

      fetchWebhooks();
    } catch (error: unknown) {
      const err = error instanceof Error ? error : new Error('Erro ao deletar webhook');
      toast({
        title: 'Erro ao deletar webhook',
        description: err.message,
        variant: 'destructive',
      });
    }
  };

  const handleTestWebhook = async (webhookId: string) => {
    setIsTesting(webhookId);
    try {
      const response = await fetch('/api/webhooks/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          webhookId,
          testEvent: 'license.created'
        })
      });

      const result = (await response.json()) as WebhookTestResponse;

      if (response.ok && result.success) {
        toast({
          title: 'Teste bem-sucedido',
          description: `Webhook respondeu com status ${result.status}`,
        });
      } else {
        toast({
          title: 'Teste falhou',
          description: result.error || 'Erro desconhecido',
          variant: 'destructive',
        });
      }
    } catch (error: unknown) {
      const err = error instanceof Error ? error : new Error('Erro no teste');
      toast({
        title: 'Erro no teste',
        description: err.message,
        variant: 'destructive',
      });
    } finally {
      setIsTesting(null);
    }
  };

  const openEditDialog = (webhook: WebhookData) => {
    setEditingWebhook(webhook);
    setFormData({
      name: webhook.name,
      description: webhook.description || '',
      url: webhook.url,
      events: webhook.events,
      secret: webhook.secret || '',
      is_active: webhook.is_active
    });
    setIsEditDialogOpen(true);
  };

  const getStatusIcon = (webhook: WebhookData) => {
    if (!webhook.is_active) {
      return <XCircle className="h-4 w-4 text-muted-foreground" />;
    }

    if (webhook.stats.lastStatus === 'success') {
      return <CheckCircle className="h-4 w-4 text-success" />;
    } else if (webhook.stats.lastStatus === 'failed') {
      return <XCircle className="h-4 w-4 text-danger" />;
    } else {
      return <Clock className="h-4 w-4 text-warning" />;
    }
  };

  const getStatusText = (webhook: WebhookData) => {
    if (!webhook.is_active) return 'Inativo';

    if (webhook.stats.totalDeliveries === 0) return 'Nunca usado';

    if (webhook.stats.lastStatus === 'success') return 'OK';
    if (webhook.stats.lastStatus === 'failed') return 'Falha';
    return 'Pendente';
  };

  if (isLoading) {
    return (
      <div className="p-8 bg-gradient-to-br from-background to-muted min-h-full">
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <Webhook className="h-8 w-8 animate-pulse mx-auto mb-4 text-primary" />
            <p className="text-muted-foreground">Carregando webhooks...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 bg-gradient-to-br from-background to-muted min-h-full">
      {/* Header da Página */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
            <Webhook className="h-8 w-8 text-primary" />
            Webhooks
          </h1>
          <p className="text-muted-foreground mt-1">
            Gerencie integrações e notificações em tempo real
          </p>
        </div>

        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button
              className="bg-primary text-primary-foreground hover:bg-primary/90"
              onClick={resetForm}
            >
              <Plus className="h-4 w-4 mr-2" />
              Novo Webhook
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Criar Novo Webhook</DialogTitle>
              <DialogDescription>
                Configure um webhook para receber notificações de eventos do sistema.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Nome</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Ex: Notificações Slack"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="url">URL do Endpoint</Label>
                  <Input
                    id="url"
                    value={formData.url}
                    onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                    placeholder="https://api.exemplo.com/webhook"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Descrição</Label>
                <textarea
                  id="description"
                  value={formData.description}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Descrição opcional do webhook"
                  rows={2}
                  className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                />
              </div>

              <div className="space-y-2">
                <Label>Eventos</Label>
                <div className="grid grid-cols-2 gap-2 max-h-32 overflow-y-auto border rounded-md p-2">
                  {AVAILABLE_EVENTS.map((event) => (
                    <label key={event.value} className="flex items-center space-x-2 text-sm">
                      <input
                        type="checkbox"
                        checked={formData.events.includes(event.value)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setFormData({
                              ...formData,
                              events: [...formData.events, event.value]
                            });
                          } else {
                            setFormData({
                              ...formData,
                              events: formData.events.filter(e => e !== event.value)
                            });
                          }
                        }}
                        className="rounded"
                      />
                      <span>{event.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="secret">Secret (Opcional)</Label>
                <Input
                  id="secret"
                  type="password"
                  value={formData.secret}
                  onChange={(e) => setFormData({ ...formData, secret: e.target.value })}
                  placeholder="Secret para assinatura HMAC-SHA256"
                />
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  id="is_active"
                  checked={formData.is_active}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                />
                <Label htmlFor="is_active">Ativo</Label>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleCreateWebhook}>
                Criar Webhook
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Lista de Webhooks */}
      {webhooks.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Webhook className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">
              Nenhum webhook configurado
            </h3>
            <p className="text-muted-foreground text-center mb-4">
              Crie seu primeiro webhook para começar a receber notificações de eventos do sistema.
            </p>
            <Button
              onClick={() => setIsCreateDialogOpen(true)}
              className="bg-primary text-primary-foreground hover:bg-primary/90"
            >
              <Plus className="h-4 w-4 mr-2" />
              Criar Primeiro Webhook
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6">
          {webhooks.map((webhook) => (
            <motion.div
              key={webhook.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      {getStatusIcon(webhook)}
                      <div>
                        <CardTitle className="text-lg">{webhook.name}</CardTitle>
                        <CardDescription>{webhook.description || 'Sem descrição'}</CardDescription>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={webhook.is_active ? 'default' : 'secondary'}>
                        {getStatusText(webhook)}
                      </Badge>
                      <div className="flex gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleTestWebhook(webhook.id)}
                          disabled={isTesting === webhook.id}
                        >
                          {isTesting === webhook.id ? (
                            <Clock className="h-3 w-3 animate-spin" />
                          ) : (
                            <Play className="h-3 w-3" />
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditDialog(webhook)}
                        >
                          <Edit className="h-3 w-3" />
                        </Button>
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button variant="outline" size="sm">
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Confirmar exclusão</DialogTitle>
                              <DialogDescription>
                                Tem certeza que deseja excluir o webhook &quot;{webhook.name}&quot;?
                                Esta ação não pode ser desfeita.
                              </DialogDescription>
                            </DialogHeader>
                            <DialogFooter>
                              <Button
                                onClick={() => handleDeleteWebhook(webhook.id)}
                                className="bg-danger text-danger-foreground hover:bg-danger/90"
                              >
                                Excluir
                              </Button>
                              <Button variant="outline" onClick={() => {}}>
                                Cancelar
                              </Button>
                            </DialogFooter>
                          </DialogContent>
                        </Dialog>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">URL</p>
                      <p className="text-sm font-mono break-all">{webhook.url}</p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Eventos</p>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {webhook.events.map((event) => (
                          <Badge key={event} variant="outline" className="text-xs">
                            {AVAILABLE_EVENTS.find(e => e.value === event)?.label || event}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Estatísticas</p>
                      <div className="grid grid-cols-2 gap-2 mt-1 text-sm">
                        <div>
                          <span className="text-muted-foreground">Total:</span>
                          <span className="font-medium ml-1">{webhook.stats.totalDeliveries}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Sucesso:</span>
                          <span className="font-medium ml-1 text-success">
                            {webhook.stats.successRate.toFixed(1)}%
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      {/* Dialog de Edição */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Editar Webhook</DialogTitle>
            <DialogDescription>
              Atualize as configurações do webhook.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-name">Nome</Label>
                <Input
                  id="edit-name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-url">URL do Endpoint</Label>
                <Input
                  id="edit-url"
                  value={formData.url}
                  onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-description">Descrição</Label>
              <textarea
                id="edit-description"
                value={formData.description}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFormData({ ...formData, description: e.target.value })}
                rows={2}
                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>

            <div className="space-y-2">
              <Label>Eventos</Label>
              <div className="grid grid-cols-2 gap-2 max-h-32 overflow-y-auto border rounded-md p-2">
                {AVAILABLE_EVENTS.map((event) => (
                  <label key={event.value} className="flex items-center space-x-2 text-sm">
                    <input
                      type="checkbox"
                      checked={formData.events.includes(event.value)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setFormData({
                            ...formData,
                            events: [...formData.events, event.value]
                          });
                        } else {
                          setFormData({
                            ...formData,
                            events: formData.events.filter(e => e !== event.value)
                          });
                        }
                      }}
                      className="rounded"
                    />
                    <span>{event.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-secret">Secret (Opcional)</Label>
              <Input
                id="edit-secret"
                type="password"
                value={formData.secret}
                onChange={(e) => setFormData({ ...formData, secret: e.target.value })}
                placeholder="Secret para assinatura HMAC-SHA256"
              />
            </div>

            <div className="flex items-center space-x-2">
              <Switch
                id="edit-is_active"
                checked={formData.is_active}
                onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
              />
              <Label htmlFor="edit-is_active">Ativo</Label>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleEditWebhook}>
              Salvar Alterações
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
