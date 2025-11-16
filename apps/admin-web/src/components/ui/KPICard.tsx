import React from 'react';
import { LucideIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from './card';
import { Badge } from './badge';
import { cn, formatCurrency } from '../../lib/utils';

interface KPICardProps {
  title: string;
  value: string | number;
  description?: string;
  icon?: LucideIcon;
  iconClassName?: string;
  trend?: {
    value: number;
    isPositive: boolean;
    period: string;
  };
  variant?: 'default' | 'primary' | 'success' | 'warning' | 'danger';
  format?: 'currency' | 'number' | 'percentage' | 'text';
  className?: string;
}

const variantStyles = {
  default: 'border-border bg-card',
  primary: 'border-primary/40 bg-primary/10',
  success: 'border-success/40 bg-success/10',
  warning: 'border-warning/40 bg-warning/10',
  danger: 'border-danger/40 bg-danger/10',
};

const iconStyles = {
  default: 'text-muted-foreground',
  primary: 'text-primary',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
};

export const KPICard: React.FC<KPICardProps> = ({
  title,
  value,
  description,
  icon: Icon,
  iconClassName,
  trend,
  variant = 'default',
  format = 'text',
  className,
}) => {
  const formatValue = (val: string | number): string => {
    if (typeof val === 'string') return val;
    
    switch (format) {
      case 'currency':
        return formatCurrency(val);
      case 'percentage':
        return `${val}%`;
      case 'number':
        return val.toLocaleString('pt-BR');
      default:
        return val.toString();
    }
  };

  const getTrendColor = (isPositive: boolean, currentVariant: string): string => {
    if (currentVariant === 'danger') {
      return isPositive ? 'text-danger' : 'text-success';
    }
    return isPositive ? 'text-success' : 'text-danger';
  };

  return (
    <Card className={cn(variantStyles[variant], className)}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        {Icon && (
          <Icon 
            className={cn(
              "h-4 w-4", 
              iconClassName || iconStyles[variant]
            )} 
          />
        )}
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">
          {formatValue(value)}
        </div>
        
        <div className="flex items-center gap-2 mt-1">
          {description && (
            <p className="text-xs text-muted-foreground">
              {description}
            </p>
          )}
          
          {trend && (
            <Badge 
              variant="secondary" 
              className={cn(
                "text-xs",
                getTrendColor(trend.isPositive, variant)
              )}
            >
              {trend.isPositive ? '+' : ''}
              {trend.value}% {trend.period}
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
