'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Key,
  Plus,
  Search,
  Download,
  RotateCcw,
  Trash2,
  CheckCircle,
  XCircle,
  Clock,
  Calendar,
  Users,
  Monitor,
  Shield,
  Mail,
  Store,
  Copy,
  AlertTriangle,
  Star,
  MoreHorizontal,
  Loader2
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CreateLicenseModal } from '@/components/create-license-modal';
import { LicenseFeaturesEditor } from '@/components/license-features-editor';
import { useToast } from '@/hooks/use-toast';
import { formatDate, formatCurrency, getDefaultFeaturesForPlan } from '@pdv/shared';

interface License {
  id: string;
  key: string;
  customer_name: string;
  customer_email?: string;
  store_id?: string | null;
  plan: 'basic' | 'standard' | 'premium' | 'enterprise';
  status: 'active' | 'expired' | 'revoked' | 'pending';
  valid_from: string;
  valid_to: string;
  seats: number;
  devices_limit: number;
  devices_used: number;
  grace_days: number;
  created_at: string;
  last_check_at?: string;
  price?: number;
  discount?: number;
  revenue?: number;
  features?: Record<string, boolean>;
}

type LicensePlan = License['plan'];
type LicenseStatus = License['status'];

interface LicenseApiItem {
  id: string;
  key: string;
  customerName: string;
  customerEmail?: string;
  storeId?: string | null;
  plan: LicensePlan;
  status: LicenseStatus;
  validFrom: string;
  validUntil: string;
  seats?: number;
  maxDevices: number;
  devicesUsed?: number;
  graceDays?: number;
  createdAt: string;
  lastCheckAt?: string;
  features?: Record<string, boolean>;
}

interface LicenseApiResponse {
  licenses?: LicenseApiItem[];
}

// Mapear ícones dos status
const statusConfig: Record<LicenseStatus, { label: string; icon: typeof CheckCircle; color: string }> = {
  active: { label: 'Ativa', icon: CheckCircle, color: 'text-success' },
  expired: { label: 'Expirada', icon: XCircle, color: 'text-danger' },
  revoked: { label: 'Revogada', icon: XCircle, color: 'text-danger' },
  pending: { label: 'Pendente', icon: Clock, color: 'text-warning' },
};

export function LicensesPage() {
  const [licenses, setLicenses] = useState<License[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [planFilter, setPlanFilter] = useState('all');
  const { toast } = useToast();
  const [editorOpen, setEditorOpen] = useState(false);
  const [selectedLicense, setSelectedLicense] = useState<License | null>(null);
  
  // Labels amigáveis para algumas features principais (usadas no resumo visual)
  const featureLabels: Record<string, string> = {
    advancedReports: 'Relatórios Avançados',
    logs: 'Logs',
    inventoryPro: 'Estoque Avançado',
    multiRegister: 'Multi-caixa',
    multiStore: 'Multi-loja',
    mlIntegration: 'Mercado Livre',
    backupCloud: 'Backup Cloud'
  };

  // Função utilitária para mapear plano para PlanId dos defaults
  const mapPlanToDefaultId = (plan: string): 'lite' | 'premium' | 'enterprise' => {
    const raw = plan.toLowerCase();
    if (raw.includes('enterprise')) return 'enterprise';
    if (raw.includes('premium') || raw.includes('pro')) return 'premium';
    return 'lite'; // inclui basic/standard/trial
  };

  // Função para carregar licenças da API
  const fetchLicenses = useCallback(async () => {
    try {
      setIsLoading(true);
      const response = await fetch('/api/licenses');
      if (response.ok) {
        const data = (await response.json()) as LicenseApiResponse;
        
        // Mapear dados da API para o formato esperado
        const mappedLicenses = (data.licenses ?? []).map((license) => {
          // Calcular preço baseado no plano (já que não vem do backend)
          const planPrices: Record<LicensePlan, number> = {
            basic: 99.90,
            standard: 199.90,
            premium: 299.90,
            enterprise: 999.90
          };
          const price = planPrices[license.plan] || 99.90;
          const discount = 0; // Sem desconto por padrão
          
          return {
            id: license.id,
            key: license.key,
            customer_name: license.customerName,
            customer_email: license.customerEmail || '',
            store_id: license.storeId || null,
            plan: license.plan,
            status: license.status,
            valid_from: license.validFrom,
            valid_to: license.validUntil,
            seats: license.seats || 1,
            devices_limit: license.maxDevices,
            devices_used: license.devicesUsed || 0,
            grace_days: license.graceDays || 5,
            created_at: license.createdAt,
            last_check_at: license.lastCheckAt,
            price,
            discount,
            features: license.features ?? {},
            revenue: price - (price * (discount / 100))
          };
        });
        
        setLicenses(mappedLicenses);
      } else {
        console.error('Erro ao carregar licenças');
        toast({
          title: 'Erro ao carregar licenças',
          description: 'Não foi possível carregar a lista de licenças.',
          variant: 'destructive',
        });
      }
    } catch (error) {
      console.error('Erro ao buscar licenças:', error);
      toast({
        title: 'Erro ao carregar licenças',
        description: 'Erro de conexão com o servidor.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  // Carregar licenças ao montar o componente
  useEffect(() => {
    fetchLicenses();
  }, [fetchLicenses]);

  // Função para atualizar lista após criar licença
  const handleLicenseCreated = () => {
    fetchLicenses(); // Recarrega a lista
    toast({
      title: 'Lista atualizada',
      description: 'A lista de licenças foi atualizada.',
    });
  };

  const handleExportLicenses = () => {
    // Criar dados para exportação
    const exportData = [
      ['Relatório de Licenças ZynkPOS - ' + new Date().toLocaleDateString('pt-BR')],
      [''],
      ['Chave da Licença', 'Cliente', 'Email', 'Plano', 'Status', 'Válida De', 'Válida Até', 'Assentos', 'Dispositivos'],
      ...filteredLicenses.map((license: License) => [
        license.key,
        license.customer_name,
        license.customer_email,
        license.plan,
        license.status,
        formatDate(license.valid_from),
        formatDate(license.valid_to),
        license.seats,
        `${license.devices_used}/${license.devices_limit}`
      ])
    ];

    // Converter para CSV
    const csvContent = exportData.map(row => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `licencas_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({
      title: 'Exportação concluída',
      description: 'Arquivo CSV baixado com sucesso.',
    });
  };

  const copyToClipboard = async (value: string, description?: string) => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const tempInput = document.createElement('textarea');
        tempInput.value = value;
        tempInput.style.position = 'fixed';
        tempInput.style.opacity = '0';
        document.body.appendChild(tempInput);
        tempInput.focus();
        tempInput.select();
        document.execCommand('copy');
        document.body.removeChild(tempInput);
      }

      toast({
        title: 'Copiado',
        description: description || 'Valor copiado para a área de transferência.',
      });
    } catch (error) {
      console.error('Erro ao copiar valor:', error);
      toast({
        title: 'Falha ao copiar',
        description: 'Copie manualmente: ' + value,
        variant: 'destructive',
      });
    }
  };

  const handleDownloadLicense = async (license: License) => {
    try {
      // Usar a API de geração de licença
      const response = await fetch('/api/license/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          licenseId: license.id,
        }),
      });

      if (!response.ok) {
        throw new Error('Erro ao gerar licença');
      }

      // Obter o conteúdo da licença diretamente
      const licenseContent = await response.text();

      // Criar e baixar arquivo no formato JWS
      const blob = new Blob([licenseContent], { 
        type: 'text/plain' 
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${license.customer_name?.replace(/\s+/g, '_') || 'license'}_${license.plan}.lic`;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({
        title: 'Licença baixada com sucesso!',
        description: `Arquivo ${license.key}.lic foi salvo em Downloads.`,
      });
    } catch (error) {
      console.error('Erro ao baixar licença:', error);
      toast({
        title: 'Erro ao baixar licença',
        description: 'Tente novamente em alguns instantes.',
        variant: 'destructive',
      });
    }
  };

  const handleRevokeLicense = async (licenseId: string) => {
    try {
      const response = await fetch(`/api/licenses/${licenseId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: 'revoked'
        }),
      });

      if (response.ok) {
        setLicenses(prev => prev.map(license => 
          license.id === licenseId 
            ? { ...license, status: 'revoked' as const }
            : license
        ));

        toast({
          title: 'Licença revogada',
          description: 'A licença foi revogada com sucesso.',
        });
      } else {
        throw new Error('Falha ao revogar licença');
      }
    } catch (error) {
      toast({
        title: 'Erro ao revogar licença',
        description: 'Tente novamente em alguns instantes.',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteLicense = async (licenseId: string) => {
    try {
      const response = await fetch(`/api/licenses/${licenseId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setLicenses(prev => prev.filter(license => license.id !== licenseId));

        toast({
          title: 'Licença excluída',
          description: 'A licença foi excluída permanentemente.',
        });
      } else {
        throw new Error('Falha ao excluir licença');
      }
    } catch (error) {
      toast({
        title: 'Erro ao excluir licença',
        description: 'Tente novamente em alguns instantes.',
        variant: 'destructive',
      });
    }
  };

  // Aplicar padrão do plano diretamente (reset de features para defaults do plano)
  const handleApplyPlanDefaults = async (license: License) => {
    try {
      // Mapear plano existente para PlanId suportado (basic, premium, enterprise)
  const raw = (license.plan || '').toLowerCase();
  const planId = raw.includes('enterprise') ? 'enterprise' : (raw.includes('premium') || raw.includes('pro')) ? 'premium' : 'lite';
      const defaults = getDefaultFeaturesForPlan(planId as any);
      const response = await fetch(`/api/licenses/${license.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ features: defaults })
      });
      if (!response.ok) throw new Error('Falha ao aplicar padrão do plano');
      setLicenses(prev => prev.map(l => l.id === license.id ? { ...l, features: { ...defaults } } : l));
      toast({ title: 'Padrão aplicado', description: 'Features redefinidas para o padrão do plano.' });
    } catch (e: any) {
      toast({ title: 'Erro', description: e?.message || 'Não foi possível aplicar o padrão.', variant: 'destructive' });
    }
  };

  // Abrir editor de features
  const openFeaturesEditor = (license: License) => {
    setSelectedLicense(license);
    setEditorOpen(true);
  };

  // Atualizar features no estado após salvar
  const handleFeaturesSaved = (features: Record<string, boolean>) => {
    if (!selectedLicense) return;
    setLicenses(prev => prev.map(l => l.id === selectedLicense.id ? { ...l, features } : l));
    toast({ title: 'Features atualizadas', description: 'As permissões desta licença foram salvas.' });
  };

  const handleRenewLicense = async (licenseId: string, months = 12) => {
    try {
      const response = await fetch(`/api/licenses/${licenseId}/renew`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ months }),
      });

      if (response.ok) {
        const result = await response.json();

        // Atualizar a licença na lista
        setLicenses(prev => prev.map(license =>
          license.id === licenseId
            ? {
                ...license,
                status: 'active',
                valid_from: result.license.valid_from,
                valid_to: result.license.valid_to,
              }
            : license
        ));

        toast({
          title: 'Licença renovada',
          description: result.message,
        });

        // Recarregar licenças para garantir dados atualizados
        fetchLicenses();
      } else {
        throw new Error('Falha ao renovar licença');
      }
    } catch (error) {
      toast({
        title: 'Erro ao renovar licença',
        description: 'Tente novamente em alguns instantes.',
        variant: 'destructive',
      });
    }
  };

  // Filtrar licenças
  const filteredLicenses = licenses.filter((license: License) => {
    const matchesSearch = 
      (license.customer_name?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
      (license.customer_email?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
      (license.key?.toLowerCase() || '').includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || license.status === statusFilter;
    const matchesPlan = planFilter === 'all' || license.plan === planFilter;
    
    return matchesSearch && matchesStatus && matchesPlan;
  });

  // Estatísticas
  const totalLicenses = licenses.length;
  const activeLicenses = licenses.filter(l => l.status === 'active').length;
  const expiredLicenses = licenses.filter(l => l.status === 'expired').length;
  const totalRevenue = licenses.reduce((acc, l) => acc + (l.revenue || 0), 0);

  if (isLoading) {
    return (
      <div className="surface-card rounded-[32px] p-12 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-4" />
        <p className="text-muted-foreground">Carregando licenças...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <motion.section
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="surface-card rounded-[32px] p-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
      >
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Central de Licenças</p>
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
            <Shield className="h-8 w-8 text-primary" />
            Licenças
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Controle completo de planos, features e lojas vinculadas.
          </p>
        </div>
        <CreateLicenseModal onLicenseCreated={handleLicenseCreated}>
          <Button className="pill-button bg-primary hover:bg-primary/90 text-primary-foreground">
            <Plus className="h-5 w-5 mr-2" />
            Nova Licença
          </Button>
        </CreateLicenseModal>
      </motion.section>

      <motion.section
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="surface-card rounded-[28px] border border-primary/30 p-6"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Total de Licenças</p>
              <p className="text-3xl font-bold text-primary mt-2">{totalLicenses}</p>
            </div>
            <div className="p-3 bg-primary/15 rounded-2xl">
              <Key className="h-8 w-8 text-primary" />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="surface-card rounded-[28px] border border-success/40 p-6"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Licenças Ativas</p>
              <p className="text-3xl font-bold text-success mt-2">{activeLicenses}</p>
            </div>
            <div className="p-3 bg-success/15 rounded-2xl">
              <CheckCircle className="h-8 w-8 text-success" />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="surface-card rounded-[28px] border border-danger/40 p-6"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Licenças Expiradas</p>
              <p className="text-3xl font-bold text-danger mt-2">{expiredLicenses}</p>
            </div>
            <div className="p-3 bg-danger/15 rounded-2xl">
              <XCircle className="h-8 w-8 text-danger" />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="surface-card rounded-[28px] border border-accent/40 p-6"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Receita Total</p>
              <p className="text-3xl font-bold text-accent mt-2">{formatCurrency(totalRevenue)}</p>
            </div>
            <div className="p-3 bg-accent/15 rounded-2xl">
              <Users className="h-8 w-8 text-accent" />
            </div>
          </div>
        </motion.div>
      </motion.section>

      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="surface-card rounded-[28px] p-6 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-2">
            <Label htmlFor="search" className="text-sm font-medium mb-2 block">Buscar</Label>
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input
                id="search"
                placeholder="Nome, email ou chave..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="input-shell pl-11"
              />
            </div>
          </div>
          <div>
            <Label className="text-sm font-medium mb-2 block">Status</Label>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="rounded-full">
                <SelectValue placeholder="Todos os status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os status</SelectItem>
                <SelectItem value="active">Ativa</SelectItem>
                <SelectItem value="expired">Expirada</SelectItem>
                <SelectItem value="revoked">Revogada</SelectItem>
                <SelectItem value="pending">Pendente</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-sm font-medium mb-2 block">Plano</Label>
            <Select value={planFilter} onValueChange={setPlanFilter}>
              <SelectTrigger className="rounded-full">
                <SelectValue placeholder="Todos os planos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os planos</SelectItem>
                <SelectItem value="basic">Básico</SelectItem>
                <SelectItem value="standard">Standard</SelectItem>
                <SelectItem value="premium">Premium</SelectItem>
                <SelectItem value="enterprise">Enterprise</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-end">
            <Button 
              onClick={handleExportLicenses} 
              variant="outline"
              className="w-full pill-button"
            >
              <Download className="h-4 w-4 mr-2" />
              Exportar CSV
            </Button>
          </div>
        </div>
      </motion.section>


{/* Lista de Licenças */}
<div className="space-y-4">
  {filteredLicenses.length === 0 ? (
    <div className="surface-card rounded-[32px] p-12 text-center">
      <Shield className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
      <p className="text-lg font-semibold text-foreground">Nenhuma licença encontrada</p>
      <p className="text-sm text-muted-foreground">Ajuste os filtros ou cadastre uma nova licença.</p>
    </div>
  ) : (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      {filteredLicenses.map((license, index) => {
        const statusInfo = statusConfig[license.status];
        const StatusIcon = statusInfo.icon;
        const activeFeatures = Object.entries(license.features || {})
          .filter(([_, v]) => !!v)
          .map(([k]) => k)
          .sort();
        const summarized = activeFeatures.filter(f => featureLabels[f]).slice(0, 5);
        const hiddenCount = activeFeatures.length - summarized.length;
        const planId = mapPlanToDefaultId(license.plan);
        const defaults = getDefaultFeaturesForPlan(planId as any);
        const defaultActive = Object.entries(defaults).filter(([_, v]) => !!v).map(([k]) => k);
        const extras = activeFeatures.filter(f => !defaultActive.includes(f));
        const missing = defaultActive.filter(f => !activeFeatures.includes(f));
        const hasDeviation = extras.length > 0 || missing.length > 0;
        const deviationTitle = hasDeviation
          ? `Desvio do padrão: Extras(${extras.length}) [${extras.join(', ')}] / Faltantes(${missing.length}) [${missing.join(', ')}]`
          : 'Alinhado ao padrão do plano';
        const storeId = license.store_id || null;
        const usageRatio = license.devices_limit > 0 ? license.devices_used / license.devices_limit : 0;
        const usageColor =
          usageRatio >= 1
            ? 'bg-danger'
            : usageRatio >= 0.8
              ? 'bg-warning'
              : 'bg-success';
        const useColor =
          usageRatio >= 1
            ? 'text-danger'
            : usageRatio >= 0.8
              ? 'text-warning'
              : 'text-success';

        return (
          <motion.div
            key={license.id}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.04 }}
            className="surface-card rounded-[32px] p-6 space-y-4 border border-border/60"
          >
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-2">
                <div className="text-sm font-semibold text-foreground">{license.customer_name}</div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground font-mono">
                  <span className="bg-muted px-2 py-1 rounded-full">{license.key}</span>
                  <div className="inline-flex items-center gap-1 uppercase tracking-wide">
                    <Store className="h-3.5 w-3.5" />
                    Loja
                  </div>
                  {storeId ? (
                    <button
                      type="button"
                      onClick={() => copyToClipboard(storeId, 'ID da loja copiado para o PDV.')}
                      className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 font-mono text-[11px] text-foreground hover:bg-muted/70 transition-colors"
                    >
                      {storeId}
                      <Copy className="h-3 w-3 text-muted-foreground" />
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-warning">
                      <AlertTriangle className="h-3 w-3" />
                      Sem loja vinculada
                    </span>
                  )}
                </div>
                {license.customer_email && (
                  <div className="text-xs text-muted-foreground flex items-center gap-1">
                    <Mail className="h-3 w-3" />
                    {license.customer_email}
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold shadow-sm border ${
                    license.plan === 'enterprise'
                      ? 'bg-warning/15 text-warning border-warning/40'
                      : license.plan === 'premium'
                        ? 'bg-accent/15 text-accent border-accent/40'
                        : 'bg-primary/10 text-primary border-primary/30'
                  }`}
                  title={`Plano: ${license.plan.toUpperCase()}`}
                >
                  {license.plan === 'enterprise' && <Star className="h-3.5 w-3.5" />}
                  {license.plan.toUpperCase()}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold ${statusInfo.color} border border-border/60`}
                >
                  <StatusIcon className="h-3.5 w-3.5" />
                  {statusInfo.label}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {summarized.map((featureKey) => (
                <span
                  key={featureKey}
                  className="text-xs font-medium bg-muted text-muted-foreground px-2 py-1 rounded-full"
                >
                  {featureLabels[featureKey] || featureKey}
                </span>
              ))}
              {hiddenCount > 0 && (
                <span className="text-xs text-muted-foreground">
                  +{hiddenCount} outros
                </span>
              )}
              {hasDeviation && (
                <span className="inline-flex items-center gap-1 text-[11px] text-warning" title={deviationTitle}>
                  <AlertTriangle className="h-3 w-3" />
                  Configuração personalizada
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
              <div className="rounded-2xl border border-border/40 bg-muted/20 p-3">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Validade</p>
                <p className="text-sm font-semibold text-foreground">De {formatDate(license.valid_from)}</p>
                <p className="text-xs text-muted-foreground">Até {formatDate(license.valid_to)}</p>
              </div>
              <div className="rounded-2xl border border-border/40 bg-muted/20 p-3">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Dispositivos</p>
                <div className="flex items-center gap-2 text-foreground font-semibold">
                  <span className={useColor}>{license.devices_used}/{license.devices_limit}</span>
                </div>
                <div className="mt-1 h-1.5 w-full rounded-full bg-muted">
                  <div
                    className={`h-1.5 rounded-full ${usageColor}`}
                    style={{ width: `${Math.min(usageRatio * 100, 100)}%` }}
                  />
                </div>
              </div>
              <div className="rounded-2xl border border-border/40 bg-muted/20 p-3">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Valor</p>
                <p className="text-sm font-semibold text-foreground">{formatCurrency(license.price || 0)}</p>
                {(license.discount || 0) > 0 && (
                  <span className="text-xs font-medium text-success bg-success/10 px-2 py-0.5 rounded inline-block">
                    -{license.discount}% OFF
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => openFeaturesEditor(license)}
                className="text-accent border-accent/40 hover:bg-accent/10"
                title="Recursos / Plano"
              >
                <Shield className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleDownloadLicense(license)}
                title="Baixar licença"
              >
                <Download className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleRenewLicense(license.id)}
                title="Renovar licença"
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleRevokeLicense(license.id)}
                className="text-danger border-danger/40 hover:bg-danger/10"
                title="Revogar licença"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" title="Mais opções">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => handleDeleteLicense(license.id)} className="text-danger">
                    Excluir
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </motion.div>
        )
      })}
    </div>
  )}
</div>
      {/* Editor de Features */}
      <LicenseFeaturesEditor
        open={editorOpen}
        onOpenChange={setEditorOpen}
        license={selectedLicense ? { id: selectedLicense.id, plan: selectedLicense.plan, features: selectedLicense.features || {} } : null}
        onSaved={handleFeaturesSaved}
      />
    </div>
  );
}
