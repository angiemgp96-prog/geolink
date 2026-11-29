/**
 * Conversor de moneda automático estilo Stripe.
 * Detecta el país del visitante, obtiene la moneda oficial y bandera,
 * y calcula el valor equivalente frente a USD en tiempo real.
 */

export interface CurrencyDetails {
  countryCode: string;
  currencyCode: string;
  symbol: string;
  flag: string;
  name: string;
  defaultRate: number; // Tasa de respaldo 1 USD = X moneda local
}

export const COUNTRY_CURRENCY_MAP: Record<string, CurrencyDetails> = {
  // Latinoamérica
  PA: { countryCode: 'PA', currencyCode: 'PAB', symbol: 'B/.', flag: '🇵🇦', name: 'Balboa panameño', defaultRate: 1.04 },
  MX: { countryCode: 'MX', currencyCode: 'MXN', symbol: '$', flag: '🇲🇽', name: 'Peso mexicano', defaultRate: 18.25 },
  PE: { countryCode: 'PE', currencyCode: 'PEN', symbol: 'S/', flag: '🇵🇪', name: 'Sol peruano', defaultRate: 3.75 },
  CL: { countryCode: 'CL', currencyCode: 'CLP', symbol: '$', flag: '🇨🇱', name: 'Peso chileno', defaultRate: 945 },
  AR: { countryCode: 'AR', currencyCode: 'ARS', symbol: '$', flag: '🇦🇷', name: 'Peso argentino', defaultRate: 1010 },
  CR: { countryCode: 'CR', currencyCode: 'CRC', symbol: '₡', flag: '🇨🇷', name: 'Colón costarricense', defaultRate: 512 },
  GT: { countryCode: 'GT', currencyCode: 'GTQ', symbol: 'Q', flag: '🇬🇹', name: 'Quetzal guatemalteco', defaultRate: 7.72 },
  DO: { countryCode: 'DO', currencyCode: 'DOP', symbol: 'RD$', flag: '🇩🇴', name: 'Peso dominicano', defaultRate: 60.10 },
  UY: { countryCode: 'UY', currencyCode: 'UYU', symbol: '$U', flag: '🇺🇾', name: 'Peso uruguayo', defaultRate: 41.50 },
  BO: { countryCode: 'BO', currencyCode: 'BOB', symbol: 'Bs', flag: '🇧🇴', name: 'Boliviano', defaultRate: 6.95 },
  PY: { countryCode: 'PY', currencyCode: 'PYG', symbol: '₲', flag: '🇵🇾', name: 'Guaraní', defaultRate: 7800 },
  HN: { countryCode: 'HN', currencyCode: 'HNL', symbol: 'L', flag: '🇭🇳', name: 'Lempira', defaultRate: 24.80 },
  NI: { countryCode: 'NI', currencyCode: 'NIO', symbol: 'C$', flag: '🇳🇮', name: 'Córdoba', defaultRate: 36.80 },
  BR: { countryCode: 'BR', currencyCode: 'BRL', symbol: 'R$', flag: '🇧🇷', name: 'Real brasileño', defaultRate: 5.60 },

  // Países dolarizados
  EC: { countryCode: 'EC', currencyCode: 'USD', symbol: '$', flag: '🇪🇨', name: 'Dólar (Ecuador)', defaultRate: 1.0 },
  SV: { countryCode: 'SV', currencyCode: 'USD', symbol: '$', flag: '🇸🇻', name: 'Dólar (El Salvador)', defaultRate: 1.0 },
  PR: { countryCode: 'PR', currencyCode: 'USD', symbol: '$', flag: '🇵🇷', name: 'Dólar (Puerto Rico)', defaultRate: 1.0 },
  US: { countryCode: 'US', currencyCode: 'USD', symbol: '$', flag: '🇺🇸', name: 'US Dollar', defaultRate: 1.0 },

  // Norteamérica y Europa
  CA: { countryCode: 'CA', currencyCode: 'CAD', symbol: 'CA$', flag: '🇨🇦', name: 'Dólar canadiense', defaultRate: 1.39 },
  ES: { countryCode: 'ES', currencyCode: 'EUR', symbol: '€', flag: '🇪🇸', name: 'Euro (España)', defaultRate: 0.95 },
  FR: { countryCode: 'FR', currencyCode: 'EUR', symbol: '€', flag: '🇫🇷', name: 'Euro (Francia)', defaultRate: 0.95 },
  DE: { countryCode: 'DE', currencyCode: 'EUR', symbol: '€', flag: '🇩🇪', name: 'Euro (Alemania)', defaultRate: 0.95 },
  IT: { countryCode: 'IT', currencyCode: 'EUR', symbol: '€', flag: '🇮🇹', name: 'Euro (Italia)', defaultRate: 0.95 },
  PT: { countryCode: 'PT', currencyCode: 'EUR', symbol: '€', flag: '🇵🇹', name: 'Euro (Portugal)', defaultRate: 0.95 },
  NL: { countryCode: 'NL', currencyCode: 'EUR', symbol: '€', flag: '🇳🇱', name: 'Euro (Países Bajos)', defaultRate: 0.95 },
  BE: { countryCode: 'BE', currencyCode: 'EUR', symbol: '€', flag: '🇧🇪', name: 'Euro (Bélgica)', defaultRate: 0.95 },
  CH: { countryCode: 'CH', currencyCode: 'CHF', symbol: 'CHF', flag: '🇨🇭', name: 'Franco suizo', defaultRate: 0.88 },
  GB: { countryCode: 'GB', currencyCode: 'GBP', symbol: '£', flag: '🇬🇧', name: 'Libra esterlina', defaultRate: 0.79 },
};

// Memoria caché de tasas de cambio en tiempo de ejecución
let cachedRates: Record<string, number> = {};
let isFetchingRates = false;

export function initExchangeRates(): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem('geolink_currency_rates');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.timestamp && (Date.now() - parsed.timestamp < 6 * 3600 * 1000) && parsed.rates) {
        cachedRates = parsed.rates;
        return;
      }
    }
  } catch {}

  if (isFetchingRates) return;
  isFetchingRates = true;

  fetch('https://open.er-api.com/v6/latest/USD')
    .then((res) => res.json())
    .then((data) => {
      if (data && data.rates) {
        cachedRates = data.rates;
        try {
          localStorage.setItem('geolink_currency_rates', JSON.stringify({
            timestamp: Date.now(),
            rates: data.rates
          }));
        } catch {}
      }
    })
    .catch(() => {})
    .finally(() => {
      isFetchingRates = false;
    });
}

// Iniciar carga en segundo plano
if (typeof window !== 'undefined') {
  initExchangeRates();
}

export interface DualPriceResult {
  countryCode: string;        // ej: "PA", "MX", "US"
  usdAmount: number;
  localAmount: number;
  usdFormatted: string;       // ej: "USD 5.00"
  localFormatted: string;     // ej: "PAB 5.20" o "MXN 91.25"
  currencyCode: string;       // ej: "PAB"
  flag: string;               // ej: "🇵🇦"
  rateNotice: string;         // ej: "1 USD = 1.0400 PAB"
  isUsdNative: boolean;       // Si el país ya usa USD (USA, Ecuador, etc.)
}

export function getCurrencyDetails(countryCode?: string): CurrencyDetails {
  const code = (countryCode || 'US').toUpperCase();
  if (COUNTRY_CURRENCY_MAP[code]) {
    return COUNTRY_CURRENCY_MAP[code];
  }
  return {
    countryCode: code,
    currencyCode: 'USD',
    symbol: '$',
    flag: '🌍',
    name: 'Internacional',
    defaultRate: 1.0
  };
}

export function formatDualPrice(usdAmount: number, countryCode?: string): DualPriceResult {
  const details = getCurrencyDetails(countryCode);
  const curr = details.currencyCode;
  const isUsd = curr === 'USD';

  // Obtener tasa real o de respaldo
  let rate = cachedRates[curr] || details.defaultRate || 1.0;

  // Si es PAB (Panamá), Stripe suele aplicar un ligero 1.04 por recargo de procesamiento
  if (curr === 'PAB' && rate === 1.0) {
    rate = 1.04;
  }

  const localRaw = usdAmount * rate;
  let formattedLocalNumber: string;

  if (rate >= 100) {
    // Monedas sin decimales (CLP, PYG, ARS)
    formattedLocalNumber = Math.round(localRaw).toLocaleString('es-CO');
  } else {
    // Monedas con 2 decimales
    formattedLocalNumber = localRaw.toFixed(2);
  }

  const rateNoticeNumber = rate >= 100 ? Math.round(rate).toLocaleString('es-CO') : rate.toFixed(4);

  return {
    countryCode: details.countryCode,
    usdAmount,
    localAmount: localRaw,
    usdFormatted: `USD ${usdAmount.toFixed(2)}`,
    localFormatted: `${curr} ${formattedLocalNumber}`,
    currencyCode: curr,
    flag: details.flag,
    rateNotice: `1 USD = ${rateNoticeNumber} ${curr}`,
    isUsdNative: isUsd
  };
}
