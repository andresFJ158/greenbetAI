import React from 'react';

interface CardProps {
  elevated?: boolean;
  hover?: boolean;
  glowBorder?: boolean;
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}

export const Card: React.FC<CardProps> = ({
  elevated = false,
  hover = false,
  glowBorder = false,
  children,
  className = '',
  onClick,
}) => {
  return (
    <div
      onClick={onClick}
      className={`
        bg-bg-surface border rounded-sm p-4 transition-default
        ${glowBorder ? 'border-greenbet-primary shadow-[0_0_12px_rgba(0,224,90,0.15)]' : 'border-border-default'}
        ${elevated ? 'bg-bg-elevated' : ''}
        ${hover ? 'hover:border-greenbet-primary hover:shadow-[0_0_20px_rgba(0,224,90,0.2)] cursor-pointer' : ''}
        ${className}
      `}
    >
      {children}
    </div>
  );
};
