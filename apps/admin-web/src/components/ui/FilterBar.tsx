import React from 'react';
import { Search, Filter, Download, RefreshCw } from 'lucide-react';
import { Button } from './button';
import { Input } from './input';
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './select';
import { cn } from '../../lib/utils';

interface FilterOption {
  value: string;
  label: string;
}

interface FilterBarProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  
  statusFilter?: string;
  onStatusChange?: (value: string) => void;
  statusOptions?: FilterOption[];
  statusLabel?: string;
  
  typeFilter?: string;
  onTypeChange?: (value: string) => void;
  typeOptions?: FilterOption[];
  typeLabel?: string;
  
  onRefresh?: () => void;
  onExport?: () => void;
  
  isLoading?: boolean;
  className?: string;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  searchValue,
  onSearchChange,
  searchPlaceholder = "Buscar...",
  
  statusFilter,
  onStatusChange,
  statusOptions,
  statusLabel = "Status",
  
  typeFilter,
  onTypeChange,
  typeOptions,
  typeLabel = "Tipo",
  
  onRefresh,
  onExport,
  
  isLoading = false,
  className,
}) => {
  return (
    <div className={cn("flex flex-col sm:flex-row gap-4 mb-6", className)}>
      {/* Barra de Pesquisa */}
      <div className="relative flex-1">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
        <Input
          type="text"
          placeholder={searchPlaceholder}
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-9"
        />
      </div>

      <div className="flex gap-2">
        {/* Filtro de Status */}
        {statusOptions && onStatusChange && (
          <Select value={statusFilter} onValueChange={onStatusChange}>
            <SelectTrigger className="w-40">
              <Filter className="w-4 h-4 mr-2" />
              <SelectValue placeholder={statusLabel} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos</SelectItem>
              {statusOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {/* Filtro de Tipo */}
        {typeOptions && onTypeChange && (
          <Select value={typeFilter} onValueChange={onTypeChange}>
            <SelectTrigger className="w-40">
              <Filter className="w-4 h-4 mr-2" />
              <SelectValue placeholder={typeLabel} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos</SelectItem>
              {typeOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {/* Botão de Atualizar */}
        {onRefresh && (
          <Button 
            variant="outline" 
            onClick={onRefresh} 
            disabled={isLoading}
            className="flex items-center gap-2"
          >
            <RefreshCw className={cn("w-4 h-4", isLoading && "animate-spin")} />
            Atualizar
          </Button>
        )}

        {/* Botão de Exportar */}
        {onExport && (
          <Button 
            variant="outline" 
            onClick={onExport}
            className="flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            Exportar
          </Button>
        )}
      </div>
    </div>
  );
};