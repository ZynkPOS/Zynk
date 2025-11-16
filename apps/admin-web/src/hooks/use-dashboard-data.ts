import { useState, useEffect, useMemo } from 'react';
import logger from '@/lib/logger';

export interface DashboardMonthlyData {
  month: string;
  revenue: number;
}

export interface DashboardCustomerData {
  id: string;
  name: string;
  licensesCount: number;
  totalValue: number;
  activeLicenses: number;
}

export interface DashboardData {
  kpis: {
    totalLicenses: number;
    activeLicenses: number;
    newCustomers: number;
    totalRevenue: number;
    growth: {
      licenses: number;
      revenue: number;
    };
  };
  charts: {
    monthly: DashboardMonthlyData[];
  };
  topCustomers: DashboardCustomerData[];
}

export interface DashboardViewData extends DashboardData {
  kpis: DashboardData['kpis'] & {
    licenseGrowthText: string;
    revenueGrowthText: string;
    activeRate: number;
  };
}

export const useDashboardData = () => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let isMounted = true;
    
    const fetchData = async () => {
      try {
        setIsLoading(true);
        setError(null);
        
        const response = await fetch('/api/analytics', {
          credentials: 'include',
          headers: {
            'Cache-Control': 'no-cache'
          }
        });
        
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const analyticsData = await response.json();
        
        if (isMounted) {
          setData(analyticsData);
        }
      } catch (error) {
        logger.error('Erro ao carregar dados do dashboard', undefined, error as Error);
        
        if (isMounted) {
          setError(error as Error);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchData();
    
    // Cleanup
    return () => {
      isMounted = false;
    };
  }, []);

  // Memoizar cálculos derivados
  const derivedData = useMemo<DashboardViewData | null>(() => {
    if (!data) return null;

    return {
      ...data,
      kpis: {
        ...data.kpis,
        // Calcular percentuais de crescimento
        licenseGrowthText: data.kpis.growth.licenses > 0 
          ? `+${data.kpis.growth.licenses}%` 
          : `${data.kpis.growth.licenses}%`,
        revenueGrowthText: data.kpis.growth.revenue > 0 
          ? `+${data.kpis.growth.revenue}%` 
          : `${data.kpis.growth.revenue}%`,
        // Calcular taxa de conversão
        activeRate: data.kpis.totalLicenses > 0 
          ? Math.round((data.kpis.activeLicenses / data.kpis.totalLicenses) * 100)
          : 0
      }
    };
  }, [data]);

  return {
    data: derivedData,
    isLoading,
    error,
    refetch: () => {
      setData(null);
      setIsLoading(true);
      setError(null);
      // O useEffect irá executar novamente
    }
  };
};