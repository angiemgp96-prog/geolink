import React, { useState } from 'react';
import { Play, Share2, Check, Lock, Unlock, CheckCircle2, Instagram, Youtube, Video, Dumbbell, MessageCircle, ExternalLink, Sparkles, Image as ImageIcon, Film, Layers, ShoppingBag, Send, Download, Globe, Flame, Link as LinkIcon, Gift, Eye, Camera, X, Copy, CheckCircle, CreditCard } from 'lucide-react';
import { CreatorProfile, MediaItem, CustomLink } from '../types';
import { detectLanguage, TRANSLATIONS, SupportedLanguage } from '../data/translations';
import { api } from '../services/api';
import { BigoHlsPlayer } from './BigoHlsPlayer';
import { getStripePaymentUrl, getShiftedPromoPrice } from '../utils/stripeLinks';
import { formatDualPrice } from '../utils/currencyConverter';
import { CountryFlag } from './CountryFlag';

interface PublicCreatorViewProps {
  creator: CreatorProfile;
  mediaItems: MediaItem[];
  unlockedMediaIds?: string[];
  unlockedTokensMap?: Record<string, string>;
  internationalGateEnabled?: boolean;
  visitorCountryCode?: string;
  onOpenPurchaseModal: (item: MediaItem) => void;
}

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

export const PublicCreatorView: React.FC<PublicCreatorViewProps> = ({
  creator,
  mediaItems,
  unlockedMediaIds = [],
  unlockedTokensMap = {},
  internationalGateEnabled,
  visitorCountryCode,
  onOpenPurchaseModal,
}) => {
  const [filterType, setFilterType] = useState<'all' | 'free' | 'video' | 'photo' | 'bundle'>('all');
  const [downloadedMediaIds, setDownloadedMediaIds] = useState<string[]>([]);
  const [lang, setLang] = useState<SupportedLanguage>(() => (
    visitorCountryCode ? detectLanguage(visitorCountryCode) : 'es'
  ));
  const [fetchedIntlGate, setFetchedIntlGate] = useState<boolean>(true);

  // Estados de modales intuitivos para elegir contenido gratis o avisar si es adicional
  const [freeConfirmItem, setFreeConfirmItem] = useState<MediaItem | null>(null);
  const [freeClaimConfirmed, setFreeClaimConfirmed] = useState<boolean>(false);
  const [lastClaimUrl, setLastClaimUrl] = useState<string>('');
  const [lastClaimText, setLastClaimText] = useState<string>('');
  const [copiedClaimMsg, setCopiedClaimMsg] = useState<boolean>(false);
  const [additionalNoticeItem, setAdditionalNoticeItem] = useState<MediaItem | null>(null);

  // Animacion del Beso con efecto Zoom al entrar a la tienda (0.5s)
  const [showKiss, setShowKiss] = useState(false);
  const [isKissFading, setIsKissFading] = useState(false);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setIsKissFading(true);
    }, 500);
    const removeTimer = setTimeout(() => {
      setShowKiss(false);
    }, 850);
    return () => {
      clearTimeout(timer);
      clearTimeout(removeTimer);
    };
  }, []);

  const t = TRANSLATIONS[lang] || TRANSLATIONS.es;

  const [visitorCountry, setVisitorCountry] = useState<string>(() => (visitorCountryCode || '').toUpperCase());

  React.useEffect(() => {
    if (visitorCountryCode) {
      const code = visitorCountryCode.toUpperCase();
      setVisitorCountry(code);
      setLang(detectLanguage(code));
      return;
    }
    api.getVisitorLocation().then(loc => {
      if (loc && loc.countryCode) {
        const code = loc.countryCode.toUpperCase();
        setVisitorCountry(code);
        setLang(detectLanguage(code));
      }
    }).catch(() => {});
  }, [visitorCountryCode]);

  const [globalDiscount, setGlobalDiscount] = useState<number>(0);
  const [colombiaMultiplier, setColombiaMultiplier] = useState<number>(7);
  const [promoInternationalActive, setPromoInternationalActive] = useState<boolean>(false);
  const [promoColombiaActive, setPromoColombiaActive] = useState<boolean>(false);
  const [paymentVisibility, setPaymentVisibility] = useState<any>(null);
  const [bigoSettings, setBigoSettings] = useState<{ isLive: boolean; streamUrl: string }>({
    isLive: false,
    streamUrl: 'https://www.bigo.tv/es/sid/2525959848_1493541244_1775323289?c=7&p=2&t=0&b=690015288&h=angelinaguzman'
  });

  React.useEffect(() => {
    api.getPaymentMethodsVisibility().then(setPaymentVisibility).catch(() => {});
    api.getGlobalDiscount().then((res) => {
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

    api.getBigoLiveSettings().then(setBigoSettings).catch(() => {});
    if (typeof internationalGateEnabled !== 'boolean') {
      api.getInternationalGateSetting().then(setFetchedIntlGate).catch(() => {});
    }
  }, [internationalGateEnabled]);

  const effectiveInternationalGateEnabled = typeof internationalGateEnabled === 'boolean'
    ? internationalGateEnabled
    : fetchedIntlGate;

  const hasStoreAccessUnlocked = (() => {
    try {
      return (
        localStorage.getItem('geolink_colombia_page_unlocked') === 'true' ||
        localStorage.getItem('geolink_international_page_unlocked') === 'true' ||
        localStorage.getItem('geolink_usa_store_unlocked') === 'true'
      );
    } catch {
      return false;
    }
  })();

  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [copiedShareId, setCopiedShareId] = useState<string | null>(null);

  const handleShareItem = (itemId: string) => {
    try {
      const origin = window.location.origin;
      const pathname = window.location.pathname;
      const shareUrl = `${origin}${pathname}?media=${encodeURIComponent(itemId)}`;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(shareUrl);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = shareUrl;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedShareId(itemId);
      setTimeout(() => {
        setCopiedShareId(prev => (prev === itemId ? null : prev));
      }, 2000);
    } catch (err) {
      console.warn('Error sharing item:', err);
    }
  };
  const [hasClaimedFreeItem, setHasClaimedFreeItem] = useState<boolean>(() => {
    try {
      // Solo se marca como reclamado cuando el usuario confirma su elección y va a Telegram
      return localStorage.getItem('geolink_claimed_free_entry_item') === 'true';
    } catch {
      return false;
    }
  });

  const hasManualInviteGiftReady = (() => {
    try {
      return localStorage.getItem('geolink_manual_invite_gift_ready') === 'true';
    } catch {
      return false;
    }
  })();
  const visibleCardsRef = React.useRef<Set<string>>(new Set());

  React.useEffect(() => {
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return;

    let observer: IntersectionObserver | null = null;

    const initObserver = () => {
      const cardElements = document.querySelectorAll('[data-item-id]');
      if (!cardElements || cardElements.length === 0) return;

      visibleCardsRef.current.clear();

      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const itemId = entry.target.getAttribute('data-item-id');
            if (!itemId) return;

            if (entry.isIntersecting) {
              visibleCardsRef.current.add(itemId);
            } else {
              visibleCardsRef.current.delete(itemId);
            }
          });

          // Ensure strictly ONE lock is animated at any given time (topmost visible card in order)
          const visibleList = Array.from(visibleCardsRef.current);
          if (visibleList.length > 0) {
            const firstVisible = mediaItems.find((item) => visibleCardsRef.current.has(item.id));
            if (firstVisible) {
              setActiveCardId(firstVisible.id);
            } else {
              setActiveCardId(visibleList[0]);
            }
          } else {
            setActiveCardId(null);
          }
        },
        {
          threshold: 0.1,
          rootMargin: '0px 0px -5% 0px'
        }
      );

      cardElements.forEach((el) => observer?.observe(el));
    };

    initObserver();
    const timer = setTimeout(initObserver, 300);

    return () => {
      clearTimeout(timer);
      if (observer) observer.disconnect();
    };
  }, [mediaItems, filterType]);

  const isColombia = visitorCountry === 'CO';
  const isOutsideColombia = Boolean(visitorCountry) && visitorCountry.toUpperCase() !== 'CO';
  const mostExpensiveItemPrice = mediaItems.reduce((max, item) => Number(item.price) > max ? Number(item.price) : max, 0);
  const fullAccessBasePrice = mostExpensiveItemPrice > 0 ? mostExpensiveItemPrice + 20 : 50;

  const getCalculatedPrices = (basePrice: number, itemId?: string) => {
    const activeMult = colombiaMultiplier > 0 ? colombiaMultiplier : 1;
    const isFullAccess = itemId === 'acceso_full_cat_actual' || itemId?.includes('acceso_full');

    if (isColombia) {
      let origCop = 0;
      if (isFullAccess) {
        const maxItemBase = mediaItems.reduce((max, item) => item.price > max ? item.price : max, 0) || basePrice;
        origCop = Math.round(maxItemBase * activeMult * 3500) * 2;
      } else {
        origCop = Math.round(basePrice * activeMult * 3500);
      }

      let discCop = origCop;
      let hasDiscount = false;
      let discountLabel = '';

      if (promoColombiaActive) {
        discCop = Math.round(origCop * 0.8);
        hasDiscount = true;
        discountLabel = '20% OFF';
      }

      return {
        originalFormatted: `${origCop.toLocaleString('es-CO')} COP`,
        discountedFormatted: `${discCop.toLocaleString('es-CO')} COP`,
        finalNumericPrice: discCop,
        hasDiscount,
        discountPercent: promoColombiaActive ? 20 : 0,
        discountLabel
      };
    } else {
      const origUsd = basePrice;
      let discUsd = basePrice;
      let hasDiscount = false;
      let discountLabel = '';

      if (promoInternationalActive) {
        discUsd = getShiftedPromoPrice(basePrice);
        // Descuento visible sólo si bajó de precio (el mínimo de 5 permanece en 5)
        hasDiscount = discUsd < origUsd;
        discountLabel = 'PROMO';
      }

      return {
        originalFormatted: `${origUsd.toFixed(2)} USD`,
        discountedFormatted: `${discUsd.toFixed(2)} USD`,
        finalNumericPrice: discUsd,
        hasDiscount,
        discountPercent: promoInternationalActive && origUsd > 0 ? Math.round(((origUsd - discUsd) / origUsd) * 100) : 0,
        discountLabel
      };
    }
  };

  const getItemPrice = (basePrice: number) => {
    if (isColombia) {
      const activeMult = colombiaMultiplier > 0 ? colombiaMultiplier : 1;
      let baseCop = Math.round(basePrice * activeMult);
      if (promoColombiaActive) {
        return Math.round(baseCop * 0.8);
      }
      return baseCop;
    } else {
      if (promoInternationalActive) {
        return getShiftedPromoPrice(basePrice);
      }
      return basePrice;
    }
  };



  const uniqueMediaList = Array.from(
    new Map((mediaItems || []).map(item => [item.id, item])).values()
  );

  const sortedAllItems = uniqueMediaList
    .filter((item) => item.id !== 'acceso_full_cat_actual')
    .sort((a, b) => {
      const tA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return tB - tA;
    });

  const latest2VideoIds = sortedAllItems
    .filter((item) => item.type === 'video')
    .slice(0, 2)
    .map((v) => v.id);

  const maxFreeUsd = promoInternationalActive ? 5 : 10;
  const canShowFreeGift = !hasClaimedFreeItem && (
    hasManualInviteGiftReady ||
    (hasStoreAccessUnlocked && (isColombia || effectiveInternationalGateEnabled))
  );

  const isItemEligibleForFree = (item: MediaItem): boolean => {
    if (!canShowFreeGift) return false;
    if (item.type === 'bundle' || item.id === 'acceso_full_cat_actual') return false;
    const itemPrices = getCalculatedPrices(item.price, item.id);
    if (isColombia) {
      return itemPrices.finalNumericPrice <= 35000;
    }
    return itemPrices.finalNumericPrice <= maxFreeUsd + 0.01;
  };

  const freeEligibleItems = sortedAllItems.filter(isItemEligibleForFree);

  const filteredItems = sortedAllItems.filter((item) => {
    if (filterType === 'free') return isItemEligibleForFree(item);
    if (filterType === 'photo') return item.type === 'photo';
    if (filterType === 'video') return item.type === 'video';
    return true;
  });

  const proceedToNormalPurchase = (item: MediaItem) => {
    if (isColombia) {
      onOpenPurchaseModal(item);
    } else if (paymentVisibility?.direct_telegram_mode) {
      const finalPrice = promoInternationalActive
        ? getShiftedPromoPrice(item.price)
        : (globalDiscount > 0 ? (item.price * (1 - globalDiscount / 100)) : item.price);
      const stripeUrl = getStripePaymentUrl(Number(finalPrice));
      try {
        localStorage.setItem('geolink_pending_telegram_payment', JSON.stringify({
          mediaId: item.id,
          mediaTitle: item.title,
          amount: Number(finalPrice),
          currency: item.currency || 'USD',
          stripeUrl,
          timestamp: Date.now(),
        }));
      } catch {}
      window.open(stripeUrl, '_blank');
    } else {
      onOpenPurchaseModal(item);
    }
  };

  const buildFreeClaimDetails = (item: MediaItem) => {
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

    const rawText = (lang === 'es' ? linesEs : linesEn).join('\n');
    const tgUrl = `https://t.me/Angieguz69?text=${encodeURIComponent(rawText)}`;
    return { rawText, tgUrl };
  };

  const handleConfirmFreeClaim = (item: MediaItem) => {
    const { rawText, tgUrl } = buildFreeClaimDetails(item);
    try {
      localStorage.setItem('geolink_claimed_free_entry_item', 'true');
      localStorage.removeItem('geolink_manual_invite_gift_ready');
    } catch {}
    setHasClaimedFreeItem(true);
    setLastClaimText(rawText);
    setLastClaimUrl(tgUrl);
    setFreeClaimConfirmed(true);
    if (filterType === 'free') {
      setFilterType('all');
    }
    // Dar un instante para pintar la pantalla de confirmación y redirigir a Telegram
    setTimeout(() => {
      window.location.href = tgUrl;
    }, 180);
  };

  const fullAccessItem: MediaItem = {
    id: 'acceso_full_cat_actual',
    creatorId: creator.id,
    creatorHandle: creator.handle,
    title: t.fullAccessTitle,
    description: t.fullAccessDesc,
    type: 'bundle',
    price: fullAccessBasePrice,
    currency: 'USD',
    previewUrl: creator.avatar,
    downloadUrl: creator.avatar,
    fileSize: 'COMPLETO',
    duration: 'ILIMITADO',
    purchasesCount: 950,
    isFeatured: true,
    createdAt: new Date().toISOString(),
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-zinc-900 font-sans pb-24 selection:bg-rose-500 selection:text-white">
      {/* CUBIERTA DEL BESO CON EFECTO DE ZOOM (0.5s) */}
      {showKiss && (
        <div className={`fixed inset-0 z-50 bg-[#030712] flex items-center justify-center transition-opacity duration-350 ${isKissFading ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
          <div className="fixed top-[-20%] left-[-10%] w-[600px] h-[600px] bg-pink-600/20 rounded-full blur-[150px] pointer-events-none" />
          <div className="fixed bottom-[-20%] right-[-10%] w-[600px] h-[600px] bg-purple-600/20 rounded-full blur-[150px] pointer-events-none" />
          <div className="relative z-10 flex flex-col items-center justify-center">
            <div className="text-[120px] sm:text-[150px] drop-shadow-[0_0_40px_rgba(236,72,153,0.9)] animate-kiss-zoom filter select-none">
              💋
            </div>
          </div>
        </div>
      )}

      {/* HEADER BANNER TOP */}
      <div className="relative h-44 sm:h-72 w-full overflow-hidden bg-slate-900">
        <img
          src={creator.banner || 'https://i.ibb.co/p6ZJW8Wk/live3d-c570916489c4d38dcd714bf281e9e460.jpg'}
          alt={creator.name}
          fetchPriority="high"
          loading="eager"
          decoding="async"
          onError={(e) => {
            if (e.currentTarget.src !== 'https://i.postimg.cc/xC9NFRvT/Captura-de-pantalla-2026-09-06-050057-(1).jpg') {
              e.currentTarget.onerror = null;
              e.currentTarget.src = 'https://i.ibb.co/p6ZJW8Wk/live3d-c570916489c4d38dcd714bf281e9e460.jpg';
            }
          }}
          className="w-full h-full object-cover opacity-60 scale-105 transition-transform duration-1000 hover:scale-100"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/40 via-transparent to-[#030712]" />
      </div>

      {/* CONTAINER PRINCIPAL (PRIORIDAD TIENDA AL INICIAR) */}
      <div className="max-w-3xl mx-auto px-2.5 sm:px-6 relative z-10 -mt-10 sm:-mt-20">
        <div className="bg-white border border-zinc-200/80 rounded-3xl p-4 sm:p-7 text-center space-y-3 sm:space-y-4 shadow-sm">
          
          {/* Selector de Idioma */}
          <div className="flex justify-end">
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value as SupportedLanguage)}
              className="bg-zinc-100 text-xs font-bold text-zinc-700 border border-zinc-200 rounded-xl px-3 py-1 outline-none cursor-pointer hover:bg-zinc-200"
            >
              <option value="es">🇪🇸 ES</option>
              <option value="en">🇺🇸 EN</option>
              <option value="fr">🇫🇷 FR</option>
              <option value="pt">🇧🇷 PT</option>
              <option value="de">🇩🇪 DE</option>
              <option value="it">🇮🇹 IT</option>
            </select>
          </div>

          {/* TRANSMISIÓN EN VIVO BIGO LIVE (SUPERIOR SOBRE EL AVATAR CUANDO ESTÁ EN VIVO) */}
          {bigoSettings.isLive && (
            <div className="w-full mb-3 bg-gradient-to-b from-slate-900 via-zinc-900 to-slate-950 border-2 border-red-500/60 rounded-2xl sm:rounded-3xl p-2.5 sm:p-4 shadow-2xl shadow-red-500/20 text-left relative overflow-hidden">
              <div className="flex items-center justify-between gap-2 mb-2 pb-2 border-b border-red-500/20">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                  </span>
                  <span className="text-xs sm:text-sm font-black text-red-400 tracking-wider uppercase flex items-center gap-1">
                    🔴 TRANSMISIÓN EN VIVO AHORA · BIGO LIVE
                  </span>
                </div>
                <a
                  href={bigoSettings.streamUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-500/20 hover:bg-red-500/30 text-red-300 font-bold text-[10px] sm:text-xs border border-red-400/30 transition-all cursor-pointer"
                >
                  <span>Abrir en Bigo</span>
                  <ExternalLink className="w-3 h-3 text-red-300" />
                </a>
              </div>

              {/* Video Player Frame HLS Native (Solo el Video) */}
              <BigoHlsPlayer streamUrl={bigoSettings.streamUrl} />

              <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-400 font-medium">
                <span className="flex items-center gap-1 text-amber-300 font-bold">
                  🔥 Transmitiendo en directo @{creator.handle}
                </span>
                <span className="text-zinc-500 text-[10px]">Transmisión en tiempo real</span>
              </div>
            </div>
          )}

          {/* Avatar creador corregido (Badge libre sin cortarse) */}
          <div
            className="relative mx-auto w-20 h-20 sm:w-28 sm:h-28 -mt-12 sm:-mt-20 select-none"
            onContextMenu={(e) => e.preventDefault()}
          >
            <div className="w-full h-full rounded-full p-1 bg-gradient-to-tr from-rose-500 to-pink-500 shadow-lg overflow-hidden">
              <img
                src={creator.avatar || 'https://i.ibb.co/KS16WTg/live3d-73fe0d151f1a2cdd658d4e9e2245f583-1.jpg'}
                alt={creator.name}
                draggable="false"
                fetchPriority="high"
                loading="eager"
                decoding="async"
                onError={(e) => {
                  if (e.currentTarget.src !== 'https://i.postimg.cc/ZYGVK9h0/magnific-quita-el-tatuaje-dela-esp-Pi72JNz42C.png') {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = 'https://i.ibb.co/KS16WTg/live3d-73fe0d151f1a2cdd658d4e9e2245f583-1.jpg';
                  }
                }}
                className="w-full h-full object-cover rounded-full pointer-events-none select-none"
              />
            </div>
            {creator.badge && (
              <span className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 bg-rose-600 text-white text-[10px] sm:text-[11px] font-black uppercase px-3.5 py-0.5 rounded-full shadow-md whitespace-nowrap border-2 border-white z-30 tracking-wider">
                {creator.badge}
              </span>
            )}
          </div>

          {/* Nombre & Handle */}
          <div>
            <div className="flex items-center justify-center gap-1.5 text-xl sm:text-2xl font-black text-zinc-900 mt-2">
              <span>{creator.name}</span>
              <CheckCircle2 className="w-5 h-5 text-indigo-400 shrink-0 fill-indigo-400/20" />
            </div>
            <p className="text-xs text-rose-600 font-bold mt-0.5">@{creator.handle}</p>
          </div>

          {/* Bio */}
          <p className="text-xs sm:text-sm text-zinc-600 max-w-lg mx-auto leading-relaxed">
            {creator.bio}
          </p>

          {/* Franja intuitiva sobre entrega y confidencialidad */}
          <div className="pt-2 max-w-lg mx-auto w-full">
            <div className="px-3.5 py-2 rounded-xl bg-white border border-zinc-200/80 shadow-sm flex items-center justify-center gap-2 text-[11px] text-zinc-600 text-center font-medium">
              <Lock className="w-3 h-3 text-rose-400 shrink-0" />
              <span>Pago 100% discreto · Al pagar recibes tu contenido en privado o pides tu fantasía personalizada 💋</span>
            </div>
          </div>

          {/* 3. BOTÓN COMPACTO "DESBLOQUEAR TODO" ACCESO FULL (OCULTO) */}
          {/* Hidden as requested */}

        </div>

        {/* 4. TIENDA EXCLUSIVA (PRODUCTOS VISIBLES EN PRIMERA PANTALLA) */}
        <div id="store-catalog-section" className="space-y-4 pt-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <h2 className="text-lg sm:text-xl font-black text-zinc-900 flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-indigo-400" />
                <span>{isOutsideColombia ? t.storeSectionTitleInt : t.storeSectionTitle}</span>
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">{isOutsideColombia ? t.storeSectionSubInt : t.storeSectionSub}</p>
            </div>

            {/* Filtros */}
            <div className="flex items-center gap-1.5 bg-zinc-100 border border-zinc-200/80 p-1 rounded-2xl flex-wrap">
              <button
                onClick={() => setFilterType('all')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${filterType === 'all' ? 'bg-indigo-600 text-white shadow-md' : 'text-zinc-500 hover:text-zinc-900'}`}
              >
                {t.filterAll} ({sortedAllItems.length})
              </button>
              {canShowFreeGift && freeEligibleItems.length > 0 && (
                <button
                  onClick={() => setFilterType('free')}
                  className={`px-3 py-1 rounded-lg text-xs font-extrabold transition-all cursor-pointer flex items-center gap-1 ${filterType === 'free' ? 'bg-emerald-600 text-white shadow-md' : 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'}`}
                >
                  <Gift className="w-3 h-3 shrink-0" />
                  <span>{lang === 'es' ? `Gratis (${freeEligibleItems.length})` : `Free (${freeEligibleItems.length})`}</span>
                </button>
              )}
              <button
                onClick={() => setFilterType('video')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${filterType === 'video' ? 'bg-indigo-600 text-white shadow-md' : 'text-zinc-500 hover:text-zinc-900'}`}
              >
                {t.filterVideos}
              </button>
              <button
                onClick={() => setFilterType('photo')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${filterType === 'photo' ? 'bg-indigo-600 text-white shadow-md' : 'text-zinc-500 hover:text-zinc-900'}`}
              >
                {t.filterPhotos}
              </button>
            </div>
          </div>

          {/* Guía intuitiva de 2 pasos para reclamar el contenido GRATIS incluido con la entrada */}
          {canShowFreeGift && (
            <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-50 via-white to-green-50 border-2 border-emerald-300/90 shadow-md shadow-emerald-500/10 space-y-3 text-left animate-fadeIn">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-start gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                    <Gift className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-black text-zinc-900 text-sm sm:text-base leading-tight">
                      {lang === 'es'
                        ? 'Tu entrada incluye 1 contenido GRATIS a elección'
                        : 'Your entry pass includes 1 FREE content of your choice'}
                    </div>
                    <p className="text-[11px] sm:text-xs text-zinc-600 mt-0.5">
                      {isColombia ? (
                        <span className="inline-flex items-center gap-1 flex-wrap">
                          <span>Puedes elegir gratis cualquier video o pack de fotos de</span>
                          <span className="inline-flex items-center gap-1 font-extrabold text-emerald-700">
                            <CountryFlag countryCode="CO" fallbackEmoji="🇨🇴" size="xs" />
                            <span>$35.000 COP o menos</span>
                          </span>
                        </span>
                      ) : (
                        (() => {
                          const dualCap = formatDualPrice(maxFreeUsd, visitorCountry);
                          return lang === 'es' ? (
                            <span className="inline-flex items-center gap-1 flex-wrap">
                              <span>Puedes elegir gratis cualquier video o pack de fotos de</span>
                              <span className="inline-flex items-center gap-1 font-extrabold text-emerald-700">
                                {!dualCap.isUsdNative ? (
                                  <>
                                    <CountryFlag countryCode={dualCap.countryCode} fallbackEmoji={dualCap.flag} size="xs" />
                                    <span>{dualCap.localFormatted}</span>
                                    <span>(</span>
                                  </>
                                ) : null}
                                <CountryFlag countryCode="US" fallbackEmoji="🇺🇸" size="xs" />
                                <span>${maxFreeUsd} USD o menos</span>
                                {!dualCap.isUsdNative ? <span>)</span> : null}
                              </span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 flex-wrap">
                              <span>Pick any video or photo pack up to</span>
                              <span className="inline-flex items-center gap-1 font-extrabold text-emerald-700">
                                {!dualCap.isUsdNative ? (
                                  <>
                                    <CountryFlag countryCode={dualCap.countryCode} fallbackEmoji={dualCap.flag} size="xs" />
                                    <span>{dualCap.localFormatted}</span>
                                    <span>(</span>
                                  </>
                                ) : null}
                                <CountryFlag countryCode="US" fallbackEmoji="🇺🇸" size="xs" />
                                <span>${maxFreeUsd} USD</span>
                                {!dualCap.isUsdNative ? <span>)</span> : null}
                              </span>
                            </span>
                          );
                        })()
                      )}
                    </p>
                  </div>
                </div>

                {freeEligibleItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setFilterType(filterType === 'free' ? 'all' : 'free')}
                    className={`px-3.5 py-2 rounded-xl text-[11px] font-black uppercase tracking-wide shrink-0 cursor-pointer transition-all shadow-sm flex items-center justify-center gap-1.5 ${
                      filterType === 'free'
                        ? 'bg-zinc-900 text-white hover:bg-zinc-800'
                        : 'bg-emerald-600 text-white hover:bg-emerald-500'
                    }`}
                  >
                    <Gift className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {filterType === 'free'
                        ? (lang === 'es' ? `Ver todo el catálogo (${sortedAllItems.length})` : `Show full catalog (${sortedAllItems.length})`)
                        : (lang === 'es' ? `Ver solo los GRATIS (${freeEligibleItems.length})` : `Show FREE only (${freeEligibleItems.length})`)}
                    </span>
                  </button>
                )}
              </div>

              {/* 2 pasos súper simples para que nadie se enrede */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-emerald-200/70 text-[11px] sm:text-xs">
                <div className="flex items-start gap-2 bg-white/80 rounded-xl p-2.5 border border-emerald-100">
                  <span className="w-5 h-5 rounded-full bg-emerald-600 text-white font-black text-[10px] flex items-center justify-center shrink-0 mt-0.5">1</span>
                  <span className="text-zinc-700 leading-snug">
                    {lang === 'es'
                      ? <>Toca el botón verde <strong className="text-emerald-700">ELEGIR 1 GRATIS</strong> en tu favorito (los demás son adicionales de pago).</>
                      : <>Tap the green <strong className="text-emerald-700">PICK 1 FREE</strong> button on your favorite (higher priced ones are paid extras).</>}
                  </span>
                </div>
                <div className="flex items-start gap-2 bg-white/80 rounded-xl p-2.5 border border-emerald-100">
                  <span className="w-5 h-5 rounded-full bg-emerald-600 text-white font-black text-[10px] flex items-center justify-center shrink-0 mt-0.5">2</span>
                  <span className="text-zinc-700 leading-snug">
                    {lang === 'es'
                      ? <>Se abrirá mi <strong className="text-zinc-900">Telegram privado</strong> con tu elección lista: <strong className="text-emerald-700">solo dale Enviar</strong> y te lo paso por ahí 💋.</>
                      : <>My <strong className="text-zinc-900">private Telegram</strong> will open with your pick pre-filled: <strong className="text-emerald-700">just hit Send</strong> and I&apos;ll send it right over 💋.</>}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* GRID DE PRODUCTOS DE LA TIENDA (2 POR LÍNEA EN CELULARES Y PC) */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
            {filteredItems.map((item) => {
              // Estricto: Solo y exclusivamente en Colombia y con pago verificado por Mercado Pago API se desbloquea el grupo
              const isUnlocked = isColombia && unlockedMediaIds.includes(item.id);
              const prices = getCalculatedPrices(item.price, item.id);
              const isLatest = latest2VideoIds.includes(item.id);

              // Entrada incluye bienvenida + 1 contenido a elección (<= $35.000 COP en Colombia, o <= $10 USD normal / <= $5 USD en promo fuera de Colombia)
              const isEligibleIncluded = isItemEligibleForFree(item);

              // Blur 50% si el cobro de entrada fuera de Colombia está desactivado, 10% en caso contrario
              const useStrongBlur = !isUnlocked && isOutsideColombia && !effectiveInternationalGateEnabled;

              const handleCardClick = () => {
                if (isColombia && isUnlocked) {
                  // SÍ Y SOLO SÍ en Colombia y verificado por Mercado Pago API se redirige al grupo
                  const targetUrl = 'https://t.me/Angieguz69';
                  window.open(targetUrl, '_blank');
                } else if (isEligibleIncluded) {
                  // NUNCA envía a pagar: abre modal de confirmación claro que explica que irá a Telegram
                  setFreeClaimConfirmed(false);
                  setCopiedClaimMsg(false);
                  setFreeConfirmItem(item);
                } else if (canShowFreeGift && freeEligibleItems.length > 0) {
                  // Tiene regalo pendiente pero tocó un contenido adicional más caro: explicarle antes de cobrar
                  setAdditionalNoticeItem(item);
                } else {
                  proceedToNormalPurchase(item);
                }
              };

              const isMobileFocused = activeCardId === item.id;

              return (
                <div
                  key={item.id}
                  data-item-id={item.id}
                  onClick={handleCardClick}
                  className={`rounded-2xl sm:rounded-3xl overflow-hidden transition-all duration-300 flex flex-col group shadow-xl hover:-translate-y-1 cursor-pointer ${
                    isUnlocked
                      ? 'bg-gradient-to-b from-sky-950/60 to-slate-950 border-2 border-sky-500/60 hover:border-sky-400 shadow-sky-500/25'
                      : isEligibleIncluded
                      ? 'bg-white border-2 border-emerald-400/90 hover:border-emerald-500 shadow-md shadow-emerald-500/15'
                      : 'bg-white border border-zinc-200/80 hover:border-rose-400 shadow-sm hover:shadow-md'
                  }`}
                >
                  {/* Image Preview */}
                  <div className="relative aspect-[9/16] w-full overflow-hidden bg-zinc-950">
                    <img
                      src={LOCAL_PREVIEW_MAP[item.id] || item.previewUrl || FALLBACK_POSTIMG_MAP[item.id]}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        if (FALLBACK_POSTIMG_MAP[item.id] && e.currentTarget.src !== FALLBACK_POSTIMG_MAP[item.id]) {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = FALLBACK_POSTIMG_MAP[item.id];
                        }
                      }}
                      className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                        isUnlocked
                          ? 'opacity-100 blur-none'
                          : useStrongBlur
                          ? 'blur-[14px] scale-110 opacity-95'
                          : 'blur-[2px] scale-102 opacity-95'
                      }`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent" />

                    {/* Badges */}
                    <div className="absolute top-2 left-2 sm:top-3 sm:left-3 flex flex-wrap items-center gap-1 sm:gap-1.5 z-10">
                      {item.type === 'video' ? (
                        <span className="bg-slate-950/90 border border-indigo-400 text-white text-[9px] sm:text-[11px] font-black uppercase px-2 sm:px-3 py-1 rounded-full backdrop-blur-md flex items-center gap-1.5 shadow-md shadow-indigo-950/60 ring-1 ring-indigo-400/40">
                          <Play className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-indigo-400 fill-indigo-400 shrink-0" />
                          <span>VIDEO HD</span>
                        </span>
                      ) : (
                        <span className="bg-slate-950/90 border border-pink-400 text-white text-[9px] sm:text-[11px] font-black uppercase px-2 sm:px-3 py-1 rounded-full backdrop-blur-md flex items-center gap-1.5 shadow-md shadow-pink-950/60 ring-1 ring-pink-400/40">
                          <Camera className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-pink-400 shrink-0" />
                          <span>{lang === 'es' ? 'FOTOS / PACK' : 'PHOTOS / PACK'}</span>
                        </span>
                      )}

                      {isEligibleIncluded && !isUnlocked && (
                        <span className="bg-emerald-500 text-white text-[8px] sm:text-[10px] font-black uppercase px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full shadow-lg border border-emerald-200 flex items-center gap-1">
                          <Gift className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                          <span>{lang === 'es' ? 'INCLUIDO GRATIS' : 'INCLUDED FREE'}</span>
                        </span>
                      )}

                      {item.isExtraPremium && (
                        <span className="bg-gradient-to-r from-amber-500 via-amber-400 to-amber-600 text-slate-950 text-[8px] sm:text-[10px] font-black uppercase px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full shadow-lg border border-amber-300 flex items-center gap-1">
                          <span>💎 EXTRA</span>
                        </span>
                      )}

                      {prices.hasDiscount && (
                        <span className="bg-gradient-to-r from-rose-600 via-rose-500 to-amber-500 text-white text-[8px] sm:text-[10px] font-black uppercase px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full shadow-lg border border-amber-300/40 flex items-center gap-1 animate-pulse">
                          <span>🔥 {prices.discountLabel}</span>
                        </span>
                      )}


                      {isUnlocked ? (
                        <span className="bg-sky-500 text-slate-950 text-[8px] sm:text-[10px] font-black uppercase px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full shadow-lg flex items-center gap-1">
                          <Send className="w-2.5 h-2.5 sm:w-3 sm:h-3 fill-slate-950" />
                          <span>{t.unlockedBadge}</span>
                        </span>
                      ) : (
                        isLatest && (
                          <span className="bg-gradient-to-r from-rose-600 to-pink-600 text-white text-[8px] sm:text-[10px] font-black uppercase px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full shadow-lg flex items-center gap-1 animate-pulse">
                            <Flame className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-300 fill-amber-300" />
                            <span>{t.newBadge}</span>
                          </span>
                        )
                      )}
                    </div>

                    {/* Lock Overlay with Animated Open Lock & Unlock Badge on Hover & Single Focused Mobile Card */}
                    {!isUnlocked && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center p-2 sm:p-4 text-center pointer-events-none z-10">
                        <div className="flex flex-col items-center group-hover:scale-105 transition-all duration-300">
                          <span className="mb-1.5 px-2 py-0.5 rounded-full bg-rose-600/90 border border-rose-300/40 text-white text-[8px] sm:text-[10px] font-black uppercase tracking-wider shadow-lg">
                            {t.uncensoredTag}
                          </span>
                          <div className={`relative w-9 h-9 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-indigo-600/40 border border-indigo-400/60 flex items-center justify-center backdrop-blur-md shadow-lg shadow-indigo-600/30 group-hover:bg-gradient-to-br group-hover:from-amber-500/40 group-hover:to-indigo-600/60 group-hover:border-amber-400/80 group-hover:shadow-amber-500/40 transition-all duration-300 ${
                            isMobileFocused ? 'mobile-active-box' : ''
                          }`}>
                            {/* Closed Lock */}
                            <Lock className={`w-4 h-4 sm:w-6 sm:h-6 text-indigo-200 transition-all duration-300 group-hover:opacity-0 group-hover:scale-50 group-hover:-rotate-12 absolute ${
                              isMobileFocused ? 'mobile-active-closed-lock' : ''
                            }`} />
                            
                            {/* Open Lock */}
                            <Unlock className={`w-4 h-4 sm:w-6 sm:h-6 text-amber-300 opacity-0 scale-50 rotate-12 group-hover:opacity-100 group-hover:scale-110 group-hover:rotate-0 transition-all duration-300 ease-out absolute ${
                              isMobileFocused ? 'mobile-active-open-lock' : ''
                            }`} />
                          </div>

                          {/* "Unlock" Badge sliding up on hover & mobile focus */}
                          <span className={`mt-1 sm:mt-2 opacity-0 group-hover:opacity-100 transform translate-y-2 group-hover:translate-y-0 transition-all duration-300 ease-out bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 text-slate-950 text-[9px] sm:text-[11px] font-black uppercase px-2 sm:px-3 py-0.5 sm:py-1 rounded-full shadow-lg shadow-amber-400/40 tracking-wider border border-amber-200/80 flex items-center gap-1 ${
                            isMobileFocused ? 'mobile-active-badge' : ''
                          }`}>
                            {isEligibleIncluded ? (
                              <>
                                <Gift className="w-2.5 h-2.5 sm:w-3 sm:h-3 stroke-[2.5] text-amber-300" />
                                <span>{isColombia ? 'Elegir gratis' : 'Claim Free'}</span>
                              </>
                            ) : (
                              <>
                                <ShoppingBag className="w-2.5 h-2.5 sm:w-3 sm:h-3 stroke-[2.5]" />
                                <span>{t.buyBtn}</span>
                              </>
                            )}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Body Info */}
                  <div className="p-2.5 sm:p-4 flex-1 flex flex-col justify-between space-y-2 sm:space-y-3">
                    <div>
                      <h3 className={`font-extrabold text-xs sm:text-base line-clamp-1 transition-colors ${
                        isUnlocked ? 'text-sky-300 group-hover:text-sky-200' : 'text-zinc-900 group-hover:text-rose-600'
                      }`}>
                        {item.title}
                      </h3>
                      {item.description && (
                        <p className="text-[10px] sm:text-xs text-zinc-500 line-clamp-1 sm:line-clamp-2 mt-0.5 sm:mt-1 leading-relaxed">
                          {item.description}
                        </p>
                      )}
                    </div>



                    {/* Meta Info & Price */}
                    <div className="pt-2 border-t border-zinc-100 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-0">
                      <div className="text-left">
                        <div className="text-[9px] sm:text-[10px] text-zinc-400 font-medium">
                          {isUnlocked ? 'Estado:' : 'Precio:'}
                        </div>

                        {isUnlocked ? (
                          <span className="text-[10px] sm:text-xs font-black text-emerald-400 uppercase tracking-wide">
                            Comprado
                          </span>
                        ) : !isOutsideColombia ? (
                          /* 🇨🇴 COLOMBIA */
                          <div>
                            <div className="flex items-baseline gap-1.5">
                              <span className="text-sm sm:text-lg font-black text-zinc-900 flex items-center gap-1.5">
                                <CountryFlag countryCode="CO" fallbackEmoji="🇨🇴" size="sm" />
                                <span>{prices.hasDiscount ? prices.discountedFormatted : prices.originalFormatted}</span>
                              </span>
                              {prices.hasDiscount && (
                                <span className="line-through text-[9px] sm:text-xs text-rose-400 opacity-80 font-bold inline-flex items-center gap-1">
                                  <CountryFlag countryCode="CO" fallbackEmoji="🇨🇴" size="xs" />
                                  <span>{prices.originalFormatted}</span>
                                </span>
                              )}
                            </div>
                          </div>
                        ) : (
                          /* 🌍 FUERA DE COLOMBIA */
                          (() => {
                            const finalPriceUsd = prices.hasDiscount ? (promoInternationalActive ? getShiftedPromoPrice(item.price) : item.price) : item.price;
                            const dual = formatDualPrice(finalPriceUsd, visitorCountry);
                            const origDual = prices.hasDiscount ? formatDualPrice(item.price, visitorCountry) : null;

                            if (!dual.isUsdNative) {
                              return (
                                <div>
                                  {/* Resaltar valor local del país primero en grande con bandera oficial */}
                                  <div className="flex items-baseline gap-1.5">
                                    <span className="text-sm sm:text-lg font-black text-zinc-900 flex items-center gap-1.5">
                                      <CountryFlag countryCode={dual.countryCode} fallbackEmoji={dual.flag} size="sm" />
                                      <span>{dual.localFormatted}</span>
                                    </span>
                                    {origDual && (
                                      <span className="line-through text-[9px] sm:text-xs text-rose-400 opacity-80 font-bold inline-flex items-center gap-1">
                                        <CountryFlag countryCode={origDual.countryCode} fallbackEmoji={origDual.flag} size="xs" />
                                        <span>{origDual.localFormatted}</span>
                                      </span>
                                    )}
                                  </div>

                                  {/* Y abajo en secundario los dólares con bandera de USA */}
                                  <div className="text-[10px] sm:text-[11px] font-bold text-zinc-500 flex items-center gap-1.5 mt-0.5" title={dual.rateNotice}>
                                    <CountryFlag countryCode="US" fallbackEmoji="🇺🇸" size="xs" />
                                    <span>{dual.usdFormatted}</span>
                                    {prices.hasDiscount && (
                                      <span className="line-through text-[9px] text-zinc-400 font-medium">
                                        USD {item.price.toFixed(2)}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            } else {
                              return (
                                <div>
                                  <div className="flex items-baseline gap-1.5">
                                    <span className="text-sm sm:text-lg font-black text-zinc-900 flex items-center gap-1.5">
                                      <CountryFlag countryCode="US" fallbackEmoji="🇺🇸" size="sm" />
                                      <span>{dual.usdFormatted}</span>
                                    </span>
                                    {prices.hasDiscount && (
                                      <span className="line-through text-[9px] sm:text-xs text-rose-400 opacity-80 font-bold">
                                        USD {item.price.toFixed(2)}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            }
                          })()
                        )}
                      </div>

                      {/* Unlock Button */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCardClick();
                        }}
                        className={`w-full sm:w-auto justify-center py-2 sm:py-2.5 px-3 sm:px-4 rounded-xl font-black text-[11px] sm:text-xs flex items-center gap-1.5 transition-all shadow-lg cursor-pointer ${
                          isUnlocked
                            ? 'bg-gradient-to-r from-sky-500 via-sky-400 to-emerald-400 text-slate-950 shadow-sky-500/30 hover:scale-105'
                            : isEligibleIncluded
                            ? 'bg-gradient-to-r from-emerald-500 via-green-500 to-emerald-600 hover:from-emerald-400 hover:to-green-500 text-white shadow-xl shadow-emerald-500/40 hover:scale-105 border-2 border-emerald-300 ring-2 ring-emerald-400/30 animate-pulse'
                            : 'bg-gradient-to-r from-rose-600 via-pink-600 to-indigo-600 hover:from-rose-500 hover:to-indigo-500 text-white shadow-rose-600/35 hover:scale-105 border border-pink-400/30'
                        }`}
                      >
                        {isUnlocked ? (
                          <>
                            <Send className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-slate-950" />
                            <span>{t.viewTelegramBtn}</span>
                          </>
                        ) : (
                          <>
                            {isEligibleIncluded ? (
                              <>
                                <Gift className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-200 shrink-0" />
                                <span className="font-extrabold uppercase tracking-wide">
                                  {lang === 'es' ? 'ELEGIR 1 GRATIS' : 'PICK 1 FREE'}
                                </span>
                              </>
                            ) : (
                              <>
                                <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-200 shrink-0" />
                                <span>{t.buyBtn}</span>
                              </>
                            )}
                          </>
                        )}
                      </button>
                    </div>

                    {/* Botón de Compartir Enlace Directo */}
                    <div className="pt-2 border-t border-zinc-100 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleShareItem(item.id);
                        }}
                        className="w-full py-1.5 px-3 rounded-xl bg-zinc-50 hover:bg-zinc-100 text-zinc-600 hover:text-zinc-900 border border-zinc-200/80 font-bold text-[10px] sm:text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs"
                        title="Copiar enlace directo de este contenido"
                      >
                        {copiedShareId === item.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="text-emerald-700 font-extrabold">¡Enlace copiado! 📋</span>
                          </>
                        ) : (
                          <>
                            <Share2 className="w-3.5 h-3.5 text-zinc-500" />
                            <span>Compartir</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>

      {/* MODAL 1: CONFIRMACIÓN CLARA DE CONTENIDO GRATIS INCLUIDO (NUNCA ENVÍA A PAGAR) */}
      {freeConfirmItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-md overflow-y-auto"
          onClick={() => setFreeConfirmItem(null)}
        >
          <div
            className="w-full max-w-md bg-white border border-zinc-200 rounded-3xl shadow-2xl overflow-hidden my-auto text-zinc-900 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setFreeConfirmItem(null)}
              className="absolute top-3.5 right-3.5 z-20 w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-600 hover:text-zinc-900 flex items-center justify-center cursor-pointer border border-zinc-200"
            >
              <X className="w-4 h-4" />
            </button>

            {!freeClaimConfirmed ? (
              <div className="p-5 sm:p-6 space-y-4">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 border border-emerald-200 text-emerald-700 text-[10px] font-black uppercase tracking-wider">
                  <Gift className="w-3.5 h-3.5" />
                  <span>{lang === 'es' ? 'Contenido GRATIS incluido con tu entrada' : 'FREE content included with your pass'}</span>
                </div>

                {/* Preview y detalle de lo que eligió */}
                <div className="flex items-start gap-3 p-3 rounded-2xl bg-zinc-50 border border-zinc-200">
                  <img
                    src={LOCAL_PREVIEW_MAP[freeConfirmItem.id] || freeConfirmItem.previewUrl || FALLBACK_POSTIMG_MAP[freeConfirmItem.id]}
                    alt={freeConfirmItem.title}
                    className="w-16 h-20 rounded-xl object-cover shrink-0 border border-zinc-300 blur-[1px]"
                  />
                  <div className="text-left min-w-0 flex-1 space-y-1">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                      freeConfirmItem.type === 'video' ? 'bg-indigo-100 text-indigo-700' : 'bg-pink-100 text-pink-700'
                    }`}>
                      {freeConfirmItem.type === 'video' ? <Play className="w-2.5 h-2.5 fill-indigo-700" /> : <Camera className="w-2.5 h-2.5" />}
                      <span>{freeConfirmItem.type === 'video' ? 'VIDEO HD' : (lang === 'es' ? 'FOTOS / PACK' : 'PHOTOS / PACK')}</span>
                    </span>
                    <h3 className="font-black text-sm sm:text-base text-zinc-900 leading-tight">{freeConfirmItem.title}</h3>
                    {freeConfirmItem.description && (
                      <p className="text-[11px] text-zinc-600 line-clamp-2 leading-snug">{freeConfirmItem.description}</p>
                    )}
                    <div className="text-xs font-black text-emerald-600">
                      {lang === 'es' ? 'Valor: $0 (Incluido con tu acceso)' : 'Price: $0 (Included with your pass)'}
                    </div>
                  </div>
                </div>

                {/* Explicación paso a paso de lo que va a pasar */}
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200/80 space-y-1.5 text-left text-xs">
                  <div className="font-extrabold text-emerald-900 flex items-center gap-1.5">
                    <Send className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{lang === 'es' ? '¿Qué pasará al confirmar?' : 'What happens next?'}</span>
                  </div>
                  <p className="text-zinc-700 leading-relaxed">
                    {lang === 'es'
                      ? <>Se abrirá mi <strong>Telegram privado (@Angieguz69)</strong> con el nombre y descripción de este contenido ya escritos. <strong>Solo presiona ENVIAR</strong> y te lo paso ahí mismo en privado 💋.</>
                      : <>My <strong>private Telegram (@Angieguz69)</strong> will open with this item&apos;s title and description pre-filled. <strong>Just press SEND</strong> and I&apos;ll send it to you right away in private 💋.</>}
                  </p>
                  <p className="text-[11px] text-emerald-800 font-semibold">
                    {lang === 'es'
                      ? 'Nota: No tienes que pagar nada más. Puedes elegir 1 contenido gratis con este enlace de acceso.'
                      : 'Note: No extra payment needed. You can pick 1 free item with this access link.'}
                  </p>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => handleConfirmFreeClaim(freeConfirmItem)}
                    className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-500 via-green-500 to-emerald-600 hover:from-emerald-400 hover:to-green-500 text-white font-black text-xs sm:text-sm shadow-xl shadow-emerald-500/30 flex items-center justify-center gap-2 cursor-pointer transition-all hover:scale-[1.01]"
                  >
                    <Send className="w-4 h-4 shrink-0" />
                    <span>{lang === 'es' ? 'CONFIRMAR Y PEDIRLO EN TELEGRAM' : 'CONFIRM & REQUEST ON TELEGRAM'}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setFreeConfirmItem(null)}
                    className="w-full py-2.5 px-4 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-bold text-xs cursor-pointer transition-all"
                  >
                    {lang === 'es' ? '← Cambiar y elegir otro contenido' : '← Back & pick a different item'}
                  </button>
                </div>
              </div>
            ) : (
              /* Pantalla post-confirmación para que NUNCA queden sin saber qué pasó */
              <div className="p-5 sm:p-6 space-y-4 text-center">
                <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-100 border border-emerald-200 flex items-center justify-center">
                  <CheckCircle className="w-7 h-7 text-emerald-600" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-black text-lg text-zinc-900">
                    {lang === 'es' ? '¡Elección confirmada! 💋' : 'Selection confirmed! 💋'}
                  </h3>
                  <p className="text-xs text-zinc-600 leading-relaxed">
                    {lang === 'es'
                      ? <>Si Telegram no se abrió automáticamente, toca el botón verde de abajo y presiona <strong>ENVIAR</strong> en mi chat (@Angieguz69) para entregarte tu contenido en privado.</>
                      : <>If Telegram didn&apos;t open automatically, tap the green button below and hit <strong>SEND</strong> in my chat (@Angieguz69) so I can send your content privately.</>}
                  </p>
                </div>

                {/* Mensaje preparado visible + botón copiar por si el navegador bloquea t.me */}
                <div className="p-3 rounded-2xl bg-zinc-50 border border-zinc-200 text-left space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase text-zinc-500">
                      {lang === 'es' ? 'Tu mensaje listo para Telegram:' : 'Your message ready for Telegram:'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          navigator.clipboard.writeText(lastClaimText);
                          setCopiedClaimMsg(true);
                          setTimeout(() => setCopiedClaimMsg(false), 2000);
                        } catch {}
                      }}
                      className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-100 flex items-center gap-1 cursor-pointer"
                    >
                      {copiedClaimMsg ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedClaimMsg ? (lang === 'es' ? 'Copiado' : 'Copied') : (lang === 'es' ? 'Copiar' : 'Copy')}</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-zinc-700 whitespace-pre-line leading-snug max-h-32 overflow-y-auto">
                    {lastClaimText}
                  </p>
                </div>

                <div className="space-y-2">
                  <a
                    href={lastClaimUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-black text-xs sm:text-sm shadow-lg flex items-center justify-center gap-2 transition-all"
                  >
                    <Send className="w-4 h-4 shrink-0" />
                    <span>{lang === 'es' ? 'ABRIR TELEGRAM AHORA (@Angieguz69)' : 'OPEN TELEGRAM NOW (@Angieguz69)'}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setFreeConfirmItem(null)}
                    className="w-full py-2 px-4 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-600 font-bold text-xs cursor-pointer"
                  >
                    {lang === 'es' ? 'Seguir viendo la tienda' : 'Continue browsing store'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL 2: AVISO CLARO SI TOCA UN CONTENIDO ADICIONAL MIENTRAS TIENE SU REGALO GRATIS PENDIENTE */}
      {additionalNoticeItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-md overflow-y-auto"
          onClick={() => setAdditionalNoticeItem(null)}
        >
          <div
            className="w-full max-w-md bg-white border border-zinc-200 rounded-3xl shadow-2xl overflow-hidden my-auto text-zinc-900 relative p-5 sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setAdditionalNoticeItem(null)}
              className="absolute top-3.5 right-3.5 z-20 w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-600 hover:text-zinc-900 flex items-center justify-center cursor-pointer border border-zinc-200"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 border border-amber-200 text-amber-800 text-[10px] font-black uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{lang === 'es' ? 'Contenido adicional' : 'Paid extra content'}</span>
            </div>

            <div className="text-left space-y-1.5">
              <h3 className="font-black text-base sm:text-lg text-zinc-900 leading-tight">
                {lang === 'es'
                  ? 'Este contenido es adicional a tu entrada'
                  : 'This item is an extra outside your free pass'}
              </h3>
              <p className="text-xs text-zinc-600 leading-relaxed">
                {(() => {
                  const itemPrices = getCalculatedPrices(additionalNoticeItem.price, additionalNoticeItem.id);
                  if (isColombia) {
                    const priceText = itemPrices.hasDiscount ? itemPrices.discountedFormatted : itemPrices.originalFormatted;
                    return (
                      <>
                        Tu entrada incluye <strong>1 contenido gratis de hasta $35.000 COP</strong>.{' '}
                        <strong>&ldquo;{additionalNoticeItem.title}&rdquo;</strong> cuesta <strong>{priceText}</strong> y es adicional. ¿Qué prefieres hacer?
                      </>
                    );
                  }
                  const dualItem = formatDualPrice(itemPrices.finalNumericPrice, visitorCountry);
                  const dualCap = formatDualPrice(maxFreeUsd, visitorCountry);
                  const itemLabel = !dualItem.isUsdNative ? `${dualItem.localFormatted} ($${itemPrices.finalNumericPrice.toFixed(2)} USD)` : `$${itemPrices.finalNumericPrice.toFixed(2)} USD`;
                  const capLabel = !dualCap.isUsdNative ? `${dualCap.localFormatted} ($${maxFreeUsd} USD)` : `$${maxFreeUsd} USD`;
                  return lang === 'es' ? (
                    <>
                      Tu entrada incluye <strong>1 contenido gratis de hasta {capLabel}</strong>.{' '}
                      <strong>&ldquo;{additionalNoticeItem.title}&rdquo;</strong> cuesta <strong>{itemLabel}</strong> y es adicional. ¿Qué prefieres hacer?
                    </>
                  ) : (
                    <>
                      Your entry pass includes <strong>1 free item up to {capLabel}</strong>.{' '}
                      <strong>&ldquo;{additionalNoticeItem.title}&rdquo;</strong> is <strong>{itemLabel}</strong> (paid extra). What would you like to do?
                    </>
                  );
                })()}
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setAdditionalNoticeItem(null);
                  setFilterType('free');
                  try {
                    document.getElementById('store-catalog-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  } catch {}
                }}
                className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-500 via-green-500 to-emerald-600 hover:from-emerald-400 hover:to-green-500 text-white font-black text-xs sm:text-sm shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                <Gift className="w-4 h-4 text-amber-200 shrink-0" />
                <span>
                  {isColombia
                    ? 'Elegir mi contenido GRATIS (hasta $35.000 COP)'
                    : (lang === 'es'
                      ? `Elegir mi contenido GRATIS (hasta $${maxFreeUsd} USD)`
                      : `Pick my FREE content (up to $${maxFreeUsd} USD)`)}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const chosen = additionalNoticeItem;
                  setAdditionalNoticeItem(null);
                  proceedToNormalPurchase(chosen);
                }}
                className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-rose-600 via-pink-600 to-indigo-600 hover:from-rose-500 hover:to-indigo-500 text-white font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                <CreditCard className="w-4 h-4 shrink-0" />
                <span>{lang === 'es' ? 'Quiero pagar este contenido adicional' : 'Pay for this extra item'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
