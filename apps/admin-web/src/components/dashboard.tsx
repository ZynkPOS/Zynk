'use client';

import { memo, useCallback } from 'react';
import { motion } from 'framer-motion';
import { 
  BarChart3, 
  Users, 
  Key,
  DollarSign,
  Package,
  Plus,
  Building,
  CheckCircle,
  Download
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer 
} from 'recharts';
import { Button } from '@/components/ui/button';
import { CreateLicenseModal } from '@/components/create-license-modal';
import { KPICard } from '@/components/ui/kpi-card';
import { useDashboardData } from '@/hooks/use-dashboard-data';
import type { DashboardCustomerData, DashboardMonthlyData } from '@/hooks/use-dashboard-data';
import { formatCurrency } from '@pdv/shared';
import type { Formatter } from 'recharts/types/component/DefaultTooltipContent';

const Dashboard = memo(() => {
  const { data, isLoading } = useDashboardData();

  const monthlyData: DashboardMonthlyData[] = data?.charts?.monthly ?? [];
  const topCustomers: DashboardCustomerData[] = data?.topCustomers ?? [];

  const handleExportExcel = useCallback(() => {
    if (!data) return;

    const exportMonthlyData = data.charts?.monthly ?? [];
    const exportTopCustomers = data.topCustomers ?? [];

    // Criar dados para o Excel
    const excelData = [
      ['Relatório ZynkPOS - ' + new Date().toLocaleDateString('pt-BR')],
      [''],
      ['=== RESUMO GERAL ==='],
      ['Total de Licenças', data.kpis?.totalLicenses || 0],
      ['Licenças Ativas', data.kpis?.activeLicenses || 0],
      ['Novos Clientes', data.kpis?.newCustomers || 0],
      ['Receita Total', formatCurrency(data.kpis?.totalRevenue || 0)],
      [''],
      ['=== VENDAS MENSAIS ==='],
      ['Mês', 'Receita'],
      ...exportMonthlyData.map((item) => [item.month, item.revenue]),
      [''],
      ['=== TOP CLIENTES ==='],
      ['Cliente', 'Licenças', 'Valor Total'],
      ...exportTopCustomers.map((customer) => [
        customer.name,
        customer.licensesCount,
        formatCurrency(customer.totalValue)
      ])
    ];

    // Converter para CSV
    const csvContent = excelData.map(row => 
      Array.isArray(row) ? row.join(';') : row
    ).join('\n');

    // Download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `zynkpos-relatorio-${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [data]);

  if (isLoading) {
    return (
      <div className="p-8 min-h-full bg-background">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-muted-foreground">Carregando dados...</p>
          </div>
        </div>
      </div>
    );
  }

  const tooltipFormatter: Formatter<number, string> = (value, _name, _item, _index, _payload) => [
    formatCurrency(value),
    'Vendas'
  ];

  return (
    <div className="space-y-6">
      <motion.section
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="surface-card rounded-[32px] p-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
      >
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            Operação
          </p>
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
            <BarChart3 className="h-8 w-8 text-primary" />
            Dashboard
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Visão geral do sistema de licenciamento
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <CreateLicenseModal>
            <Button className="pill-button bg-primary text-primary-foreground hover:bg-primary/90">
              <Plus className="h-4 w-4 mr-2" />
              Nova Licença
            </Button>
          </CreateLicenseModal>
          <Button variant="outline" className="pill-button border-border/70" onClick={handleExportExcel}>
            <Download className="h-4 w-4 mr-2" />
            Exportar CSV
          </Button>
        </div>
      </motion.section>

      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="grid grid-cols-1 md:grid-cols-3 gap-4"
      >
        <div className="rounded-[28px] border border-border/60 bg-card/90 p-5 space-y-2 shadow-[0_25px_60px_rgba(15,23,42,0.2)]">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Status do Sistema</p>
          <p className="text-lg font-semibold text-foreground">Painel operacional</p>
          <p className="text-sm text-muted-foreground">
            {data?.kpis?.activeLicenses || 0} licenças ativas / {data?.kpis?.totalLicenses || 0} totais.
          </p>
        </div>
        <div className="rounded-[28px] border border-border/60 bg-card/90 p-5 space-y-2 shadow-[0_25px_60px_rgba(15,23,42,0.2)]">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Atualizações OTA</p>
          <p className="text-lg font-semibold text-foreground">Canal estável</p>
          <p className="text-sm text-muted-foreground">
            Publique o build Tauri e atualize <code className="bg-muted px-1 rounded text-[11px]">version.json</code> para liberar.
          </p>
        </div>
        <div className="rounded-[28px] border border-border/60 bg-card/90 p-5 space-y-2 shadow-[0_25px_60px_rgba(15,23,42,0.2)]">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Segurança</p>
          <p className="text-lg font-semibold text-foreground">2FA obrigatório</p>
          <p className="text-sm text-muted-foreground">
            Configure em Configurações &gt; Segurança. Usuários sem 2FA não conseguem acessar.
          </p>
        </div>
      </motion.section>

      {/* Cards de Métricas */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          title="Total de Licenças"
          value={data?.kpis?.totalLicenses || 0}
          icon={Key}
          iconBgColor="bg-primary/15 text-primary"
          delay={0}
        />
        
        <KPICard
          title="Licenças Ativas"
          value={data?.kpis?.activeLicenses || 0}
          icon={CheckCircle}
          iconBgColor="bg-success/15 text-success"
          trend={{
            value: data?.kpis?.licenseGrowthText || '+0% este mês',
            isPositive: (data?.kpis?.growth?.licenses || 0) >= 0
          }}
          delay={0.1}
        />
        
        <KPICard
          title="Novos Clientes"
          value={data?.kpis?.newCustomers || 0}
          icon={Users}
          iconBgColor="bg-warning/15 text-warning"
          delay={0.2}
        />
        
        <KPICard
          title="Receita Total"
          value={formatCurrency(data?.kpis?.totalRevenue || 0)}
          icon={DollarSign}
          iconBgColor="bg-success/15 text-success"
          trend={{
            value: data?.kpis?.revenueGrowthText || '+0% este mês',
            isPositive: (data?.kpis?.growth?.revenue || 0) >= 0
          }}
          delay={0.3}
        />
      </div>

      {/* Grid de Conteúdo */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Gráfico de Vendas */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="surface-card rounded-[32px] p-6"
        >
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-semibold text-card-foreground">Vendas Mensais</h3>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportExcel}
              className="gap-2"
            >
              <Download className="h-4 w-4" />
              Excel
            </Button>
          </div>
          
          <div className="h-64">
            {monthlyData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis 
                    dataKey="month" 
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={12}
                  />
                  <YAxis 
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={12}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                      color: 'hsl(var(--card-foreground))'
                    }}
                    formatter={tooltipFormatter}
                  />
                  <Bar 
                    dataKey="revenue" 
                    fill="hsl(var(--primary))"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center border-2 border-dashed border-border/70 rounded-xl">
                <div className="text-center">
                  <Package className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">Nenhum dado disponível</p>
                </div>
              </div>
            )}
          </div>
        </motion.div>

        {/* Top Customers */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="surface-card rounded-[32px] p-6"
        >
          <h3 className="text-xl font-semibold text-card-foreground mb-6">Top Clientes</h3>
          <div className="space-y-4">
            {topCustomers.length > 0 ? (
              topCustomers.slice(0, 4).map((customer, index) => (
                <motion.div
                  key={customer.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="flex items-center justify-between p-4 rounded-2xl border border-border/60 bg-card/80 hover:border-primary/40 transition-colors shadow-sm"
                >
                  <div className="flex items-center space-x-3">
                    <div className="p-2 bg-primary/15 rounded-xl text-primary">
                      <Building className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="font-medium text-card-foreground">{customer.name}</p>
                      <p className="text-sm text-muted-foreground">{customer.licensesCount} licenças</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-medium text-card-foreground">{formatCurrency(customer.totalValue)}</p>
                    <p className="text-xs text-muted-foreground">{customer.activeLicenses} ativas</p>
                  </div>
                </motion.div>
              ))
            ) : (
              <p className="text-center text-muted-foreground">Nenhum cliente encontrado</p>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
});

Dashboard.displayName = 'Dashboard';

export { Dashboard };
