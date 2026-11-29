import React, { useState } from 'react';

interface CountryFlagProps {
  countryCode?: string;
  fallbackEmoji?: string;
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

/**
 * Componente universal de banderas nacionales para PC y Móviles.
 * Resuelve el problema de Windows donde las banderas se muestran como texto (ej: "MX", "US", "CO")
 * renderizando imágenes oficiales de alta resolución con esquinas suaves y borde nítido.
 */
export const CountryFlag: React.FC<CountryFlagProps> = ({
  countryCode = 'US',
  fallbackEmoji = '',
  className = '',
  size = 'md',
}) => {
  const [hasError, setHasError] = useState(false);
  const cleanCode = (countryCode || 'US').toLowerCase().trim();

  // Dimensiones según tamaño
  const sizeClasses = {
    xs: 'w-3.5 h-2.5 min-w-[14px]',
    sm: 'w-4.5 h-3 min-w-[18px]',
    md: 'w-5.5 h-4 min-w-[22px]',
    lg: 'w-7 h-5 min-w-[28px]',
    xl: 'w-9 h-6.5 min-w-[36px]',
  }[size];

  // Si no hay código válido o dio error, mostrar fallback
  if (!hasError && cleanCode && cleanCode !== 'gl' && cleanCode !== 'ot' && cleanCode !== 'other') {
    return (
      <img
        src={`https://flagcdn.com/w40/${cleanCode}.png`}
        srcSet={`https://flagcdn.com/w80/${cleanCode}.png 2x`}
        alt={countryCode.toUpperCase()}
        title={countryCode.toUpperCase()}
        loading="lazy"
        onError={() => setHasError(true)}
        className={`inline-block object-cover rounded-[3px] shadow-2xs border border-black/15 align-middle shrink-0 ${sizeClasses} ${className}`}
      />
    );
  }

  // Fallback a emoji o código en texto si falla la red
  return (
    <span className={`inline-flex items-center justify-center font-bold text-zinc-700 select-none shrink-0 ${className}`}>
      {fallbackEmoji || countryCode.toUpperCase()}
    </span>
  );
};
