import React, { useState } from 'react';
import { formatDualPrice, DualPriceResult } from '../utils/currencyConverter';
import { CountryFlag } from './CountryFlag';

interface CurrencyDualDisplayProps {
  usdAmount: number;
  countryCode?: string;
  onSelectCurrency?: (currency: 'LOCAL' | 'USD') => void;
  className?: string;
  compact?: boolean;
}

export const CurrencyDualDisplay: React.FC<CurrencyDualDisplayProps> = ({
  usdAmount,
  countryCode,
  onSelectCurrency,
  className = '',
  compact = false,
}) => {
  const [selected, setSelected] = useState<'LOCAL' | 'USD'>('LOCAL');
  const dual: DualPriceResult = formatDualPrice(usdAmount, countryCode);

  const handleSelect = (mode: 'LOCAL' | 'USD') => {
    setSelected(mode);
    if (onSelectCurrency) onSelectCurrency(mode);
  };

  if (dual.isUsdNative) {
    return (
      <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-zinc-100 border border-zinc-200 text-xs font-black text-zinc-900 ${className}`}>
        <CountryFlag countryCode="US" fallbackEmoji="🇺🇸" size="xs" />
        <span>{dual.usdFormatted}</span>
      </div>
    );
  }

  if (compact) {
    return (
      <div className={`flex flex-col items-start gap-0.5 ${className}`}>
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-800">
          <CountryFlag countryCode={dual.countryCode} fallbackEmoji={dual.flag} size="xs" />
          <span>{dual.localFormatted}</span>
          <span className="text-zinc-400 font-normal">({dual.usdFormatted})</span>
        </div>
        <div className="text-[9px] text-zinc-400">
          {dual.rateNotice}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex flex-col items-center gap-1.5 my-2 ${className}`}>
      <div className="text-[11px] font-bold text-zinc-600">
        Elegir moneda
      </div>

      <div className="flex items-center justify-center gap-2">
        {/* Moneda Local con Bandera del País */}
        <button
          type="button"
          onClick={() => handleSelect('LOCAL')}
          className={`px-3.5 py-2 rounded-xl border text-xs font-black flex items-center gap-2 transition-all cursor-pointer shadow-xs ${
            selected === 'LOCAL'
              ? 'bg-white border-zinc-950 text-zinc-950 ring-2 ring-zinc-950/20 shadow-sm'
              : 'bg-zinc-50 border-zinc-200 text-zinc-600 hover:bg-zinc-100'
          }`}
        >
          <CountryFlag countryCode={dual.countryCode} fallbackEmoji={dual.flag} size="sm" />
          <span>{dual.localFormatted}</span>
        </button>

        {/* USD con Bandera de USA */}
        <button
          type="button"
          onClick={() => handleSelect('USD')}
          className={`px-3.5 py-2 rounded-xl border text-xs font-black flex items-center gap-2 transition-all cursor-pointer shadow-xs ${
            selected === 'USD'
              ? 'bg-white border-zinc-950 text-zinc-950 ring-2 ring-zinc-950/20 shadow-sm'
              : 'bg-zinc-50 border-zinc-200 text-zinc-600 hover:bg-zinc-100'
          }`}
        >
          <CountryFlag countryCode="US" fallbackEmoji="🇺🇸" size="sm" />
          <span>{dual.usdFormatted}</span>
        </button>
      </div>

      <div className="text-[10px] text-zinc-400 font-medium">
        {dual.rateNotice}
      </div>
    </div>
  );
};
