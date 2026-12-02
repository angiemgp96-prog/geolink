import React, { useState, useEffect } from 'react';
import {
  X, Lock, Download, CheckCircle, CreditCard, ExternalLink,
  AlertCircle, Sparkles, ShieldCheck, ArrowRight, Phone, Send,
  Loader2, RefreshCw, Gift
} from 'lucide-react';
import { MediaItem, PurchaseRecord, PaymentMethodsVisibility } from '../types';
import { api } from '../services/api';
import { getShiftedPromoPrice } from '../utils/stripeLinks';
import { formatDualPrice } from '../utils/currencyConverter';
import { CountryFlag } from './CountryFlag';
import { CurrencyDualDisplay } from './CurrencyDualDisplay';
import { detectLanguage } from '../data/translations';

// ─── Configuración de enlaces estáticos ──────────────────────────────
const PAYPAL_LINK    = 'https://www.paypal.com/paypalme/angieG473';
const NEQUI_USA_LINK = 'https://giros.nequi.com.co/l/Cc1Sv9Bz';
const TELEGRAM_USER  = 'Angieguz69'; // sin @
// ─────────────────────────────────────────────────────────────────────

const LOCAL_PREVIEW_MAP: Record<string, string> = {
  'media_1786139686398': '/previews/media_1786139686398.webp',
  'media_1786193399803': '/previews/media_1786193399803.webp',
  'media_1786193279456': '/previews/media_1786193279456.webp',
  'media_1786139499820': '/previews/media_1786139499820.webp',
  'media_1787968790580': '/previews/media_1787968790580.webp',
  'media_1787798435018': '/previews/media_1787798435018.webp',
  'media_1788360145934': '/previews/media_1788360145934.webp',
  'media_1788638697559': '/previews/media_1788638697559.webp',
  'media_1789321394895': '/previews/media_1789321394895.webp',
  'media_1789319543796': '/previews/media_1789319543796.webp',
  'media_1788094364764': '/previews/media_1788094364764.webp',
  'media_1786470016517': '/previews/media_1786470016517.webp',
  'media_1788438475594': '/previews/media_1788438475594.webp',
  'media_1789948815305': '/previews/media_1789948815305.webp',
  'acceso_full_cat_actual': '/previews/acceso_full_cat_actual.webp'
};

const FALLBACK_POSTIMG_MAP: Record<string, string> = {
  'media_1786139686398': 'https://i.postimg.cc/vxrJbf0r/Captura-de-pantalla-2026-08-07-165400.png',
  'media_1786193399803': 'https://i.postimg.cc/PqdDQ20h/Captura-de-pantalla-2026-08-08-074919.png',
  'media_1786193279456': 'https://i.postimg.cc/cH4Q0XcX/Captura-de-pantalla-2026-08-08-074735.png',
  'media_1786139499820': 'https://i.postimg.cc/cL8vzNTf/Captura-de-pantalla-2026-08-07-165034.png',
  'media_1787968790580': 'https://i.postimg.cc/hPcHw643/Captura-de-pantalla-2026-08-28-205656.png',
  'media_1787798435018': 'https://i.postimg.cc/cHfbkMVb/Captura-de-pantalla-2026-08-27-122552.png',
  'media_1788360145934': 'https://i.postimg.cc/hfMYsS6p/Captura-de-pantalla-2026-09-02-094437.png',
  'media_1788638697559': 'https://i.postimg.cc/QVDsndYZ/Captura-de-pantalla-2026-09-05-150206.png',
  'media_1789321394895': 'https://i.postimg.cc/1fyFDyLN/0912-(4)-Cover.jpg',
  'media_1789319543796': 'https://i.postimg.cc/xJrp8qJw/0912-(4)(1)-Cover.jpg',
  'media_1788094364764': 'https://i.postimg.cc/hJxWpkV5/Captura-de-pantalla-2026-08-30-075041.png',
  'media_1786470016517': 'https://i.postimg.cc/FzBsW-vt6/Captura-de-pantalla-2026-08-11-123726.png',
  'media_1788438475594': 'https://i.postimg.cc/JzPmPmbk/Captura-de-pantalla-2026-09-13-201710.png',
  'media_1789948815305': 'https://i.postimg.cc/d7hgDzWd/Captura-de-pantalla-2026-09-23-231444.png',
  'acceso_full_cat_actual': 'https://i.postimg.cc/mkX06xcN/imgi-59-rs-fit-57s5-8192.jpg'
};

type Screen = 'select' | 'contact_paypal' | 'contact_nequi' | 'bank_mexico' | 'bank_usa' | 'bank_europe' | 'bank_colombia' | 'mp_pending' | 'mp_success';

interface PurchaseModalProps {
  item: MediaItem | null;
  onClose: () => void;
  onPurchaseSuccess?: (record: PurchaseRecord) => void;
  internationalGateEnabled?: boolean;
  visitorCountryCode?: string;
}

export const PurchaseModal: React.FC<PurchaseModalProps> = ({ item, onClose, onPurchaseSuccess, internationalGateEnabled, visitorCountryCode }) => {
  const [screen, setScreen]             = useState<Screen>('select');
  const [isLoading, setIsLoading]       = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [contactInfo, setContactInfo]   = useState(() => {
    try {
      return localStorage.getItem('geolink_visitor_contact') || '';
    } catch {
      return '';
    }
  });
  const [contactError, setContactError] = useState('');
  const [copiedField, setCopiedField]   = useState<string | null>(null);

  const handleCopy = (text: string, fieldId: string) => {
    try {
      navigator.clipboard.writeText(text);
    } catch {}
    setCopiedField(fieldId);
    setTimeout(() => setCopiedField(null), 1800);
  };



  // MercadoPago API state
  const [mpUnlockToken, setMpUnlockToken]         = useState<string | null>(null);
  const [completedPurchase, setCompletedPurchase] = useState<PurchaseRecord | null>(null);



  // Visibilidad de métodos de pago desde Supabase/API (Carga asíncrona sin parpadeos)
  const [isVisibilityLoading, setIsVisibilityLoading] = useState<boolean>(true);
  const [paymentVisibility, setPaymentVisibility] = useState<PaymentMethodsVisibility>({
    stripe: false,
    mercadopago: false,
    paypal: false,
    paypal_telegram: false,
    nequi_usa: false,
  });

  const [visitorCountry, setVisitorCountry] = useState<string>(() => (visitorCountryCode || '').toUpperCase());
  const [globalDiscount, setGlobalDiscount] = useState<number>(0);
  const [colombiaMultiplier, setColombiaMultiplier] = useState<number>(7);
  const [promoInternationalActive, setPromoInternationalActive] = useState<boolean>(false);
  const [promoColombiaActive, setPromoColombiaActive] = useState<boolean>(false);
  const [fetchedIntlGate, setFetchedIntlGate] = useState<boolean>(true);
  const [hasClaimedFreeItem, setHasClaimedFreeItem] = useState<boolean>(() => {
    try {
      return localStorage.getItem('geolink_claimed_free_entry_item') === 'true';
    } catch {
      return false;
    }
  });

  const effectiveInternationalGateEnabled = typeof internationalGateEnabled === 'boolean'
    ? internationalGateEnabled
    : fetchedIntlGate;

  const hasStoreAccessUnlocked = (() => {
    try {
      return (
        localStorage.getItem('geolink_international_page_unlocked') === 'true' ||
        localStorage.getItem('geolink_colombia_page_unlocked') === 'true' ||
        localStorage.getItem('geolink_usa_store_unlocked') === 'true'
      );
    } catch {
      return false;
    }
  })();

  const hasManualInviteGiftReady = (() => {
    try {
      return localStorage.getItem('geolink_manual_invite_gift_ready') === 'true';
    } catch {
      return false;
    }
  })();

  useEffect(() => {
    if (!item) return;
    if (visitorCountryCode) {
      setVisitorCountry(visitorCountryCode.toUpperCase());
    } else {
      api.getVisitorLocation().then(loc => {
        if (loc && loc.countryCode) {
          setVisitorCountry(loc.countryCode.toUpperCase());
        }
      }).catch(() => {});
    }
    if (typeof internationalGateEnabled !== 'boolean') {
      api.getInternationalGateSetting().then(setFetchedIntlGate).catch(() => {});
    }
    api.getGlobalDiscount().then(res => {
      setGlobalDiscount(res.discountPercentage);
      if (res.colombiaMultiplier !== undefined && res.colombiaMultiplier !== null) {
        setColombiaMultiplier(res.colombiaMultiplier);
      }
      if (typeof res.promoInternationalActive === 'boolean') {
        setPromoInternationalActive(res.promoInternationalActive);
      }
      if (typeof res.promoColombiaActive === 'boolean') {
        setPromoColombiaActive(res.promoColombiaActive);
      }
    }).catch(() => {});
  }, [item]);

  const isColombia = visitorCountry === 'CO';

  const getExactCopPriceNumber = (): number => {
    if (!item) return 0;
    const basePrice = Number(item.price);
    const activeMult = colombiaMultiplier > 0 ? colombiaMultiplier : 1;
    const isPageAccess = item.id?.includes('pagina');
    const isFullAccess = item.id === 'acceso_full_cat_actual' || item.id?.includes('acceso_full');

    let baseCop = 0;
    if (isColombia) {
      if (isPageAccess) {
        baseCop = Math.round(basePrice * 3500);
      } else if (isFullAccess) {
        baseCop = Math.round(basePrice * activeMult * 3500 * 2);
      } else {
        baseCop = Math.round(basePrice * activeMult * 3500);
      }

      if (promoColombiaActive) {
        return Math.round(baseCop * 0.8);
      }
      return baseCop;
    } else {
      return Math.round(basePrice * 3500);
    }
  };

  const getEffectiveUsdPrice = (): number => {
    if (!item) return 0;
    const basePrice = Number(item.price);
    if (promoInternationalActive) {
      return getShiftedPromoPrice(basePrice);
    }
    return basePrice;
  };

  const getFormattedModalPrice = () => {
    if (!item) return '';
    if (isColombia) {
      const copPrice = getExactCopPriceNumber();
      return `$${copPrice.toLocaleString('es-CO')} COP`;
    } else {
      const usdPrice = getEffectiveUsdPrice();
      return `$${usdPrice.toFixed(2)} USD`;
    }
  };

  const getOriginalFormattedModalPrice = () => {
    if (!item) return '';
    const basePrice = Number(item.price);
    const activeMult = colombiaMultiplier > 0 ? colombiaMultiplier : 1;
    const isPageAccess = item.id?.includes('pagina');
    const isFullAccess = item.id === 'acceso_full_cat_actual' || item.id?.includes('acceso_full');

    if (isColombia) {
      let origCop = 0;
      if (isPageAccess) {
        origCop = Math.round(basePrice * 3500);
      } else if (isFullAccess) {
        origCop = Math.round(basePrice * activeMult * 3500 * 2);
      } else {
        origCop = Math.round(basePrice * activeMult * 3500);
      }
      return `$${origCop.toLocaleString('es-CO')} COP`;
    } else {
      return `$${basePrice.toFixed(2)} USD`;
    }
  };

  const hasPromotionActive = isColombia
    ? promoColombiaActive
    : (promoInternationalActive && Number(item?.price) > 5);



  const getDetectedRegion = (code: string) => {
    const c = (code || '').toUpperCase();
    if (c === 'MX') return 'MX';
    if (c === 'US') return 'US';
    if (['ES', 'FR', 'DE', 'IT', 'NL', 'PT', 'BE', 'AT', 'IE', 'FI', 'GR', 'EU'].includes(c)) return 'EU';
    if (c === 'CO') return 'CO';
    return 'OTHER';
  };

  const detectedRegion = isColombia ? 'CO' : getDetectedRegion(visitorCountry);

  useEffect(() => {
    if (!item) return;
    setIsVisibilityLoading(true);
    api.getPaymentMethodsVisibility()
      .then((vis) => {
        if (vis) setPaymentVisibility(vis);
      })
      .catch(() => {})
      .finally(() => {
        setIsVisibilityLoading(false);
      });
  }, [item]);

  if (!item) return null;

  // ── Polling de verificación para Mercado Pago ──────────────────────
  useEffect(() => {
    if (screen !== 'mp_pending' || !mpUnlockToken) return;
    const id = setInterval(async () => {
      try {
        const res = await api.verifyPurchase(mpUnlockToken, true);
        if (res.valid && res.purchase) {
          setCompletedPurchase(res.purchase);
          setScreen('mp_success');
          if (onPurchaseSuccess) onPurchaseSuccess(res.purchase);
          clearInterval(id);
        }
      } catch {}
    }, 3000);
    return () => clearInterval(id);
  }, [screen, mpUnlockToken]);



  // ── Validar contacto opcional ─────────────────────────────────
  const validateContact = () => {
    setErrorMessage('');
    return true;
  };

  // ── Telegram: link con mensaje pre-llenado ────────────────────────
  const buildTransferTelegramLink = (method: string) => {
    const formattedPrice = getFormattedModalPrice();
    const contactText = contactInfo ? `\n\nMi contacto: ${contactInfo}` : '';
    const msg = encodeURIComponent(
      `¡Hola! Realizaré el pago por ${method} para comprar el contenido: "${item.title}" (${formattedPrice}).${contactText}\n\nAquí te adjunto mi comprobante para la entrega 📎`
    );
    return `https://t.me/${TELEGRAM_USER}?text=${msg}`;
  };

  // ════════════════════════════════════════════════════════════════
  // MERCADO PAGO — Redirección Directa a Checkout Oficial API
  // ════════════════════════════════════════════════════════════════
  const handleMercadoPagoDirect = async () => {
    
    setErrorMessage('');
    setIsLoading(true);
    try {
      const calculatedCop = getExactCopPriceNumber();
      const data = await api.createMercadoPagoPreference(item.id, '', contactInfo, calculatedCop || item.price);
      if (data.error) {
        setErrorMessage(data.error);
        return;
      }
      if (data.init_point) {
        window.open(data.init_point, '_blank');
        setMpUnlockToken(data.unlockToken);
        setScreen('mp_pending');
      } else {
        setErrorMessage('No se pudo generar el enlace de Mercado Pago. Intenta nuevamente.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error al conectar con Mercado Pago.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleMpManualCheck = async () => {
    if (!mpUnlockToken) return;
    setIsLoading(true);
    try {
      const res = await api.verifyPurchase(mpUnlockToken, true);
      if (res.valid && res.purchase) {
        setCompletedPurchase(res.purchase);
        setScreen('mp_success');
        if (onPurchaseSuccess) onPurchaseSuccess(res.purchase);
      } else {
        setErrorMessage('El pago aún no se ha reflejado. Completa el pago en Mercado Pago e intenta de nuevo.');
      }
    } catch {
      setErrorMessage('No se pudo verificar el pago en este momento. Intenta nuevamente.');
    } finally {
      setIsLoading(false);
    }
  };

  // ════════════════════════════════════════════════════════════════
  // PAYPAL — Redirección Directa a Checkout Oficial PayPal Live API
  // ════════════════════════════════════════════════════════════════
  const handleStripeDirect = async () => {
    if (isColombia) {
      setErrorMessage('Para compras desde Colombia, por favor utiliza los métodos de pago en pesos colombianos (Mercado Pago o Nequi).');
      return;
    }
    setErrorMessage('');
    setIsLoading(true);
    try {
      const effectivePrice = getEffectiveUsdPrice();
      const data = await api.createStripeCheckoutSession(item.id, effectivePrice, contactInfo, item.title, item.type);
      if (data.error) {
        setErrorMessage(data.error);
        return;
      }
      if (data.url) {
        const pendingObj = {
          id: data.pendingPayment?.id || `stripe_pend_${Date.now()}`,
          mediaId: item.id,
          mediaTitle: item.title,
          amount: effectivePrice,
          currency: item.currency || 'USD',
          stripeUrl: data.url,
          contactInfo: contactInfo || '',
          status: 'pending',
          createdAt: new Date().toISOString()
        };

        try {
          sessionStorage.removeItem('geolink_stripe_modal_dismissed');
          localStorage.setItem('geolink_pending_stripe_payment', JSON.stringify(pendingObj));
        } catch {}

        window.open(data.url, '_blank');

        if (onClose) onClose();
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error al conectar con Stripe.');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePayPalClick = () => {
    window.open(PAYPAL_LINK, '_blank');
    const link = buildTransferTelegramLink('PayPal');
    handleDirectTelegramRedirect('PAYPAL', link);
  };

  // ── Pagar con Telegram: construye enlace directo y abre chat @Angieguz69
        const buildPayPalTelegramLink = () => {
    const formattedPrice = getFormattedModalPrice();
    const msg = encodeURIComponent(
      `¡Hola! Quiero comprar el contenido: "${item.title}" (${formattedPrice}).`
    );
    return `https://t.me/${TELEGRAM_USER}?text=${msg}`;
  };

  const handlePayPalTelegramClick = (e: React.MouseEvent) => {
    if (!validateContact()) {
      e.preventDefault();
    }
  };

  // ════════════════════════════════════════════════════════════════
  // NEQUI USA — abre Nequi + redirige esta ventana a Telegram
  // ════════════════════════════════════════════════════════════════
  const handleDirectTelegramRedirect = async (methodName: string, linkUrl: string) => {
    
    const formattedPrice = getFormattedModalPrice();
    try {
      await api.createPendingDirectPurchase({
        mediaId: item.id,
        mediaTitle: item.title,
        paymentMethod: methodName,
        amount: formattedPrice,
        contactInfo: contactInfo
      });
    } catch (err) {
      console.warn('Error registrando compra pendiente directa:', err);
    }
    window.open(linkUrl, '_blank');
  };

  const handleNequiConfirm = () => {
    
    window.open(NEQUI_USA_LINK, '_blank');
    window.location.href = telegramLink('Nequi Giro USA');
  };

  const isColombiaVisitor = detectedRegion === 'CO';
  const hasActivePaymentMethods = isColombiaVisitor ? true : (
    paymentVisibility.mercadopago !== false || paymentVisibility.paypal_telegram !== false || paymentVisibility.stripe !== false || paymentVisibility.paypal !== false || paymentVisibility.nequi_usa !== false
  );

  // ─────────────────────────────────────────────────────────────────
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/50 backdrop-blur-md overflow-y-auto">
      <div className="bg-white border border-zinc-200 rounded-3xl w-full max-w-lg shadow-2xl relative my-auto max-h-[92vh] overflow-y-auto text-zinc-900">

        {/* Close */}
        <button id="close-purchase-modal" onClick={onClose}
          className="absolute top-3.5 right-3.5 z-20 w-9 h-9 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-600 hover:text-zinc-900 flex items-center justify-center transition-all cursor-pointer border border-zinc-200">
          <X className="w-5 h-5" />
        </button>

        {/* ══════════════════════════════════════════════════════
            PANTALLA 1: Selección de método
        ═══════════════════════════════════════════════════════*/}
        {screen === 'select' && (
          <div className="p-5 sm:p-6 pr-12">
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-400 uppercase tracking-wider mb-1">
              <Lock className="w-3.5 h-3.5" />
              <span>{detectedRegion !== 'CO' ? '🔥 Compra Segura + Mi Chat Privado Incluido' : 'Desbloqueo de Contenido Exclusivo'}</span>
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-zinc-900 mb-1 line-clamp-2">{item.title}</h3>
            {item.id === 'acceso_full_cat_actual' && (
              <p className="text-[11px] text-amber-300/90 font-medium mb-3">
                ⚠️ Nota: Este paquete incluye todo el catálogo actual a excepción de contenidos etiquetados como Extra Premium ✨ (los cuales son adicionales).
              </p>
            )}

            {/* Preview blur */}
            <div className="relative rounded-2xl overflow-hidden mb-4 border border-slate-700/60 bg-slate-900 h-28 sm:h-32">
              <img
                src={LOCAL_PREVIEW_MAP[item.id] || item.previewUrl || FALLBACK_POSTIMG_MAP[item.id]}
                alt={item.title}
                onError={(e) => {
                  if (FALLBACK_POSTIMG_MAP[item.id] && e.currentTarget.src !== FALLBACK_POSTIMG_MAP[item.id]) {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = FALLBACK_POSTIMG_MAP[item.id];
                  }
                }}
                className={`w-full h-full object-cover opacity-90 ${
                  (!isColombia && !effectiveInternationalGateEnabled)
                    ? 'blur-[14px] scale-110'
                    : 'blur-[2px] scale-102'
                }`}
              />
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
                <div className="w-10 h-10 rounded-full bg-indigo-600/30 border border-indigo-400/60 flex items-center justify-center backdrop-blur-md">
                  <Lock className="w-5 h-5 text-indigo-300" />
                </div>
                <div className="flex flex-col items-center">
                  {isColombia ? (
                    <>
                      <div className="text-2xl font-black text-amber-300 drop-shadow-lg flex items-center gap-2">
                        <CountryFlag countryCode="CO" fallbackEmoji="🇨🇴" size="md" />
                        <span>{getFormattedModalPrice()}</span>
                        {hasPromotionActive && (
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-rose-600 text-white animate-pulse">
                            20% OFF
                          </span>
                        )}
                      </div>
                      {hasPromotionActive && (
                        <div className="text-xs text-rose-400 font-bold line-through opacity-85 flex items-center gap-1">
                          <CountryFlag countryCode="CO" fallbackEmoji="🇨🇴" size="xs" />
                          <span>{getOriginalFormattedModalPrice()}</span>
                        </div>
                      )}
                    </>
                  ) : (
                    (() => {
                      const effUsd = getEffectiveUsdPrice();
                      const dual = formatDualPrice(effUsd, visitorCountry);
                      const origDual = hasPromotionActive ? formatDualPrice(Number(item.price), visitorCountry) : null;

                      if (!dual.isUsdNative) {
                        return (
                          <>
                            {/* Resalta el valor del país primero en grande con bandera oficial */}
                            <div className="text-2xl font-black text-amber-300 drop-shadow-lg flex items-center gap-2">
                              <CountryFlag countryCode={dual.countryCode} fallbackEmoji={dual.flag} size="md" />
                              <span>{dual.localFormatted}</span>
                              {hasPromotionActive && (
                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-rose-600 text-white animate-pulse">
                                  PROMO
                                </span>
                              )}
                            </div>
                            {origDual && (
                              <div className="text-xs text-rose-400 font-bold line-through opacity-85 flex items-center gap-1">
                                <CountryFlag countryCode={origDual.countryCode} fallbackEmoji={origDual.flag} size="xs" />
                                <span>{origDual.localFormatted}</span>
                              </div>
                            )}

                            {/* Y abajo en secundario los dólares con bandera de USA */}
                            <div className="text-xs font-bold text-amber-100/90 drop-shadow flex items-center gap-1.5 mt-0.5" title={dual.rateNotice}>
                              <CountryFlag countryCode="US" fallbackEmoji="🇺🇸" size="xs" />
                              <span>{dual.usdFormatted}</span>
                              {hasPromotionActive && (
                                <span className="line-through text-[10px] text-zinc-300 font-normal">
                                  USD {Number(item.price).toFixed(2)}
                                </span>
                              )}
                            </div>
                          </>
                        );
                      } else {
                        return (
                          <>
                            <div className="text-2xl font-black text-amber-300 drop-shadow-lg flex items-center gap-2">
                              <CountryFlag countryCode="US" fallbackEmoji="🇺🇸" size="md" />
                              <span>{dual.usdFormatted}</span>
                              {hasPromotionActive && (
                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-rose-600 text-white animate-pulse">
                                  PROMO
                                </span>
                              )}
                            </div>
                            {hasPromotionActive && (
                              <div className="text-xs text-rose-400 font-bold line-through opacity-85">
                                USD {Number(item.price).toFixed(2)}
                              </div>
                            )}
                          </>
                        );
                      }
                    })()
                  )}
                </div>
              </div>

            </div>

            {/* Conversor Multimoneda estilo Stripe para fuera de Colombia */}
            {!isColombia && (
              <CurrencyDualDisplay
                usdAmount={getEffectiveUsdPrice()}
                countryCode={visitorCountry}
                className="mb-3"
              />
            )}

            {errorMessage && (
              <div className="mb-4 p-3 rounded-xl bg-red-950/80 border border-red-500/40 text-red-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" /><span>{errorMessage}</span>
              </div>
            )}

            {/* Opción destacada para elegir como contenido gratis incluido con la entrada (SÓLO si tiene acceso, aplica entrada y cumple el tope de precio) */}
            {(() => {
              const lang = detectLanguage(visitorCountry);
              const maxFreeUsd = promoInternationalActive ? 5.01 : 10.01;
              const isEligibleForFreeGift = Boolean(
                !hasClaimedFreeItem &&
                (hasManualInviteGiftReady || (hasStoreAccessUnlocked && (isColombia || effectiveInternationalGateEnabled))) &&
                item &&
                item.type !== 'bundle' &&
                item.id !== 'acceso_full_cat_actual' &&
                (isColombia
                  ? getExactCopPriceNumber() <= 35000
                  : getEffectiveUsdPrice() <= maxFreeUsd)
              );

              if (!isEligibleForFreeGift) return null;

              const freeGiftBtnText = (lang === 'en')
                ? 'PICK THIS FREE ON TELEGRAM'
                : (lang === 'pt')
                ? 'PEDIR GRÁTIS NO TELEGRAM'
                : (lang === 'fr')
                ? 'DEMANDER GRATUITEMENT SUR TELEGRAM'
                : (lang === 'de')
                ? 'GRATIS AUF TELEGRAM ANFORDERN'
                : (lang === 'it')
                ? 'RICHIEDI GRATIS SU TELEGRAM'
                : 'ELEGIR 1 GRATIS EN TELEGRAM';

              return (
                <button
                  type="button"
                  onClick={() => {
                    try {
                      localStorage.setItem('geolink_claimed_free_entry_item', 'true');
                      localStorage.removeItem('geolink_manual_invite_gift_ready');
                      setHasClaimedFreeItem(true);
                    } catch {}
                    const savedContact = (localStorage.getItem('geolink_visitor_contact') || '').trim();
                    const activeAccessCode = (localStorage.getItem('geolink_active_access_code') || '').trim();
                    const mediaEmoji = item.type === 'video' ? '🎥' : '📸';
                    const mediaTypeLabelEs = item.type === 'video' ? 'Video HD' : 'Pack de Fotos / Galería';
                    const mediaTypeLabelEn = item.type === 'video' ? 'HD Video' : 'Photo Pack / Gallery';
                    const cleanDesc = (item.description || '').trim();
                    const entryCapLabel = isColombia
                      ? '$35.000 COP'
                      : (promoInternationalActive ? '$5.00 USD (Promo)' : '$10.00 USD');

                    const linesEs = [
                      '¡Hola Angelina! 💋 Entré con mi enlace de acceso y elegí mi contenido GRATIS incluido con mi entrada:',
                      '',
                      `${mediaEmoji} Contenido elegido: "${item.title}"`,
                      ...(cleanDesc ? [`📝 Descripción: ${cleanDesc}`] : []),
                      `🏷️ Tipo: ${mediaTypeLabelEs} (Incluido gratis · hasta ${entryCapLabel})`,
                      ...(activeAccessCode ? [`🔑 Código de acceso: ${activeAccessCode}`] : []),
                      ...(savedContact ? [`👤 Mi contacto: ${savedContact}`] : []),
                      '',
                      '¡Listo! Ya elegí mi regalo, quedo atento(a) por aquí en privado para que me lo envíes 😘',
                    ];

                    const linesEn = [
                      'Hi Angelina! 💋 I entered with my access link and picked my FREE content included with my entry pass:',
                      '',
                      `${mediaEmoji} Selected content: "${item.title}"`,
                      ...(cleanDesc ? [`📝 Description: ${cleanDesc}`] : []),
                      `🏷️ Type: ${mediaTypeLabelEn} (Included free · up to ${entryCapLabel})`,
                      ...(activeAccessCode ? [`🔑 Access code: ${activeAccessCode}`] : []),
                      ...(savedContact ? [`👤 My contact: ${savedContact}`] : []),
                      '',
                      'Done! Waiting here in private for you to send it to me 😘',
                    ];

                    const claimMsg = encodeURIComponent((lang === 'es' ? linesEs : linesEn).join('\n'));
                    window.location.href = `https://t.me/${TELEGRAM_USER}?text=${claimMsg}`;
                  }}
                  className="w-full mb-3 py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-500 via-green-500 to-emerald-600 hover:from-emerald-400 hover:to-green-500 text-white font-black text-xs shadow-xl shadow-emerald-500/35 flex items-center justify-center gap-2 cursor-pointer transition-all border-2 border-emerald-300 ring-2 ring-emerald-400/30 hover:scale-[1.01] animate-pulse"
                >
                  <Gift className="w-4 h-4 text-amber-200 shrink-0" />
                  <span>{freeGiftBtnText}</span>
                  <ExternalLink className="w-3.5 h-3.5 text-white/90 shrink-0" />
                </button>
              );
            })()}

            <p className="text-[11px] font-bold text-zinc-600 uppercase tracking-wider mb-3">Selecciona método de pago:</p>

            {isVisibilityLoading ? (
              <div className="py-8 flex flex-col items-center justify-center gap-2 text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin text-indigo-400" />
                <span className="text-xs font-medium">Verificando opciones disponibles...</span>
              </div>
            ) : (!hasActivePaymentMethods) ? (
              <div className="p-4 rounded-2xl bg-amber-950/40 border border-amber-500/30 text-amber-300 text-xs text-center font-medium my-3">
                ⚠️ No hay métodos de pago habilitados visualmente en este momento.
              </div>
            ) : (
              <div className="space-y-3">
                {/* 1. COLOMBIA: MERCADO PAGO Y NEQUI VISIBLES SIEMPRE POR DEFECTO */}
                {detectedRegion === 'CO' && (
                  <div className="space-y-3">
                    <p className="text-[11px] font-bold text-sky-400 uppercase tracking-wider mb-1">MÉTODOS DE PAGO COLOMBIA:</p>
                    <button
                      id="pay-mercadopago-button"
                      disabled={isLoading}
                      onClick={handleMercadoPagoDirect}
                      className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-500 hover:to-cyan-500 text-white font-bold text-sm shadow-lg shadow-sky-600/20 flex items-center justify-between transition-all cursor-pointer disabled:opacity-50 group border-2 border-sky-400/50"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                          <CountryFlag countryCode="CO" fallbackEmoji="🇨🇴" size="md" />
                        </div>
                        <div className="text-left">
                          <div className="flex items-center gap-1.5">
                            <span>Mercado Pago Colombia</span>
                            <span className="bg-sky-400/20 text-sky-200 border border-sky-400/40 text-[9px] uppercase font-extrabold px-1.5 py-0.5 rounded">RECOMENDADO</span>
                          </div>
                          <div className="text-[11px] font-normal text-sky-100">Tarjetas · Nequi · PSE · Débito</div>
                        </div>
                      </div>
                      {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4 opacity-70 group-hover:translate-x-0.5 transition-transform" />}
                    </button>

                    <button
                      id="pay-bank-colombia-button"
                      onClick={() => {
                        setErrorMessage('');
                        setScreen('bank_colombia');
                      }}
                      className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-[#6a0dad] to-[#9b30d9] hover:from-[#5a0b99] hover:to-[#8525c5] text-white font-bold text-sm shadow-xl shadow-purple-950/40 flex items-center justify-between transition-all cursor-pointer group border-2 border-purple-400/50"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                          <CountryFlag countryCode="CO" fallbackEmoji="🇨🇴" size="md" />
                        </div>
                        <div className="text-left">
                          <div className="flex items-center gap-1.5">
                            <span>Colombia — Nequi / Llave Bre-B</span>
                            <span className="bg-purple-400/20 text-purple-300 border border-purple-400/40 text-[9px] uppercase font-extrabold px-1.5 py-0.5 rounded">DIRECTO</span>
                          </div>
                          <div className="text-[11px] font-normal text-purple-200">Llave: @NEQUIANG05606</div>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 opacity-70 group-hover:translate-x-0.5 transition-transform" />
                    </button>
                  </div>
                )}

                {/* 2. FUERA DE COLOMBIA: STRIPE, PAYPAL, SEPA, CLABE, ACH */}
                {detectedRegion !== 'CO' && (
                  <div className="space-y-3">
                    <div className="p-3 rounded-2xl bg-zinc-50 border border-zinc-200 text-left space-y-1 mb-3">
                      <div className="text-xs font-bold text-rose-300 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>Pago seguro y confidencial</span>
                      </div>
                      <p className="text-[11px] text-zinc-600 leading-snug">
                        Al completar tu pago irás directo a mi Telegram privado para entregarte tu contenido o acordar el personalizado de tu preferencia 💋
                      </p>
                    </div>
                    <p className="text-[11px] font-bold text-indigo-400 uppercase tracking-wider mb-1">ELIGE TU PAGO SEGURO:</p>

                    {/* STRIPE CHECKOUT #1 DE PRIMERO */}
                    {paymentVisibility.stripe !== false && (
                      <>
                        <button
                          id="pay-stripe-button"
                          disabled={isLoading}
                          onClick={handleStripeDirect}
                          className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white font-bold text-sm shadow-xl shadow-purple-600/30 flex items-center justify-between transition-all cursor-pointer disabled:opacity-50 group border-2 border-purple-400/60 relative overflow-hidden"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0 border border-white/20">
                              <CreditCard className="w-5 h-5 text-white" />
                            </div>
                            <div className="text-left">
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold text-white text-base">Tarjetas de Crédito / Débito (Stripe)</span>
                                <span className="bg-amber-400 text-slate-950 text-[9px] uppercase font-black px-2 py-0.5 rounded-full shadow-md animate-pulse">⚡ PRINCIPAL Y RECOMENDADO</span>
                              </div>
                              <div className="text-[11px] font-medium text-purple-100 mt-0.5 flex items-center gap-1 flex-wrap">
                                <span>Visa · Mastercard · Amex · Apple Pay ·</span>
                                {(() => {
                                  const dual = formatDualPrice(getEffectiveUsdPrice(), visitorCountry);
                                  return !dual.isUsdNative ? (
                                    <span className="inline-flex items-center gap-1 font-semibold text-white">
                                      <CountryFlag countryCode={dual.countryCode} fallbackEmoji={dual.flag} size="xs" />
                                      <span>{dual.currencyCode}</span>
                                      <span>(</span>
                                      <CountryFlag countryCode="US" fallbackEmoji="🇺🇸" size="xs" />
                                      <span>USD)</span>
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 font-semibold text-white">
                                      <CountryFlag countryCode="US" fallbackEmoji="🇺🇸" size="xs" />
                                      <span>Google Pay (USD)</span>
                                    </span>
                                  );
                                })()}
                              </div>
                            </div>
                          </div>
                          {isLoading ? <Loader2 className="w-5 h-5 animate-spin text-white" /> : <ArrowRight className="w-5 h-5 opacity-90 group-hover:translate-x-1 transition-transform text-white" />}
                        </button>
                        <div className="flex items-center gap-1.5 justify-center text-[10px] text-slate-400 font-medium py-0.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>Facturación 100% discreta e instantánea (Aparece como "GEOLINK DIGITAL")</span>
                        </div>
                      </>
                    )}

                    {/* PAYPAL INTERNACIONAL */}
                    {paymentVisibility.paypal !== false && (
                      <button
                        id="pay-paypal-button"
                        onClick={handlePayPalClick}
                        className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-[#003087] to-[#009cde] hover:from-[#00256a] hover:to-[#0082c2] text-white font-bold text-sm shadow-lg shadow-blue-900/30 flex items-center justify-between transition-all cursor-pointer group border-2 border-blue-400/40"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                            <span className="font-extrabold italic text-base leading-none">P</span>
                          </div>
                          <div className="text-left">
                            <div className="flex items-center gap-1.5">
                              <span>PayPal (Internacional USD)</span>
                              <span className="bg-blue-400/20 text-blue-200 border border-blue-400/40 text-[9px] uppercase font-extrabold px-1.5 py-0.5 rounded">DIRECTO</span>
                            </div>
                            <div className="text-[11px] font-normal text-blue-200">paypal.me/angieG473 · Comprobante por Telegram</div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 opacity-70 group-hover:translate-x-0.5 transition-transform" />
                      </button>
                    )}
                  </div>
                )}

                {/* MÉXICO */}
                {detectedRegion === 'MX' && (
                  <button
                    id="pay-bank-mexico-button"
                    onClick={() => {  setErrorMessage(''); setScreen('bank_mexico'); }}
                    className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-emerald-800 via-teal-800 to-green-800 hover:from-emerald-700 hover:to-green-700 text-white font-bold text-sm shadow-xl shadow-emerald-950/40 flex items-center justify-between transition-all cursor-pointer group border-2 border-emerald-400/50"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0 text-lg">🇲🇽</div>
                      <div className="text-left">
                        <div className="flex items-center gap-1.5">
                          <span>México — Transferencia CLABE</span>
                          <span className="bg-emerald-400/20 text-emerald-300 border border-emerald-400/40 text-[9px] uppercase font-extrabold px-1.5 py-0.5 rounded">DIRECTO</span>
                        </div>
                        <div className="text-[11px] font-normal text-emerald-100">Depósito en Pesos MXN · NVIO Pagos</div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 opacity-70 group-hover:translate-x-0.5 transition-transform" />
                  </button>
                )}

                {/* ESTADOS UNIDOS */}
                {detectedRegion === 'US' && (
                  <button
                    id="pay-bank-usa-button"
                    onClick={() => {  setErrorMessage(''); setScreen('bank_usa'); }}
                    className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-blue-800 via-indigo-800 to-sky-800 hover:from-blue-700 hover:to-sky-700 text-white font-bold text-sm shadow-xl shadow-blue-950/40 flex items-center justify-between transition-all cursor-pointer group border-2 border-sky-400/50"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0 text-lg">🇺🇸</div>
                      <div className="text-left">
                        <div className="flex items-center gap-1.5">
                          <span>Estados Unidos — Direct USD</span>
                          <span className="bg-sky-400/20 text-sky-300 border border-sky-400/40 text-[9px] uppercase font-extrabold px-1.5 py-0.5 rounded">ACH / Wire</span>
                        </div>
                        <div className="text-[11px] font-normal text-blue-100">Cuenta de Cheques · Lead Bank</div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 opacity-70 group-hover:translate-x-0.5 transition-transform" />
                  </button>
                )}

                {/* EUROPA */}
                {detectedRegion === 'EU' && (
                  <button
                    id="pay-bank-europe-button"
                    onClick={() => {  setErrorMessage(''); setScreen('bank_europe'); }}
                    className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-amber-700 via-indigo-900 to-blue-900 hover:from-amber-600 hover:to-blue-800 text-white font-bold text-sm shadow-xl shadow-indigo-950/40 flex items-center justify-between transition-all cursor-pointer group border-2 border-amber-400/50"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0 text-lg">🇪🇺</div>
                      <div className="text-left">
                        <div className="flex items-center gap-1.5">
                          <span>Europa — Transferencia SEPA (EUR)</span>
                          <span className="bg-amber-400/20 text-amber-300 border border-amber-400/40 text-[9px] uppercase font-extrabold px-1.5 py-0.5 rounded">IBAN</span>
                        </div>
                        <div className="text-[11px] font-normal text-indigo-200">Transferencia bancaria en Euros</div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 opacity-70 group-hover:translate-x-0.5 transition-transform" />
                  </button>
                )}

                {/* PayPal dentro de Colombia como alternativa */}
                {paymentVisibility.paypal === true && detectedRegion === 'CO' && (
                  <button
                    id="pay-paypal-button"
                    onClick={handlePayPalClick}
                    className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-[#003087] to-[#009cde] hover:from-[#00256a] hover:to-[#0082c2] text-white font-bold text-sm shadow-lg shadow-blue-900/30 flex items-center justify-between transition-all cursor-pointer group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                        <span className="font-extrabold italic text-base leading-none">P</span>
                      </div>
                      <div className="text-left">
                        <div>PayPal (Internacional USD)</div>
                        <div className="text-[11px] font-normal text-blue-200">paypal.me/angieG473 · Comprobante por Telegram</div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 opacity-70 group-hover:translate-x-0.5 transition-transform" />
                  </button>
                )}

                {/* Pagar con Telegram Directo */}
                {paymentVisibility.paypal_telegram === true && (
                  <a
                    id="pay-paypal-telegram-button"
                    onClick={(e) => {
                      if (!validateContact()) {
                        e.preventDefault();
                        return;
                      }
                      e.preventDefault();
                      handleDirectTelegramRedirect("PAYPAL_TELEGRAM", buildPayPalTelegramLink());
                    }}
                    href={buildPayPalTelegramLink()}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white font-bold text-sm shadow-lg shadow-emerald-600/20 flex items-center justify-between transition-all cursor-pointer group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                        <Send className="w-5 h-5 text-white" />
                      </div>
                      <div className="text-left">
                        <div>Pedir por Telegram</div>
                        <div className="text-[11px] font-normal text-emerald-100">Contacto directo · Chat @{TELEGRAM_USER}</div>
                      </div>
                    </div>
                    <ExternalLink className="w-4 h-4 opacity-70 group-hover:translate-x-0.5 transition-transform" />
                  </a>
                )}

                {detectedRegion === 'OTHER' && (paymentVisibility.nequi_usa === true || paymentVisibility.mercadopago === true || paymentVisibility.stripe === true) && (
                  <div className="space-y-2 pt-1 border-t border-white/10">
                    <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider text-left">Transferencias Directas por País:</p>
                    <div className="grid grid-cols-2 gap-2">
                      <button onClick={() => { setErrorMessage(''); setScreen('bank_mexico'); }} className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-white flex items-center gap-2">
                        <span>🇲🇽</span> <span>México</span>
                      </button>
                      <button onClick={() => { setErrorMessage(''); setScreen('bank_usa'); }} className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-white flex items-center gap-2">
                        <span>🇺🇸</span> <span>EE.UU.</span>
                      </button>
                      <button onClick={() => { setErrorMessage(''); setScreen('bank_europe'); }} className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-white flex items-center gap-2">
                        <span>🇪🇺</span> <span>Europa</span>
                      </button>
                      <button onClick={() => { setErrorMessage(''); setScreen('bank_colombia'); }} className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-white flex items-center gap-2">
                        <span>🇨🇴</span> <span>Colombia</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="mt-4 flex items-center justify-center gap-2 text-[10px] text-zinc-600">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>Comprobante por Telegram: <span className="text-sky-500">@{TELEGRAM_USER}</span></span>
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════
            PANTALLA: Transferencia Nequi Bre-B Colombia
        ═══════════════════════════════════════════════════════*/}
        {screen === 'bank_colombia' && (
          <div className="p-5 sm:p-6 space-y-4">
            <div>
              <button onClick={() => setScreen('select')}
                className="text-xs text-zinc-400 hover:text-white flex items-center gap-1 mb-2.5 cursor-pointer transition-colors">
                ← Volver a métodos de pago
              </button>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-950/80 border border-purple-500/40 text-purple-300 text-xs font-bold mb-1.5">
                <span>🇨🇴 Colombia — Nequi / Llave Bre-B Directa</span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-white leading-snug">{item.title}</h3>
              <p className="text-xl font-black text-amber-300 mt-0.5">
                {getFormattedModalPrice()}
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-purple-950/40 border border-purple-500/30 text-purple-200 text-xs text-left leading-relaxed">
              🇨🇴 <strong className="text-white">Envía dinero en Colombia utilizando esta Llave Nequi / Bre-B.</strong> Usa el botón <span className="text-purple-300 font-bold">Copiar 📋</span> en la llave y envíame el comprobante por Telegram.
            </div>

            <div className="space-y-2">
              <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-3">
                <div className="text-left overflow-hidden">
                  <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Nombre del beneficiario</div>
                  <div className="text-xs font-mono font-bold text-white truncate select-all mt-0.5">Angie milena Guzman Patiño</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('Angie milena Guzman Patiño', 'co_name')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${copiedField === 'co_name' ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30' : 'bg-white/10 hover:bg-white/20 text-zinc-200 hover:text-white border border-white/10'}`}
                >
                  {copiedField === 'co_name' ? <><CheckCircle className="w-3.5 h-3.5 text-white" /><span>¡Copiado!</span></> : <><span>Copiar</span><span className="text-[10px]">📋</span></>}
                </button>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-3">
                <div className="text-left overflow-hidden">
                  <div className="text-[10px] font-bold text-purple-300 uppercase tracking-wider">Llave Nequi / Bre-B</div>
                  <div className="text-sm font-mono font-bold text-amber-300 truncate select-all mt-0.5">@NEQUIANG05606</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('@NEQUIANG05606', 'co_breb')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${copiedField === 'co_breb' ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30' : 'bg-purple-600 hover:bg-purple-500 text-white border border-purple-400/40'}`}
                >
                  {copiedField === 'co_breb' ? <><CheckCircle className="w-3.5 h-3.5 text-white" /><span>¡Copiado!</span></> : <><span>Copiar</span><span className="text-[10px]">📋</span></>}
                </button>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-3">
                <div className="text-left overflow-hidden">
                  <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Plataforma / App</div>
                  <div className="text-xs font-mono font-bold text-white truncate select-all mt-0.5">Nequi / Bre-B Colombia</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('Nequi / Bre-B Colombia', 'co_platform')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${copiedField === 'co_platform' ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30' : 'bg-white/10 hover:bg-white/20 text-zinc-200 hover:text-white border border-white/10'}`}
                >
                  {copiedField === 'co_platform' ? <><CheckCircle className="w-3.5 h-3.5 text-white" /><span>¡Copiado!</span></> : <><span>Copiar</span><span className="text-[10px]">📋</span></>}
                </button>
              </div>
            </div>

            <a
              href={buildTransferTelegramLink('Nequi Llave Bre-B Colombia')}
              onClick={(e) => {
                e.preventDefault();
                handleDirectTelegramRedirect('NEQUI', buildTransferTelegramLink('Nequi Llave Bre-B Colombia'));
              }}
              target="_blank"
              rel="noreferrer"
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-purple-600 via-pink-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-extrabold text-xs uppercase tracking-wider shadow-lg shadow-purple-600/30 flex items-center justify-center gap-2 transition-all cursor-pointer mt-2"
            >
              <Send className="w-4 h-4 text-white animate-pulse" />
              <span>Enviar pantallazo a Telegram (@{TELEGRAM_USER})</span>
            </a>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════
            PANTALLA 2: Contacto (PayPal / Nequi)
        ═══════════════════════════════════════════════════════*/}
        {(screen === 'contact_paypal' || screen === 'contact_nequi') && (
          <div className="p-6 md:p-7 space-y-5">
            <div>
              <button onClick={() => setScreen('select')}
                className="text-xs text-zinc-500 hover:text-zinc-300 flex items-center gap-1 mb-3 cursor-pointer transition-colors">
                ← Volver
              </button>
              <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-white text-xs font-bold mb-2 ${screen === 'contact_paypal' ? 'bg-gradient-to-r from-[#003087] to-[#009cde]' : 'bg-gradient-to-r from-[#6a0dad] to-[#9b30d9]'}`}>
                {screen === 'contact_paypal' ? '💳 PayPal' : '🇨🇴 Nequi Giro USA'}
              </div>
              <h3 className="text-lg font-bold text-white">{item.title}</h3>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-black text-amber-300">
                  {getFormattedModalPrice()}
                </span>
                {hasPromotionActive && (
                  <span className="line-through text-xs text-rose-400 font-bold opacity-80">
                    {getOriginalFormattedModalPrice()}
                  </span>
                )}
              </div>
            </div>


            <div className="bg-white/5 border border-white/10 rounded-2xl p-4 text-xs text-zinc-400 space-y-2">
              <p className="font-bold text-white text-sm">📋 ¿Cómo funciona?</p>
              <p>1. Ingresa tu WhatsApp o Telegram.</p>
              <p>2. Haz clic en <strong className="text-white">Ir a pagar</strong> — se abrirá el pago en una pestaña.</p>
              <p>3. Serás redirigido a nuestro chat de Telegram para enviarnos el comprobante.</p>
              <p>4. Te enviaremos el contenido de inmediato ✓</p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-indigo-400" />
                Tu WhatsApp o usuario de Telegram <span className="text-zinc-500 font-normal">(opcional)</span>
              </label>
              <input
                type="text"
                value={contactInfo}
                onChange={e => { setContactInfo(e.target.value); setContactError(''); }}
                placeholder="Ej: +57 300 123 4567  o  @miusuario"
                className="w-full bg-white/5 border border-white/15 focus:border-indigo-500 rounded-xl px-4 py-3 text-sm text-white placeholder-zinc-600 outline-none transition-colors"
                autoFocus
              />
              {contactError && (
                <p className="text-[11px] text-red-400 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3 shrink-0" /> {contactError}
                </p>
              )}
            </div>

            <button
              onClick={screen === 'contact_paypal' ? handlePayPalConfirm : handleNequiConfirm}
              className={`w-full py-4 px-5 rounded-2xl text-white font-bold text-sm shadow-lg flex items-center justify-center gap-2.5 transition-all hover:opacity-90 cursor-pointer ${screen === 'contact_paypal' ? 'bg-gradient-to-r from-[#003087] to-[#009cde]' : 'bg-gradient-to-r from-[#6a0dad] to-[#9b30d9]'}`}
            >
              <Send className="w-4 h-4" />
              Ir a pagar — me redirige a Telegram
            </button>

            <p className="text-[10px] text-zinc-600 text-center">
              Se abrirá el link de pago y serás redirigido a nuestro chat de Telegram automáticamente.
            </p>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════
            PANTALLA: Transferencia Bancaria México (CLABE)
        ═══════════════════════════════════════════════════════*/}
        {screen === 'bank_mexico' && (
          <div className="p-5 sm:p-6 space-y-4">
            <div>
              <button onClick={() => setScreen('select')}
                className="text-xs text-zinc-400 hover:text-white flex items-center gap-1 mb-2.5 cursor-pointer transition-colors">
                ← Volver a métodos de pago
              </button>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-xs font-bold mb-1.5">
                <span>🇲🇽 México — Transferencia CLABE Directa</span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-white leading-snug">{item.title}</h3>
              <p className="text-xl font-black text-amber-300 mt-0.5">
                {getFormattedModalPrice()}
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-200 text-xs text-left leading-relaxed">
              🇲🇽 <strong className="text-white">Envía dinero en México utilizando estos detalles.</strong> Usa el botón <span className="text-emerald-300 font-bold">Copiar 📋</span> en cada dato y envíame el comprobante por Telegram.
            </div>

            <div className="space-y-2">
              <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-3">
                <div className="text-left overflow-hidden">
                  <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Nombre del beneficiario</div>
                  <div className="text-xs font-mono font-bold text-white truncate select-all mt-0.5">Angie milena Guzman Patiño</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('Angie milena Guzman Patiño', 'mx_name')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${copiedField === 'mx_name' ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30' : 'bg-white/10 hover:bg-white/20 text-zinc-200 hover:text-white border border-white/10'}`}
                >
                  {copiedField === 'mx_name' ? <><CheckCircle className="w-3.5 h-3.5 text-white" /><span>¡Copiado!</span></> : <><span>Copiar</span><span className="text-[10px]">📋</span></>}
                </button>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-3">
                <div className="text-left overflow-hidden">
                  <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">CLABE Interbancaria</div>
                  <div className="text-xs font-mono font-bold text-amber-300 truncate select-all mt-0.5">710969000402393283</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('710969000402393283', 'mx_clabe')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${copiedField === 'mx_clabe' ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30' : 'bg-white/10 hover:bg-white/20 text-zinc-200 hover:text-white border border-white/10'}`}
                >
                  {copiedField === 'mx_clabe' ? <><CheckCircle className="w-3.5 h-3.5 text-white" /><span>¡Copiado!</span></> : <><span>Copiar</span><span className="text-[10px]">📋</span></>}
                </button>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-3">
                <div className="text-left overflow-hidden">
                  <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Nombre de la institución</div>
                  <div className="text-xs font-mono font-bold text-white truncate select-all mt-0.5">NVIO Pagos México</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('NVIO Pagos México', 'mx_bank')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${copiedField === 'mx_bank' ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30' : 'bg-white/10 hover:bg-white/20 text-zinc-200 hover:text-white border border-white/10'}`}
                >
                  {copiedField === 'mx_bank' ? <><CheckCircle className="w-3.5 h-3.5 text-white" /><span>¡Copiado!</span></> : <><span>Copiar</span><span className="text-[10px]">📋</span></>}
                </button>
              </div>
            </div>

            <a
              href={buildTransferTelegramLink('Transferencia México CLABE')} onClick={(e) => { e.preventDefault(); handleDirectTelegramRedirect('MEXICO_CLABE', buildTransferTelegramLink('Transferencia México CLABE')); }}
              target="_blank"
              rel="noreferrer"
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white font-extrabold text-xs uppercase tracking-wider shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 transition-all cursor-pointer mt-2"
            >
              <Send className="w-4 h-4 text-white animate-pulse" />
              <span>Enviar pantallazo a Telegram (@{TELEGRAM_USER})</span>
            </a>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════
            PANTALLA: Transferencia Bancaria USA (Dollar)
        ═══════════════════════════════════════════════════════*/}
        {screen === 'bank_usa' && (
          <div className="p-5 sm:p-6 space-y-4">
            <div>
              <button onClick={() => setScreen('select')}
                className="text-xs text-zinc-400 hover:text-white flex items-center gap-1 mb-2.5 cursor-pointer transition-colors">
                ← Volver a métodos de pago
              </button>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-950/80 border border-sky-500/40 text-sky-300 text-xs font-bold mb-1.5">
                <span>🇺🇸 Estados Unidos — Direct USD (ACH / Wire)</span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-white leading-snug">{item.title}</h3>
              <p className="text-xl font-black text-amber-300 mt-0.5">
                {getFormattedModalPrice()}
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-blue-950/40 border border-sky-500/30 text-sky-200 text-xs text-left leading-relaxed">
              💵 <strong className="text-white">Envía Dollar utilizando estos detalles.</strong> Copia los datos requeridos y envíame el comprobante por Telegram.
            </div>

            <div className="space-y-2 max-h-[38vh] overflow-y-auto pr-1">
              <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-3">
                <div className="text-left overflow-hidden">
                  <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Nombre del beneficiario</div>
                  <div className="text-xs font-mono font-bold text-white truncate select-all mt-0.5">Angie milena Guzman Patino</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('Angie milena Guzman Patino', 'us_name')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${copiedField === 'us_name' ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30' : 'bg-white/10 hover:bg-white/20 text-zinc-200 hover:text-white border border-white/10'}`}
                >
                  {copiedField === 'us_name' ? <><CheckCircle className="w-3.5 h-3.5 text-white" /><span>¡Copiado!</span></> : <><span>Copiar</span><span className="text-[10px]">📋</span></>}
                </button>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-3">
                <div className="text-left overflow-hidden">
                  <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Tipo de cuenta</div>
                  <div className="text-xs font-mono font-bold text-white truncate select-all mt-0.5">Cuenta de cheques</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('Cuenta de cheques', 'us_type')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${copiedField === 'us_type' ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30' : 'bg-white/10 hover:bg-white/20 text-zinc-200 hover:text-white border border-white/10'}`}
                >
                  {copiedField === 'us_type' ? <><CheckCircle className="w-3.5 h-3.5 text-white" /><span>¡Copiado!</span></> : <><span>Copiar</span><span className="text-[10px]">📋</span></>}
                </button>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-3">
                <div className="text-left overflow-hidden">
                  <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Número de cuenta</div>
                  <div className="text-xs font-mono font-bold text-amber-300 truncate select-all mt-0.5">214880812209</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('214880812209', 'us_acc')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${copiedField === 'us_acc' ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30' : 'bg-white/10 hover:bg-white/20 text-zinc-200 hover:text-white border border-white/10'}`}
                >
                  {copiedField === 'us_acc' ? <><CheckCircle className="w-3.5 h-3.5 text-white" /><span>¡Copiado!</span></> : <><span>Copiar</span><span className="text-[10px]">📋</span></>}
                </button>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-3">
                <div className="text-left overflow-hidden">
                  <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Número de ruta (Routing)</div>
                  <div className="text-xs font-mono font-bold text-amber-300 truncate select-all mt-0.5">101019644</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('101019644', 'us_route')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${copiedField === 'us_route' ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30' : 'bg-white/10 hover:bg-white/20 text-zinc-200 hover:text-white border border-white/10'}`}
                >
                  {copiedField === 'us_route' ? <><CheckCircle className="w-3.5 h-3.5 text-white" /><span>¡Copiado!</span></> : <><span>Copiar</span><span className="text-[10px]">📋</span></>}
                </button>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-3">
                <div className="text-left overflow-hidden">
                  <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Nombre del banco</div>
                  <div className="text-xs font-mono font-bold text-white truncate select-all mt-0.5">Lead Bank</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('Lead Bank', 'us_bank')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${copiedField === 'us_bank' ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30' : 'bg-white/10 hover:bg-white/20 text-zinc-200 hover:text-white border border-white/10'}`}
                >
                  {copiedField === 'us_bank' ? <><CheckCircle className="w-3.5 h-3.5 text-white" /><span>¡Copiado!</span></> : <><span>Copiar</span><span className="text-[10px]">📋</span></>}
                </button>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-3">
                <div className="text-left overflow-hidden">
                  <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Dirección del banco</div>
                  <div className="text-xs font-mono font-bold text-white truncate select-all mt-0.5">1801 Main St., Kansas City, MO 64108</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('1801 Main St., Kansas City, MO 64108', 'us_addr')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${copiedField === 'us_addr' ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30' : 'bg-white/10 hover:bg-white/20 text-zinc-200 hover:text-white border border-white/10'}`}
                >
                  {copiedField === 'us_addr' ? <><CheckCircle className="w-3.5 h-3.5 text-white" /><span>¡Copiado!</span></> : <><span>Copiar</span><span className="text-[10px]">📋</span></>}
                </button>
              </div>
            </div>

            <a
              href={buildTransferTelegramLink('Transferencia USA Dollar')} onClick={(e) => { e.preventDefault(); handleDirectTelegramRedirect('USA_ACH', buildTransferTelegramLink('Transferencia USA Dollar')); }}
              target="_blank"
              rel="noreferrer"
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-blue-600 via-sky-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-extrabold text-xs uppercase tracking-wider shadow-lg shadow-blue-600/30 flex items-center justify-center gap-2 transition-all cursor-pointer mt-2"
            >
              <Send className="w-4 h-4 text-white animate-pulse" />
              <span>Enviar pantallazo a Telegram (@{TELEGRAM_USER})</span>
            </a>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════
            PANTALLA: Transferencia Bancaria Europa (EUR - SEPA)
        ═══════════════════════════════════════════════════════*/}
        {screen === 'bank_europe' && (
          <div className="p-5 sm:p-6 space-y-4">
            <div>
              <button onClick={() => setScreen('select')}
                className="text-xs text-zinc-400 hover:text-white flex items-center gap-1 mb-2.5 cursor-pointer transition-colors">
                ← Volver a métodos de pago
              </button>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-950/80 border border-amber-500/40 text-amber-300 text-xs font-bold mb-1.5">
                <span>🇪🇺 Europa — Transferencia SEPA (Euros)</span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-white leading-snug">{item.title}</h3>
              <p className="text-xl font-black text-amber-300 mt-0.5">
                {getFormattedModalPrice()}
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-indigo-950/40 border border-amber-500/30 text-amber-200 text-xs text-left leading-relaxed">
              💶 <strong className="text-white">Envía dinero utilizando estos detalles.</strong> Usa el botón <span className="text-amber-300 font-bold">Copiar 📋</span> en cada dato y envíame el comprobante por Telegram.
            </div>

            <div className="space-y-2 max-h-[38vh] overflow-y-auto pr-1">
              <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-3">
                <div className="text-left overflow-hidden">
                  <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Nombre del beneficiario</div>
                  <div className="text-xs font-mono font-bold text-white truncate select-all mt-0.5">Angie milena Guzman Patiño</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('Angie milena Guzman Patiño', 'eu_name')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${copiedField === 'eu_name' ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30' : 'bg-white/10 hover:bg-white/20 text-zinc-200 hover:text-white border border-white/10'}`}
                >
                  {copiedField === 'eu_name' ? <><CheckCircle className="w-3.5 h-3.5 text-white" /><span>¡Copiado!</span></> : <><span>Copiar</span><span className="text-[10px]">📋</span></>}
                </button>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-3">
                <div className="text-left overflow-hidden">
                  <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">IBAN</div>
                  <div className="text-xs font-mono font-bold text-amber-300 truncate select-all mt-0.5">NL21CLRB0044881567</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('NL21CLRB0044881567', 'eu_iban')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${copiedField === 'eu_iban' ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30' : 'bg-white/10 hover:bg-white/20 text-zinc-200 hover:text-white border border-white/10'}`}
                >
                  {copiedField === 'eu_iban' ? <><CheckCircle className="w-3.5 h-3.5 text-white" /><span>¡Copiado!</span></> : <><span>Copiar</span><span className="text-[10px]">📋</span></>}
                </button>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-3">
                <div className="text-left overflow-hidden">
                  <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">BIC / SWIFT</div>
                  <div className="text-xs font-mono font-bold text-amber-300 truncate select-all mt-0.5">CLRBNL2A053</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('CLRBNL2A053', 'eu_bic')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${copiedField === 'eu_bic' ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30' : 'bg-white/10 hover:bg-white/20 text-zinc-200 hover:text-white border border-white/10'}`}
                >
                  {copiedField === 'eu_bic' ? <><CheckCircle className="w-3.5 h-3.5 text-white" /><span>¡Copiado!</span></> : <><span>Copiar</span><span className="text-[10px]">📋</span></>}
                </button>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-3">
                <div className="text-left overflow-hidden">
                  <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Nombre del banco</div>
                  <div className="text-xs font-mono font-bold text-white truncate select-all mt-0.5">ClearBank Europe N.V.</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('ClearBank Europe N.V.', 'eu_bank')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${copiedField === 'eu_bank' ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30' : 'bg-white/10 hover:bg-white/20 text-zinc-200 hover:text-white border border-white/10'}`}
                >
                  {copiedField === 'eu_bank' ? <><CheckCircle className="w-3.5 h-3.5 text-white" /><span>¡Copiado!</span></> : <><span>Copiar</span><span className="text-[10px]">📋</span></>}
                </button>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-3">
                <div className="text-left overflow-hidden">
                  <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Dirección del banco</div>
                  <div className="text-xs font-mono font-bold text-white truncate select-all mt-0.5">Stadhouderskade 85, Amsterdam, 1073 AT</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('Stadhouderskade 85, Amsterdam, 1073 AT', 'eu_addr')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${copiedField === 'eu_addr' ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30' : 'bg-white/10 hover:bg-white/20 text-zinc-200 hover:text-white border border-white/10'}`}
                >
                  {copiedField === 'eu_addr' ? <><CheckCircle className="w-3.5 h-3.5 text-white" /><span>¡Copiado!</span></> : <><span>Copiar</span><span className="text-[10px]">📋</span></>}
                </button>
              </div>
            </div>

            <a
              href={buildTransferTelegramLink('Transferencia Europa SEPA')} onClick={(e) => { e.preventDefault(); handleDirectTelegramRedirect('EUROPE_SEPA', buildTransferTelegramLink('Transferencia Europa SEPA')); }}
              target="_blank"
              rel="noreferrer"
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-amber-600 via-indigo-700 to-blue-700 hover:from-amber-500 hover:to-blue-600 text-white font-extrabold text-xs uppercase tracking-wider shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 transition-all cursor-pointer mt-2"
            >
              <Send className="w-4 h-4 text-white animate-pulse" />
              <span>Enviar pantallazo a Telegram (@{TELEGRAM_USER})</span>
            </a>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════
            PANTALLA 3: Mercado Pago — esperando confirmación API
        ═══════════════════════════════════════════════════════*/}
        {screen === 'mp_pending' && (
          <div className="p-7 space-y-5 text-center">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-sky-400" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-white">Verificando pago en Mercado Pago...</h3>
              <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                Completa el pago en la ventana de Mercado Pago y vuelve aquí.<br />
                El contenido se liberará automáticamente al detectarse el pago.
              </p>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-2xl p-4 text-sm space-y-2">
              <div className="flex justify-between text-zinc-300">
                <span className="text-zinc-500">Producto</span>
                <span className="font-semibold truncate max-w-[180px]">{item.title}</span>
              </div>
              <div className="flex justify-between text-zinc-300">
                <span className="text-zinc-500">Monto</span>
                <span className="text-amber-400 font-bold">{getFormattedModalPrice()}</span>
              </div>
              <div className="flex justify-between text-zinc-300">
                <span className="text-zinc-500">Estado</span>
                <span className="text-sky-400 font-bold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-sky-400 animate-ping inline-block" />
                  Consultando API Mercado Pago
                </span>
              </div>
            </div>

            {errorMessage && (
              <div className="p-3 rounded-xl bg-red-950/80 border border-red-500/40 text-red-300 text-xs flex items-center gap-2 text-left">
                <AlertCircle className="w-4 h-4 shrink-0" /><span>{errorMessage}</span>
              </div>
            )}

            <div className="space-y-2.5">
              <button onClick={handleMpManualCheck} disabled={isLoading}
                className="w-full py-3 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50">
                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                Ya pagué — Verificar ahora
              </button>
              <button onClick={() => { setScreen('select'); setErrorMessage(''); }}
                className="w-full py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white text-xs transition-all cursor-pointer">
                ← Volver a métodos de pago
              </button>
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════
            PANTALLA 4: Mercado Pago — pago confirmado ✓
        ═══════════════════════════════════════════════════════*/}
        {screen === 'mp_success' && completedPurchase && (
          <div className="p-8 text-center space-y-6">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center">
              <CheckCircle className="w-10 h-10 text-emerald-400" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-300 text-xs font-semibold mb-2 border border-emerald-500/20">
                <Sparkles className="w-3.5 h-3.5" /> Pago Acreditado en Mercado Pago
              </div>
              <h3 className="text-2xl font-bold text-white">¡Contenido Desbloqueado!</h3>
              <p className="text-sm text-slate-400 mt-1">Pago confirmado para <span className="text-purple-400 font-semibold">@{item.creatorHandle}</span></p>
            </div>
            <div className="bg-slate-800/80 rounded-2xl p-4 border border-slate-700 text-left flex items-center gap-4">
              <img src={item.previewUrl} alt={item.title} className="w-14 h-14 rounded-xl object-cover shrink-0 border border-slate-600" />
              <div className="overflow-hidden">
                <h4 className="font-semibold text-sm text-white truncate">{item.title}</h4>
                <p className="text-xs text-slate-400 mt-0.5">{item.duration ? `Duración: ${item.duration}` : `Tamaño: ${item.fileSize}`}</p>
                <span className="text-xs text-emerald-400 font-medium">Confirmado — MERCADOPAGO</span>
              </div>
            </div>
            <a id="download-media-button"
              href={isColombia ? 'https://t.me/Angieguz69' : (completedPurchase.downloadUrl || item.downloadUrl || 'https://t.me/+BzLMicXEu3cxNDFh')}
              target="_blank" rel="noreferrer"
              className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 font-bold text-base shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 transition-all">
              <Send className="w-5 h-5 fill-slate-950" />
              Entrar al Grupo de Telegram VIP
            </a>
            <div className="text-xs text-slate-600 border-t border-slate-800 pt-2">
              Referencia: <code className="text-purple-400 font-mono">{completedPurchase.token}</code>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
