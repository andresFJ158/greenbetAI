import React from 'react';
import Image from 'next/image';

interface LogoProps {
  variant?: 'full' | 'mark';
  size?: 'sm' | 'md' | 'lg';
  glow?: boolean;
  className?: string;
}

export const Logo: React.FC<LogoProps> = ({
  variant = 'full',
  size = 'md',
  glow = true,
  className = ''
}) => {
  const sizes = {
    sm: variant === 'full' ? { w: 140, h: 32 } : { w: 28, h: 28 },
    md: variant === 'full' ? { w: 200, h: 48 } : { w: 48, h: 48 },
    lg: variant === 'full' ? { w: 300, h: 72 } : { w: 80, h: 80 },
  };

  const s = sizes[size];
  const src = variant === 'full' ? '/logo_full.png' : '/logo_mark.png';

  return (
    <div className={`flex items-center ${className}`}>
      <div className="relative">
        <Image
          src={src}
          alt="GreenBet.AI Logo"
          width={s.w}
          height={s.h}
          priority
          className={`
            object-contain 
            transition-all duration-300
            ${glow ? 'drop-shadow-[0_0_10px_rgba(0,224,90,0.5)]' : ''}
          `}
          style={{ width: 'auto', height: 'auto' }}
        />
      </div>
    </div>
  );
};