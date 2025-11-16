export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const period = searchParams.get('period') || 'last-30';
    const customStart = searchParams.get('start');
    const customEnd = searchParams.get('end');

    // Calcular datas
    let startDate: Date;
    let endDate = new Date();

    if (period === 'custom' && customStart && customEnd) {
      startDate = new Date(customStart);
      endDate = new Date(customEnd);
    } else {
      switch (period) {
        case 'last-7':
          startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
          break;
        case 'last-30':
          startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
          break;
        case 'last-90':
          startDate = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
          break;
        case 'year':
          startDate = new Date(new Date().getFullYear(), 0, 1);
          break;
        default:
          startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      }
    }

    // Dados mock para desenvolvimento (substituir por consultas reais do Supabase posteriormente)
    const mockData = {
      licensesCount: { count: 147 },
      customersCount: { count: 32 },
      activeLicensesCount: { count: 138 },
      totalRevenue: 45678.90
    };

    // Tentar consultar dados reais ou usar mock em caso de erro
    let kpisData;
    try {
      const [licensesCount, customersCount, activeLicensesCount] = await Promise.all([
        supabaseAdmin.from('licenses').select('id', { count: 'exact' }),
        supabaseAdmin.from('customers').select('id', { count: 'exact' }),
        supabaseAdmin.from('licenses').select('id', { count: 'exact' }).eq('status', 'active')
      ]);

      kpisData = {
        totalLicenses: licensesCount.count || mockData.licensesCount.count,
        newCustomers: customersCount.count || mockData.customersCount.count,
        activeLicenses: activeLicensesCount.count || mockData.activeLicensesCount.count,
        totalRevenue: mockData.totalRevenue
      };
    } catch (error) {
      console.log('Usando dados mock devido a erro na conexão:', error);
      kpisData = {
        totalLicenses: mockData.licensesCount.count,
        newCustomers: mockData.customersCount.count,
        activeLicenses: mockData.activeLicensesCount.count,
        totalRevenue: mockData.totalRevenue
      };
    }

    // 2. Dados mock para charts (substituir por dados reais posteriormente)
    const chartData = [
      { month: 'Jan/24', licencas: 12, receita: 2400 },
      { month: 'Fev/24', licencas: 19, receita: 3800 },
      { month: 'Mar/24', licencas: 15, receita: 3000 },
      { month: 'Abr/24', licencas: 22, receita: 4400 },
      { month: 'Mai/24', licencas: 18, receita: 3600 },
      { month: 'Jun/24', licencas: 25, receita: 5000 },
    ];

    // 3. Dados mock para demonstração
    const plansChart = [
      { name: 'Basic', value: 45, color: '#3b82f6' },
      { name: 'Pro', value: 78, color: '#8b5cf6' },
      { name: 'Enterprise', value: 24, color: '#06b6d4' },
      { name: 'Trial', value: 12, color: '#94a3b8' }
    ];

    const statusChart = [
      { name: 'Active', value: 138 },
      { name: 'Expired', value: 9 },
      { name: 'Pending', value: 3 }
    ];

    const topCustomers = [
      {
        id: '1',
        name: 'TechCorp Solutions',
        email: 'contato@techcorp.com',
        licensesCount: 8,
        activeLicenses: 7,
        totalValue: 7999.20
      },
      {
        id: '2',
        name: 'Comercial Santos',
        email: 'vendas@santos.com.br',
        licensesCount: 5,
        activeLicenses: 5,
        totalValue: 1999.50
      },
      {
        id: '3',
        name: 'Padaria Central',
        email: 'admin@padariacentral.com',
        licensesCount: 3,
        activeLicenses: 3,
        totalValue: 899.70
      }
    ];

    return NextResponse.json({
      kpis: {
        totalRevenue: kpisData.totalRevenue,
        totalLicenses: kpisData.totalLicenses,
        newCustomers: kpisData.newCustomers,
        activeLicenses: kpisData.activeLicenses,
        growth: {
          revenue: 12.5,
          licenses: 18.2,
          customers: 24.1
        }
      },
      charts: {
        monthly: chartData,
        plans: plansChart,
        status: statusChart
      },
      topCustomers,
      period: {
        start: startDate.toISOString(),
        end: endDate.toISOString(),
        label: period
      }
    });

  } catch (error) {
    console.error('Erro ao buscar analytics:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}