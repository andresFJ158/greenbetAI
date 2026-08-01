import React from 'react';

interface BadgeProps {
  label: string;
  variant?: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  size?: 'sm' | 'md';
  glow?: boolean;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  label,
  variant = 'success',
  size = 'sm',
  glow = false,
  className = '',
}) => {
  const variants = {
    success: 'bg-success-dim border border-greenbet-primary text-greenbet-primary',
    warning: 'bg-warning-dim border border-color-warning text-color-warning',
    danger: 'bg-danger-dim border border-color-danger text-color-danger',
    info: 'bg-info-dim border border-color-info text-color-info',
    neutral: 'bg-bg-muted border border-border-default text-text-tertiary',
  };

  const sizes = {
    sm: 'px-2 py-0.5 text-[10px] font-mono',
    md: 'px-3 py-1 text-xs font-mono',
  };

  return (
    <span
      className={`
        inline-block rounded-sm font-600 uppercase tracking-tight
        ${variants[variant]} ${sizes[size]}
        ${glow && variant === 'success' ? 'shadow-[0_0_8px_rgba(0,224,90,0.4)]' : ''}
        ${className}
      `}
    >
      {label}
    </span>
  );
};
