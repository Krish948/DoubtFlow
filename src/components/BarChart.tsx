import { FC, useRef, useEffect } from 'react';

interface BarItemProps {
  label: string;
  value: number;
  max: number;
  color?: 'primary' | 'accent' | 'success' | 'warning';
}

export const BarItem: FC<BarItemProps> = ({ label, value, max, color = 'primary' }) => {
  const barRef = useRef<HTMLDivElement>(null);
  const percentage = max > 0 ? (value / max) * 100 : 0;
  
  const colorClass = {
    primary: 'bg-primary',
    accent: 'bg-accent',
    success: 'bg-success',
    warning: 'bg-warning',
  }[color];

  useEffect(() => {
    if (barRef.current) {
      barRef.current.style.width = `${percentage}%`;
    }
  }, [percentage]);

  return (
    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
      <span className="truncate text-xs text-muted-foreground sm:flex-1 sm:text-sm">{label}</span>
      <div className="h-5 w-full overflow-hidden rounded bg-muted sm:mx-3 sm:h-6 sm:flex-1">
        <div
          ref={barRef}
          className={`${colorClass} h-full transition-all`}
          data-testid="bar-item"
        />
      </div>
      <span className="w-full text-right text-xs font-medium sm:w-8 sm:text-sm">{value}</span>
    </div>
  );
};

interface ChartDataItem {
  label: string;
  value: number;
}

interface BarChartProps {
  data: ChartDataItem[];
  color?: 'primary' | 'accent' | 'success' | 'warning';
  maxItems?: number;
}

export const BarChart: FC<BarChartProps> = ({ data, color = 'primary', maxItems = 7 }) => {
  const maxValue = Math.max(...data.map(d => d.value));
  
  return (
    <div className="space-y-2">
      {data.slice(0, maxItems).map((item, i) => (
        <BarItem
          key={i}
          label={item.label}
          value={item.value}
          max={maxValue}
          color={color}
        />
      ))}
    </div>
  );
};
