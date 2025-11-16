'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Download,
  DollarSign,
  Key,
  Users,
  Activity,
  Filter,
  FileText,
  PieChart,
  LineChart,
  Loader2,
  Crown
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
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart as RechartsPieChart,
  Cell,
  Pie,
  Area,
  AreaChart
} from 'recharts';
import { formatCurrency } from '@pdv/shared';
import { useToast } from '@/hooks/use-toast';

interface AnalyticsData {
  kpis: {
    totalRevenue: number;
    totalLicenses: number;
    newCustomers: number;
    activeLicenses: number;
    growth: {
      revenue: number;
      licenses: number;
      customers: number;
    };
  };
  charts: {
    monthly: Array<{ month: string; licencas: number; receita: number }>;
    plans: Array<{ name: string; value: number; color: string }>;
    status: Array<{ name: string; value: number }>;
  };
  topCustomers: Array<{
    id: string;
    name: string;
    email: string;
    licensesCount: number;
    activeLicenses: number;
    totalValue: number;
  }>;
  period: {
    start: string;
    end: string;
    label: string;
  };
}

export function ReportsPage() {
  const [dateRange, setDateRange] = useState('last-30');
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const { toast } = useToast();

  const fetchAnalytics = useCallback(async (period: string, startDate?: string, endDate?: string) => {
    setIsLoading(true);
    try {
      let url = `/api/analytics?period=${period}`;
      if (period === 'custom' && startDate && endDate) {
        url += `&start=${startDate}&end=${endDate}`;
      }
      
      const response = await fetch(url);
      if (!response.ok) throw new Error('Erro ao carregar analytics');
      
      const analyticsData = (await response.json()) as AnalyticsData;
      setData(analyticsData);
    } catch (error) {
      console.error('Erro ao carregar analytics:', error);
      toast({
        title: 'Erro ao carregar dados',
        description: 'Não foi possível carregar os relatórios',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchAnalytics(dateRange);
  }, [dateRange, fetchAnalytics]);

  const handleExportPDF = () => {
    // Implementar exportação para PDF
    toast({
      title: 'Exportação em desenvolvimento',
      description: 'A funcionalidade de exportação PDF será implementada em breve.',
    });
  };

  const handleApplyFilters = () => {
    // Se datas customizadas foram definidas, usar o período customizado
    if (customStartDate && customEndDate) {
      fetchAnalytics('custom', customStartDate, customEndDate);
    } else {
      fetchAnalytics(dateRange);
    }
    
    toast({
      title: 'Filtros aplicados',
      description: 'Os dados foram atualizados com base nos filtros selecionados.',
    });
  };

  const handleExportPDV = () => {
    if (!data) return;

    // Criar dados formatados para PDV
    const pdvData = {
      relatorio: `ZynkPOS - Relatório PDV - ${new Date().toLocaleDateString('pt-BR')}`,
      periodo: {
        inicio: data.period?.start || '',
        fim: data.period?.end || '',
        filtro: dateRange
      },
      resumo: {
        receita_total: data.kpis?.totalRevenue || 0,
        total_licencas: data.kpis?.totalLicenses || 0,
        licencas_ativas: data.kpis?.activeLicenses || 0,
        novos_clientes: data.kpis?.newCustomers || 0,
        crescimento_receita: data.kpis?.growth?.revenue || 0,
        crescimento_licencas: data.kpis?.growth?.licenses || 0
      },
      vendas_mensais: data.charts?.monthly || [],
      licencas_por_plano: data.charts?.plans || [],
      top_clientes: data.topCustomers || [],
      exportado_em: new Date().toISOString()
    };

    // Converter para JSON formatado
    const jsonContent = JSON.stringify(pdvData, null, 2);

    // Download
    const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `zynkpos-pdv-relatorio-${new Date().toISOString().split('T')[0]}.json`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({
      title: 'Relatório PDV exportado',
      description: 'Arquivo JSON baixado com sucesso.',
    });
  };

  if (isLoading) {
    return (
      <div className="surface-card rounded-[32px] p-12 min-h-[60vh] flex items-center justify-center text-center">
        <div>
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
          <p className="text-muted-foreground">Carregando relatórios...</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="surface-card rounded-[32px] p-12 min-h-[60vh] flex items-center justify-center text-center">
        <div>
          <FileText className="h-8 w-8 mx-auto mb-4 text-muted-foreground" />
          <p className="text-muted-foreground">Nenhum dado disponível</p>
        </div>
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
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
            <BarChart3 className="h-8 w-8 text-primary" />
            Relatórios
          </h1>
          <p className="text-muted-foreground mt-1">
            Análises e insights do sistema de licenciamento
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => setShowFilters(!showFilters)} className="pill-button">
            <Filter className="h-4 w-4 mr-2" />
            {showFilters ? 'Ocultar filtros' : 'Mostrar filtros'}
          </Button>
          <Button
            onClick={handleExportPDF}
            className="pill-button bg-primary text-primary-foreground hover:bg-primary/90"
          >
            <Download className="h-4 w-4 mr-2" />
            Exportar PDF
          </Button>
          <Button
            onClick={handleExportPDV}
            className="pill-button bg-success text-success-foreground hover:bg-success/90"
          >
            <FileText className="h-4 w-4 mr-2" />
            Exportar PDV
          </Button>
        </div>
      </motion.section>

      {/* Filtros */}
      {showFilters && (
      <motion.section
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="surface-card rounded-[28px] p-6"
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="space-y-2">
            <Label>Período</Label>
            <Select value={dateRange} onValueChange={setDateRange}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="last-7">Últimos 7 dias</SelectItem>
                <SelectItem value="last-30">Últimos 30 dias</SelectItem>
                <SelectItem value="last-90">Últimos 90 dias</SelectItem>
                <SelectItem value="year">Este ano</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <div className="space-y-2">
            <Label>Data Início</Label>
            <Input
              className="input-shell"
              type="date" 
              value={customStartDate || (data.period.start ? new Date(data.period.start).toISOString().split('T')[0] : '')}
              onChange={(e) => setCustomStartDate(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label>Data Fim</Label>
            <Input
              className="input-shell"
              type="date" 
              value={customEndDate || (data.period.end ? new Date(data.period.end).toISOString().split('T')[0] : '')}
              onChange={(e) => setCustomEndDate(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label>Status</Label>
            <Select defaultValue="all">
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="active">Ativas</SelectItem>
                <SelectItem value="expired">Expiradas</SelectItem>
                <SelectItem value="suspended">Suspensas</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        
        <div className="flex justify-end mt-4">
          <Button onClick={handleApplyFilters} className="pill-button bg-primary text-primary-foreground hover:bg-primary/90">
            Aplicar Filtros
          </Button>
        </div>
      </motion.section>
      )}

      {/* KPIs Resumo */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="surface-card rounded-[24px] border border-border/60 p-6"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Receita Total</p>
              <p className="text-2xl font-bold text-card-foreground">
                {formatCurrency(data.kpis.totalRevenue)}
              </p>
              <div className="flex items-center mt-2">
                {data.kpis.growth.revenue >= 0 ? (
                  <>
                    <TrendingUp className="h-4 w-4 text-success mr-1" />
                    <span className="text-sm text-success font-medium">+{data.kpis.growth.revenue}%</span>
                  </>
                ) : (
                  <>
                    <TrendingDown className="h-4 w-4 text-danger mr-1" />
                    <span className="text-sm text-danger font-medium">{data.kpis.growth.revenue}%</span>
                  </>
                )}
              </div>
            </div>
            <div className="p-3 bg-success/15 rounded-2xl text-success">
              <DollarSign className="h-6 w-6" />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="surface-card rounded-[24px] border border-border/60 p-6"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Licenças Vendidas</p>
              <p className="text-2xl font-bold text-card-foreground">{data.kpis.totalLicenses}</p>
              <div className="flex items-center mt-2">
                {data.kpis.growth.licenses >= 0 ? (
                  <>
                    <TrendingUp className="h-4 w-4 text-primary mr-1" />
                    <span className="text-sm text-primary font-medium">+{data.kpis.growth.licenses}%</span>
                  </>
                ) : (
                  <>
                    <TrendingDown className="h-4 w-4 text-danger mr-1" />
                    <span className="text-sm text-danger font-medium">{data.kpis.growth.licenses}%</span>
                  </>
                )}
              </div>
            </div>
            <div className="p-3 bg-primary/15 rounded-2xl text-primary">
              <Key className="h-6 w-6" />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="surface-card rounded-[24px] border border-border/60 p-6"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Licenças Ativas</p>
              <p className="text-2xl font-bold text-card-foreground">{data.kpis.activeLicenses}</p>
              <p className="text-sm text-muted-foreground">
                {((data.kpis.activeLicenses / Math.max(data.kpis.totalLicenses, 1)) * 100).toFixed(1)}% do total
              </p>
            </div>
            <div className="p-3 bg-accent/15 rounded-2xl text-accent">
              <Activity className="h-6 w-6" />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="surface-card rounded-[24px] border border-border/60 p-6"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Novos Clientes</p>
              <p className="text-2xl font-bold text-card-foreground">{data.kpis.newCustomers}</p>
              <div className="flex items-center mt-2">
                {data.kpis.growth.customers >= 0 ? (
                  <>
                    <TrendingUp className="h-4 w-4 text-warning mr-1" />
                    <span className="text-sm text-warning font-medium">+{data.kpis.growth.customers}%</span>
                  </>
                ) : (
                  <>
                    <TrendingDown className="h-4 w-4 text-danger mr-1" />
                    <span className="text-sm text-danger font-medium">{data.kpis.growth.customers}%</span>
                  </>
                )}
              </div>
            </div>
            <div className="p-3 bg-warning/15 rounded-2xl text-warning">
              <Users className="h-6 w-6" />
            </div>
          </div>
        </motion.div>
      </section>

      {/* Gráficos */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Licenças por Mês */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="surface-card rounded-[28px] border border-border/60 p-6"
        >
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-semibold text-card-foreground">Licenças por Mês</h3>
            <LineChart className="h-5 w-5 text-muted-foreground" />
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={data.charts.monthly}>
              <defs>
                <linearGradient id="colorLicencas" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" />
              <YAxis stroke="hsl(var(--muted-foreground))" />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: 'hsl(var(--card))', 
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px'
                }}
              />
              <Area 
                type="monotone" 
                dataKey="licencas" 
                stroke="hsl(var(--primary))" 
                fillOpacity={1} 
                fill="url(#colorLicencas)" 
              />
            </AreaChart>
          </ResponsiveContainer>
        </motion.div>

        {/* Planos de Licença */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="surface-card rounded-[28px] border border-border/60 p-6"
        >
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-semibold text-card-foreground">Distribuição de Planos</h3>
            <PieChart className="h-5 w-5 text-muted-foreground" />
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <RechartsPieChart>
              <Pie
                data={data.charts.plans}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, value }) => `${name}: ${value}`}
                outerRadius={80}
                fill="hsl(var(--primary))"
                dataKey="value"
              >
                {data.charts.plans.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: 'hsl(var(--card))', 
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                  color: 'hsl(var(--card-foreground))'
                }}
              />
            </RechartsPieChart>
          </ResponsiveContainer>
        </motion.div>
      </section>

      {/* Receita Mensal */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="surface-card rounded-[28px] border border-border/60 p-6"
      >
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-xl font-semibold text-card-foreground">Receita Mensal</h3>
          <BarChart3 className="h-5 w-5 text-muted-foreground" />
        </div>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={data.charts.monthly}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" />
            <YAxis stroke="hsl(var(--muted-foreground))" />
            <Tooltip 
              contentStyle={{ 
                backgroundColor: 'hsl(var(--card))', 
                border: '1px solid hsl(var(--border))',
                borderRadius: '8px'
              }}
              formatter={(value) => [formatCurrency(Number(value)), 'Receita']}
            />
            <Bar dataKey="receita" fill="hsl(var(--success))" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </motion.div>

      {/* Top Clientes */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="surface-card rounded-[28px] border border-border/60 p-6"
      >
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-xl font-semibold text-card-foreground">Top 5 Clientes</h3>
          <Crown className="h-5 w-5 text-muted-foreground" />
        </div>
        <div className="space-y-4">
          {data.topCustomers.map((customer, index) => (
            <div key={customer.id} className="flex items-center justify-between p-4 rounded-xl bg-muted/50">
              <div className="flex items-center space-x-4">
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/15 text-primary font-semibold text-sm">
                  {index + 1}
                </div>
                <div>
                  <p className="font-medium text-card-foreground">{customer.name}</p>
                  <p className="text-sm text-muted-foreground">{customer.email}</p>
                  <div className="flex items-center gap-4 mt-1">
                    <span className="text-xs text-muted-foreground">
                      {customer.licensesCount} licenças
                    </span>
                    <span className="text-xs text-success">
                      {customer.activeLicenses} ativas
                    </span>
                  </div>
                </div>
              </div>
              <div className="text-right">
                <p className="font-semibold text-card-foreground">
                  {formatCurrency(customer.totalValue)}
                </p>
                <p className="text-sm text-muted-foreground">valor total</p>
              </div>
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
