import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './button';
import { cn } from '../../lib/utils';

interface Column<T> {
  key: keyof T | string;
  header: string;
  render?: (item: T) => React.ReactNode;
  sortable?: boolean;
  className?: string;
}

interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  isLoading?: boolean;
  emptyMessage?: string;
  className?: string;
  onSort?: (column: keyof T | string) => void;
  sortColumn?: keyof T | string;
  sortDirection?: 'asc' | 'desc';
}

export function DataTable<T extends object>({
  data,
  columns,
  currentPage,
  totalPages,
  onPageChange,
  isLoading = false,
  emptyMessage = "Nenhum dado encontrado",
  className,
  onSort,
  sortColumn,
  sortDirection,
}: DataTableProps<T>) {
  const handleSort = (column: Column<T>) => {
    if (column.sortable && onSort) {
      onSort(column.key);
    }
  };

  const renderCell = (item: T, column: Column<T>): React.ReactNode => {
    if (column.render) {
      return column.render(item);
    }

    const value = item[column.key as keyof T];
    if (value === null || value === undefined) {
      return '-';
    }

    if (React.isValidElement(value)) {
      return value;
    }

    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      return value as React.ReactNode;
    }

    if (value instanceof Date) {
      return value.toLocaleString();
    }

    try {
      return JSON.stringify(value);
    } catch {
      return '-';
    }
  };

  if (isLoading) {
    return (
      <div className={cn("border rounded-lg", className)}>
        <div className="p-8 text-center text-muted-foreground">
          <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full mx-auto mb-2"></div>
          Carregando...
        </div>
      </div>
    );
  }

  return (
    <div className={cn("space-y-4", className)}>
      {/* Tabela */}
      <div className="border rounded-lg overflow-hidden">
        <table className="w-full">
          <thead className="bg-muted/50">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key.toString()}
                  className={cn(
                    "px-4 py-3 text-left text-sm font-medium text-muted-foreground",
                    column.sortable && "cursor-pointer hover:text-foreground",
                    column.className
                  )}
                  onClick={() => handleSort(column)}
                >
                  <div className="flex items-center gap-2">
                    {column.header}
                    {column.sortable && sortColumn === column.key && (
                      <div className="flex flex-col">
                        <ChevronRight 
                          className={cn(
                            "w-3 h-3 rotate-[-90deg]",
                            sortDirection === 'asc' ? 'text-primary' : 'text-muted-foreground'
                          )}
                        />
                        <ChevronRight 
                          className={cn(
                            "w-3 h-3 rotate-90",
                            sortDirection === 'desc' ? 'text-primary' : 'text-muted-foreground'
                          )}
                        />
                      </div>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.length === 0 ? (
              <tr>
                <td 
                  colSpan={columns.length}
                  className="px-4 py-8 text-center text-muted-foreground"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              data.map((item, index) => (
                <tr 
                  key={index}
                  className="border-t hover:bg-muted/25 transition-colors"
                >
                  {columns.map((column) => (
                    <td 
                      key={column.key.toString()}
                      className={cn(
                        "px-4 py-3 text-sm",
                        column.className
                      )}
                    >
                      {renderCell(item, column)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Paginação */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <div className="text-sm text-muted-foreground">
            Página {currentPage} de {totalPages}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onPageChange(currentPage - 1)}
              disabled={currentPage <= 1}
            >
              <ChevronLeft className="w-4 h-4" />
              Anterior
            </Button>
            
            {/* Números das páginas */}
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              let pageNum;
              if (totalPages <= 5) {
                pageNum = i + 1;
              } else if (currentPage <= 3) {
                pageNum = i + 1;
              } else if (currentPage >= totalPages - 2) {
                pageNum = totalPages - 4 + i;
              } else {
                pageNum = currentPage - 2 + i;
              }

              return (
                <Button
                  key={pageNum}
                  variant={currentPage === pageNum ? "default" : "outline"}
                  size="sm"
                  onClick={() => onPageChange(pageNum)}
                >
                  {pageNum}
                </Button>
              );
            })}

            <Button
              variant="outline"
              size="sm"
              onClick={() => onPageChange(currentPage + 1)}
              disabled={currentPage >= totalPages}
            >
              Próxima
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}