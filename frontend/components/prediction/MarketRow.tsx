import React from 'react';

interface MarketRowProps {
  label: string;
  probability: number;
  confidence?: 'high' | 'medium' | 'low';
  color?: 'success' | 'warning' | 'info';
}

export const MarketRow: React.FC<MarketRowProps> = ({
  label,
  probability,
  confidence = 'medium',
  color = 'success',
}) => {
  const colorClasses = {
    success: 'bg-greenbet-primary',
    warning: 'bg-color-warning',
    info: 'bg-color-info',
  };

  const confidenceDisplay = {
    high: { label: 'ALTA', className: 'bg-greenbet-primary/10 border border-greenbet-primary/30 text-greenbet-primary' },
    medium: { label: 'MEDIA', className: 'bg-color-warning/10 border border-color-warning/30 text-color-warning' },
    low: { label: 'BAJA', className: 'bg-color-danger/10 border border-color-danger/30 text-color-danger' },
  };

  const conf = confidenceDisplay[confidence];
  const percent = (probability * 100).toFixed(0);

  return (
    <div className="grid grid-cols-[180px_1fr_60px] gap-4 items-center px-4 py-3 rounded-sm bg-bg-surface border border-border-default hover:border-greenbet-primary/40 transition-all duration-300 group">
      {/* Label */}
      <div className="flex flex-col gap-1">
        <span className="text-[11px] font-display font-bold text-text-primary tracking-wide uppercase">
          {label}
        </span>
        <span className={`w-fit inline-block text-[9px] px-1.5 py-0.5 rounded-xs font-mono font-bold tracking-tighter ${conf.className}`}>
          {conf.label}
        </span>
      </div>

      {/* Barra de progreso */}
      <div className="h-1.5 bg-bg-muted rounded-full overflow-hidden relative">
        <div
          className={`h-full rounded-full transition-all duration-1000 ease-out ${colorClasses[color]}`}
          style={{
            width: `${probability * 100}%`,
            boxShadow: probability > 0.6 ? `0 0 10px ${
              color === 'success'
                ? 'rgba(0, 224, 90, 0.4)'
                : color === 'warning'
                ? 'rgba(255, 179, 0, 0.3)'
                : 'rgba(0, 224, 255, 0.3)'
            }` : 'none',
          }}
        />
      </div>

      {/* Porcentaje */}
      <div
        className={`font-mono text-sm font-bold text-right tracking-tighter ${
          color === 'success'
            ? 'text-greenbet-primary'
            : color === 'warning'
            ? 'text-color-warning'
            : 'text-color-info'
        }`}
      >
        {percent}%
      </div>
    </div>
  );
};
