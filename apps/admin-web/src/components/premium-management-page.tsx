
'use client';

import { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Shield,
  Users,
  CheckCircle2,
  XCircle,
  Settings,
  FileText,
  BarChart3,
  Building,
  Zap,
  Package,
  Save,
  Loader2
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';

interface Customer {
  id: string;
  name: string;
  email: string;
}

interface License {
  id: string;
  plan: string;
  features: Record<string, boolean>;
  status: string;
  validUntil: string;
}

interface CustomersApiResponse {
  customers: Array<Pick<Customer, 'id' | 'name' | 'email'>>;
}

interface LicenseApiItem {
  id: string;
  plan: string;
  status: string;
  validUntil: string;
  features?: Record<string, boolean>;
}

interface LicensesApiResponse {
  licenses?: LicenseApiItem[];
}

interface MonitoredFeature {
  key: string;
  name: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  monitorMetrics: {
    label: string;
    value: string | number;
    hint?: string;
  }[];
}

// Estrutura base de monitoramento (valores placeholder que podem ser substituídos por métricas reais futuramente)
const monitoredFeatures: MonitoredFeature[] = [
  {
    key: 'logs',
    name: 'Logs do Sistema',
    description: 'Monitoramento de eventos e auditoria. Pode ser habilitado ou oculto para o cliente.',
    icon: FileText,
    monitorMetrics: [
      { label: 'Eventos (24h)', value: 0, hint: 'Quantidade de registros nas últimas 24h' },
      { label: 'Erros (24h)', value: 0 },
      { label: 'Avisos (24h)', value: 0 },
      { label: 'Última Limpeza', value: '—' }
    ]
  },
  {
    key: 'multiStore',
    name: 'Multi-Loja',
    description: 'Gerenciamento e visibilidade de múltiplas lojas/filiais.',
    icon: Building,
    monitorMetrics: [
      { label: 'Lojas Ativas', value: 0 },
      { label: 'Sincronizações (24h)', value: 0 },
      { label: 'Falhas de Sync', value: 0 }
    ]
  },
  {
    key: 'apiAccess',
    name: 'Acesso à API',
    description: 'Uso da API para integrações externas.',
    icon: Zap,
    monitorMetrics: [
      { label: 'Chamadas (24h)', value: 0 },
      { label: 'Limite', value: 'Ilimitado' },
      { label: 'Erros (24h)', value: 0 }
    ]
  },
  {
    key: 'customIntegrations',
    name: 'Integrações Customizadas',
    description: 'Integrações específicas com ERPs e sistemas de terceiros.',
    icon: Package,
    monitorMetrics: [
      { label: 'Integrações Ativas', value: 0 },
      { label: 'Jobs (24h)', value: 0 },
      { label: 'Falhas', value: 0 }
    ]
  },
  {
    key: 'advancedReports',
    name: 'Relatórios Avançados / Analytics',
    description: 'Módulo de relatórios aprofundados e análises.',
    icon: BarChart3,
    monitorMetrics: [
      { label: 'Relatórios Gerados (7d)', value: 0 },
      { label: 'Agendamentos Ativos', value: 0 },
      { label: 'Exportações (7d)', value: 0 }
    ]
  }
];

function buildFeatureState(features?: Record<string, boolean>) {
  const base = monitoredFeatures.reduce<Record<string, boolean>>((acc, feature) => {
    acc[feature.key] = Boolean(features?.[feature.key]);
    return acc;
  }, {});

  if (features) {
    for (const [key, value] of Object.entries(features)) {
      if (!(key in base)) {
        base[key] = Boolean(value);
      }
    }
  }

  return base;
}

export function PremiumManagementPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [customerLicenses, setCustomerLicenses] = useState<Record<string, License[]>>({});
  const [selectedLicense, setSelectedLicense] = useState<License | null>(null);
  const [selectedFeatures, setSelectedFeatures] = useState<Record<string, boolean>>(() => buildFeatureState());
  const [activeTab, setActiveTab] = useState<string>('logs');
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingLicenses, setIsLoadingLicenses] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();

  // Features visíveis: sempre Logs + features habilitadas na licença
  const visibleFeatures = useMemo(
    () => monitoredFeatures.filter((f) => f.key === 'logs' || Boolean(selectedFeatures[f.key])),
    [selectedFeatures]
  );

  // Se a aba ativa não estiver visível, voltar para logs (regra estável sem depender do retorno condicional)
  useEffect(() => {
    const tabIsVisible = visibleFeatures.some((f) => f.key === activeTab);
    if (!tabIsVisible && activeTab !== 'logs') {
      setActiveTab('logs');
    }
  }, [activeTab, visibleFeatures]);

  // Carregar clientes
  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        const response = await fetch('/api/customers');
        if (!response.ok) {
          throw new Error('Erro ao buscar clientes');
        }

        const data = (await response.json()) as CustomersApiResponse;
        setCustomers(data.customers ?? []);
      } catch (error) {
        console.error('Erro ao carregar clientes:', error);
        toast({
          title: 'Erro ao carregar clientes',
          description: 'Tente recarregar a página.',
          variant: 'destructive',
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchCustomers();
  }, [toast]);

  const loadLicenses = async (customerId: string) => {
    setIsLoadingLicenses(true);
    try {
      const response = await fetch(`/api/licenses?customerId=${customerId}&limit=50`);
      if (!response.ok) {
        throw new Error('Erro ao buscar licenças');
      }

      const data = (await response.json()) as LicensesApiResponse;
      const mappedLicenses = (data.licenses ?? []).map((license) => ({
        id: license.id,
        plan: license.plan,
        status: license.status,
        validUntil: license.validUntil,
        features: buildFeatureState(license.features),
      }));

      setCustomerLicenses((prev) => ({
        ...prev,
        [customerId]: mappedLicenses,
      }));

      return mappedLicenses;
    } catch (error) {
      console.error(`Erro ao carregar licenças para o cliente ${customerId}:`, error);
      toast({
        title: 'Erro ao carregar licenças',
        description: 'Tente novamente em instantes.',
        variant: 'destructive',
      });
      return [];
    } finally {
      setIsLoadingLicenses(false);
    }
  };

  const handleCustomerSelect = async (customer: Customer) => {
    setSelectedCustomer(customer);
    setActiveTab('logs');
    setSelectedLicense(null);
    setSelectedFeatures(buildFeatureState());

    const existingLicenses = customerLicenses[customer.id] ?? (await loadLicenses(customer.id));

    if (existingLicenses.length > 0) {
      const activeLicense = existingLicenses.find((license) => license.status === 'active') ?? existingLicenses[0];
      setSelectedLicense(activeLicense);
      setSelectedFeatures(buildFeatureState(activeLicense.features));
    }
  };

  const handleLicenseSelect = (license: License) => {
    setSelectedLicense(license);
    setSelectedFeatures(buildFeatureState(license.features));
    // Garantir que a aba ativa seja válida (logs sempre disponível)
    setActiveTab((prev) => (prev === 'logs' ? prev : 'logs'));
  };

  const handleFeatureToggle = (featureKey: string) => {
    setSelectedFeatures((prev) => ({
      ...prev,
      [featureKey]: !prev[featureKey],
    }));
  };

  const handleSaveFeatures = async () => {
    if (!selectedCustomer || !selectedLicense) return;

    setIsSaving(true);
    try {
      const payload = Object.entries(selectedFeatures).reduce<Record<string, boolean>>((acc, [key, value]) => {
        acc[key] = Boolean(value);
        return acc;
      }, {});

      const response = await fetch(`/api/licenses/${selectedLicense.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ features: payload }),
      });

      if (!response.ok) {
        throw new Error('Erro ao salvar funcionalidades');
      }

      const data = (await response.json()) as { features?: Record<string, boolean> };
      const normalizedFeatures = buildFeatureState(data.features);

      setCustomerLicenses((prev) => ({
        ...prev,
        [selectedCustomer.id]: (prev[selectedCustomer.id] || []).map((license) =>
          license.id === selectedLicense.id
            ? { ...license, features: normalizedFeatures }
            : license
        ),
      }));

      setSelectedLicense((prev) => (prev ? { ...prev, features: normalizedFeatures } : prev));
      setSelectedFeatures(normalizedFeatures);

      toast({
        title: 'Funcionalidades atualizadas',
        description: 'As funcionalidades da licença foram salvas com sucesso.',
      });
    } catch (error) {
      console.error('Erro ao salvar funcionalidades da licença:', error);
      toast({
        title: 'Erro ao salvar',
        description: 'Não foi possível atualizar as funcionalidades.',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Carregando clientes...</p>
        </div>
      </div>
    );
  }

  const licensesForSelectedCustomer = selectedCustomer
    ? customerLicenses[selectedCustomer.id] ?? []
    : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.section
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="surface-card rounded-[32px] p-6"
      >
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
            <Shield className="h-8 w-8 text-primary" />
            Monitoramento de Funcionalidades
          </h1>
          <p className="text-muted-foreground">
            Visão geral e habilitação de módulos premium por cliente.
          </p>
        </div>
      </motion.section>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Lista de Clientes */}
        <section className="surface-card rounded-[28px] border border-border/60 p-4 flex flex-col">
          <header className="mb-4 space-y-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-card-foreground">
              <Users className="h-5 w-5 text-primary" />
              Clientes
            </div>
            <p className="text-xs text-muted-foreground">
              Selecione um cliente para gerenciar módulos premium.
            </p>
          </header>
          <div className="space-y-2 overflow-y-auto pr-1 custom-scrollbar">
            {customers.map((customer) => (
              <motion.button
                key={customer.id}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                className={`w-full text-left rounded-2xl border px-4 py-3 transition-colors ${
                  selectedCustomer?.id === customer.id
                    ? 'border-primary/50 bg-primary/10'
                    : 'border-border/50 hover:border-border'
                }`}
                onClick={() => void handleCustomerSelect(customer)}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-card-foreground">{customer.name}</p>
                    <p className="text-xs text-muted-foreground">{customer.email}</p>
                  </div>
                  <Badge variant={(customerLicenses[customer.id]?.length ?? 0) > 0 ? 'default' : 'secondary'}>
                    {customerLicenses[customer.id]?.length ?? 0} licença{(customerLicenses[customer.id]?.length ?? 0) !== 1 ? 's' : ''}
                  </Badge>
                </div>
              </motion.button>
            ))}
          </div>
        </section>

        {/* Licenças do Cliente Selecionado */}
        <section className="surface-card rounded-[28px] border border-border/60 p-4 flex flex-col">
          <header className="mb-4 space-y-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-card-foreground">
              <Settings className="h-5 w-5 text-primary" />
              Licenças
            </div>
            <p className="text-xs text-muted-foreground">
              {selectedCustomer
                ? `Licenças de ${selectedCustomer.name}`
                : 'Selecione um cliente primeiro'}
            </p>
          </header>
          <div className="flex-1">
            {selectedCustomer ? (
              <div className="space-y-2">
                {isLoadingLicenses && licensesForSelectedCustomer.length === 0 ? (
                  <div className="text-center py-8">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">Carregando licenças...</p>
                  </div>
                ) : licensesForSelectedCustomer.length > 0 ? (
                  licensesForSelectedCustomer.map((license) => {
                    const enabledCount = Object.values(license.features ?? {}).filter(Boolean).length;
                    return (
                      <motion.button
                        key={license.id}
                        whileHover={{ scale: 1.01 }}
                        whileTap={{ scale: 0.99 }}
                        className={`w-full text-left rounded-2xl border px-4 py-3 transition-colors ${
                          selectedLicense?.id === license.id
                            ? 'border-success/60 bg-success/10'
                            : 'border-border/50 hover:border-border'
                        }`}
                        onClick={() => handleLicenseSelect(license)}
                      >
                        <div className="flex items-center justify-between mb-2 text-xs">
                          <Badge variant={license.status === 'active' ? 'default' : 'secondary'}>
                            {license.status === 'active' ? 'Ativa' : 'Inativa'}
                          </Badge>
                          <span className="text-muted-foreground">
                            {enabledCount} funcionalidade{enabledCount !== 1 ? 's' : ''}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Válida até {new Date(license.validUntil).toLocaleDateString('pt-BR')}
                        </p>
                      </motion.button>
                    );
                  })
                ) : (
                  <div className="text-center py-8">
                    <XCircle className="h-12 w-12 text-muted-foreground mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">
                      Nenhuma licença ativa encontrada
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-8">
                <Users className="h-12 w-12 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">
                  Selecione um cliente para ver suas licenças
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Monitoramento e Configuração */}
        <section className="surface-card rounded-[28px] border border-border/60 p-4">
          <header className="mb-4 space-y-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-card-foreground">
              <Shield className="h-5 w-5 text-primary" />
              Monitoramento
            </div>
            <p className="text-xs text-muted-foreground">
              {selectedLicense
                ? 'Visualize métricas e ajuste funcionalidades.'
                : 'Selecione uma licença para prosseguir.'}
            </p>
          </header>
          {selectedLicense ? (
            <div className="space-y-4">
              {/* Tabs */}
              <div className="flex flex-wrap gap-2 mb-2">
                {visibleFeatures.map((feature) => {
                  const Icon = feature.icon;
                  const active = activeTab === feature.key;
                  return (
                    <button
                      key={feature.key}
                      onClick={() => setActiveTab(feature.key)}
                      className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                        active ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted hover:bg-background'
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      {feature.name.split(' ')[0]}
                    </button>
                  );
                })}
              </div>

              {visibleFeatures.map((feature) => {
                if (feature.key !== activeTab) return null;
                const Icon = feature.icon;
                const isEnabled = Boolean(selectedFeatures[feature.key]);
                return (
                  <motion.div
                    key={feature.key}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-4"
                  >
                    <div className="flex items-start gap-3">
                      <Icon className={`h-6 w-6 ${isEnabled ? 'text-success' : 'text-muted-foreground'}`} />
                      <div className="flex-1">
                        <h4 className="text-sm font-semibold flex items-center gap-2">
                          {feature.name}
                          {isEnabled ? <CheckCircle2 className="h-4 w-4 text-success" /> : <XCircle className="h-4 w-4 text-muted-foreground" />}
                        </h4>
                        <p className="text-xs text-muted-foreground leading-relaxed">{feature.description}</p>
                      </div>
                      <Button
                        variant={isEnabled ? 'outline' : 'default'}
                        size="sm"
                        className="pill-button px-4"
                        onClick={() => handleFeatureToggle(feature.key)}
                      >
                        {isEnabled ? 'Desabilitar' : 'Habilitar'}
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      {feature.monitorMetrics.map((metric) => (
                        <div
                          key={metric.label}
                          className="rounded-2xl border border-border/60 p-3"
                        >
                          <div className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">
                            {metric.label}
                          </div>
                          <div className="text-lg font-semibold text-card-foreground">
                            {metric.value}
                          </div>
                          {metric.hint && (
                            <div className="text-[10px] text-muted-foreground mt-1">{metric.hint}</div>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="pt-3 border-t">
                      <Button
                        onClick={handleSaveFeatures}
                        disabled={isSaving}
                        className="w-full pill-button"
                      >
                        {isSaving ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Salvando...
                          </>
                        ) : (
                          <>
                            <Save className="h-4 w-4 mr-2" /> Persistir alterações
                          </>
                        )}
                      </Button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-8">
              <Shield className="h-12 w-12 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">
                Selecione uma licença para visualizar monitoramento
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
