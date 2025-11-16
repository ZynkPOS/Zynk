import { useState, useMemo, useCallback } from 'react';

export interface FilterConfig {
  search?: {
    fields: string[];
    placeholder?: string;
  };
  status?: {
    options: Array<{ value: string; label: string }>;
    defaultValue?: string;
  };
  category?: {
    options: Array<{ value: string; label: string }>;
    defaultValue?: string;
  };
  dateRange?: {
    enabled: boolean;
  };
}

type FilterableItem = {
  status?: string;
  category?: string;
  plan?: string;
  type?: string;
  created_at?: string | Date;
  date?: string | Date;
  timestamp?: string | Date;
  [key: string]: unknown;
};

export const useFilters = <T extends FilterableItem>(
  data: T[],
  config: FilterConfig
) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState(config.status?.defaultValue || 'all');
  const [categoryFilter, setCategoryFilter] = useState(config.category?.defaultValue || 'all');
  const [dateRange, setDateRange] = useState<{
    from?: Date;
    to?: Date;
  }>({});

  // Função de busca otimizada
  const searchItems = useCallback((items: T[], term: string) => {
    if (!term || !config.search) return items;
    
    const normalizedTerm = term.toLowerCase();
    return items.filter(item => 
      config.search!.fields.some(field => {
        const value = item[field];
        if (value === null || value === undefined) {
          return false;
        }

        let comparable = '';
        if (typeof value === 'string') {
          comparable = value;
        } else if (typeof value === 'number' || typeof value === 'boolean') {
          comparable = String(value);
        } else if (value instanceof Date) {
          comparable = value.toISOString();
        } else {
          try {
            comparable = JSON.stringify(value);
          } catch {
            return false;
          }
        }

        return comparable.toLowerCase().includes(normalizedTerm);
      })
    );
  }, [config.search]);

  // Função de filtro por status
  const filterByStatus = useCallback((items: T[], status: string) => {
    if (status === 'all') return items;
    return items.filter(item => item.status === status);
  }, []);

  // Função de filtro por categoria
  const filterByCategory = useCallback((items: T[], category: string) => {
    if (category === 'all') return items;
    return items.filter(item => 
      item.category === category || 
      item.plan === category ||
      item.type === category
    );
  }, []);

  // Função de filtro por data
  const filterByDateRange = useCallback((items: T[], range: { from?: Date; to?: Date }) => {
    if (!range.from && !range.to) return items;
    
    return items.filter(item => {
      const rawDate = item.created_at ?? item.date ?? item.timestamp;
      if (!rawDate) return true;

      const itemDate = rawDate instanceof Date ? rawDate : new Date(rawDate);
      if (Number.isNaN(itemDate.getTime())) return true;
      
      if (range.from && itemDate < range.from) return false;
      if (range.to && itemDate > range.to) return false;
      
      return true;
    });
  }, []);

  // Dados filtrados memoizados
  const filteredData = useMemo(() => {
    let result = [...data];

    // Aplicar busca
    if (config.search) {
      result = searchItems(result, searchTerm);
    }

    // Aplicar filtro de status
    if (config.status) {
      result = filterByStatus(result, statusFilter);
    }

    // Aplicar filtro de categoria
    if (config.category) {
      result = filterByCategory(result, categoryFilter);
    }

    // Aplicar filtro de data
    if (config.dateRange?.enabled) {
      result = filterByDateRange(result, dateRange);
    }

    return result;
  }, [
    data,
    searchTerm,
    statusFilter,
    categoryFilter,
    dateRange,
    searchItems,
    filterByStatus,
    filterByCategory,
    filterByDateRange,
    config
  ]);

  // Estatísticas dos filtros
  const filterStats = useMemo(() => ({
    total: data.length,
    filtered: filteredData.length,
    hasActiveFilters: searchTerm !== '' || statusFilter !== 'all' || categoryFilter !== 'all' || dateRange.from || dateRange.to
  }), [data.length, filteredData.length, searchTerm, statusFilter, categoryFilter, dateRange]);

  // Função para limpar todos os filtros
  const clearFilters = useCallback(() => {
    setSearchTerm('');
    setStatusFilter(config.status?.defaultValue || 'all');
    setCategoryFilter(config.category?.defaultValue || 'all');
    setDateRange({});
  }, [config.status?.defaultValue, config.category?.defaultValue]);

  return {
    // Dados filtrados
    filteredData,
    filterStats,
    
    // Estados dos filtros
    searchTerm,
    statusFilter,
    categoryFilter,
    dateRange,
    
    // Setters
    setSearchTerm,
    setStatusFilter,
    setCategoryFilter,
    setDateRange,
    
    // Utilitários
    clearFilters,
    
    // Configuração
    config
  };
};