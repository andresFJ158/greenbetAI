import React from 'react';

interface InputProps {
  type?: 'text' | 'email' | 'password' | 'number' | 'date';
  placeholder?: string;
  value?: string | number;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  disabled?: boolean;
  error?: string;
  focused?: boolean;
  className?: string;
  name?: string;
  required?: boolean;
}

export const Input: React.FC<InputProps> = ({
  type = 'text',
  placeholder,
  value,
  onChange,
  disabled = false,
  error,
  focused = false,
  className = '',
  name,
  required = false,
}) => {
  return (
    <div className={`w-full ${className}`}>
      <input
        name={name}
        required={required}
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        disabled={disabled}
        className={`
          w-full px-3 py-2.5 rounded-sm bg-bg-muted text-text-primary
          border font-body text-sm
          focus:outline-none focus:ring-1 focus:ring-greenbet-primary
          disabled:opacity-50 disabled:cursor-not-allowed
          transition-default placeholder:text-text-tertiary
          ${
            error
              ? 'border-color-danger shadow-[0_0_8px_rgba(255,82,82,0.2)]'
              : focused
              ? 'border-greenbet-primary shadow-[0_0_8px_rgba(0,224,90,0.15)]'
              : 'border-border-default'
          }
        `}
      />
      {error && <p className="text-color-danger text-[11px] mt-1 font-mono uppercase">{error}</p>}
    </div>
  );
};
