import { memo } from 'react';
import { motion } from 'framer-motion';
import { LucideIcon } from 'lucide-react';

interface KPICardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  iconBgColor: string;
  trend?: {
    value: string;
    isPositive: boolean;
  };
  delay?: number;
}

export const KPICard = memo(({ 
  title, 
  value, 
  icon: Icon, 
  iconBgColor, 
  trend,
  delay = 0 
}: KPICardProps) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className="rounded-[28px] border border-border/60 bg-card/90 backdrop-blur px-6 py-5 shadow-[0_25px_60px_rgba(15,23,42,0.20)]"
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <p className={`text-2xl font-bold ${trend?.isPositive === false ? 'text-danger' : 'text-card-foreground'}`}>
            {value}
          </p>
          {trend && (
            <p className={`text-xs flex items-center mt-1 ${trend.isPositive ? 'text-success' : 'text-danger'}`}>
              {trend.value}
            </p>
          )}
        </div>
        <div className={`rounded-2xl border border-border/60 bg-card/80 p-3 ${iconBgColor}`}>
          <Icon className="h-6 w-6" />
        </div>
      </div>
    </motion.div>
  );
});

KPICard.displayName = 'KPICard';
