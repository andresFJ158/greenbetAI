import React from 'react';

interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  glow?: boolean;
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
  type?: 'button' | 'submit' | 'reset';
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  glow = true,
  children,
  onClick,
  className = '',
  type = 'button',
}) => {
  const baseClasses = `
    font-body font-500 rounded-sm transition-default
    focus:outline-none focus:ring-2 focus:ring-greenbet-primary focus:ring-opacity-50
    disabled:opacity-40 disabled:cursor-not-allowed
    uppercase tracking-wider inline-flex items-center justify-center
  `;

  const variants = {
    primary: `
      bg-greenbet-primary text-black font-bold
      hover:bg-greenbet-secondary
      ${glow ? 'glow-primary glow-hover' : ''}
    `,
    secondary: `
      bg-bg-elevated text-greenbet-primary border border-greenbet-primary
      hover:bg-bg-muted hover:shadow-md
    `,
    danger: `
      bg-color-danger text-white font-bold
      hover:bg-[#ff3838]
    `,
    ghost: `
      text-greenbet-primary border border-greenbet-primary
      hover:bg-success-dim
    `,
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-[11px]',
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-6 py-3 text-base',
  };

  return (
    <button
      type={type}
      className={`${baseClasses} ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || loading}
      onClick={onClick}
    >
      {loading ? (
        <span className="flex items-center gap-2">
          <div className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
          Cargando...
        </span>
      ) : (
        children
      )}
    </button>
  );
};
