import React, { useState } from 'react';
import { Play, Share2, Check, Lock, Unlock, CheckCircle2, Instagram, Youtube, Video, Dumbbell, MessageCircle, ExternalLink, Sparkles, Image as ImageIcon, Film, Layers, ShoppingBag, Send, Download, Globe, Flame, Link as LinkIcon, Gift, Eye, Camera } from 'lucide-react';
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
  onOpenPurchaseModal,
}) => {
  const [filterType, setFilterType] = useState<'all' | 'video' | 'photo' | 'bundle'>('all');
  const [downloadedMediaIds, setDownloadedMediaIds] = useState<string[]>([]);
  const [lang, setLang] = useState<SupportedLanguage>('es');
  const [fetchedIntlGate, setFetchedIntlGate] = useState<boolean>(true);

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

  const [visitorCountry, setVisitorCountry] = useState<string>('');

  React.useEffect(() => {
    api.getVisitorLocation().then(loc => {
      if (loc && loc.countryCode) {
        setVisitorCountry(loc.countryCode);
        if (loc.countryCode.toUpperCase() !== 'CO') {
          setLang(detectLanguage(loc.countryCode));
        }
      }
    }).catch(() => {});
  }, []);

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
      // 1. Si ya reclamó su contenido gratis, bloquear para siempre
      if (localStorage.getItem('geolink_claimed_free_entry_item') === 'true') {
        return true;
      }
      // 2. Solo disponible en el primer ingreso: si ya ingresó en una sesión anterior, cambiar a normal
      const firstEntrySession = sessionStorage.getItem('geolink_first_entry_session_active');
      const storeEnteredBefore = localStorage.getItem('geolink_store_initial_entry_done');
      if (storeEnteredBefore === 'true' && !firstEntrySession) {
        return true;
      }
      // Marcar primera sesión activa
      sessionStorage.setItem('geolink_first_entry_session_active', 'true');
      localStorage.setItem('geolink_store_initial_entry_done', 'true');
      return false;
    } catch {
      return false;
    }
  });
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

  const filteredItems = sortedAllItems.filter((item) => {
    if (filterType === 'photo') return item.type === 'photo';
    if (filterType === 'video') return item.type === 'video';
    return true;
  });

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
        <div className="space-y-4 pt-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg sm:text-xl font-black text-zinc-900 flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-indigo-400" />
                <span>{isOutsideColombia ? t.storeSectionTitleInt : t.storeSectionTitle}</span>
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">{isOutsideColombia ? t.storeSectionSubInt : t.storeSectionSub}</p>
            </div>

            {/* Filtros */}
            <div className="flex items-center gap-1.5 bg-zinc-100 border border-zinc-200/80 p-1 rounded-2xl">
              <button
                onClick={() => setFilterType('all')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${filterType === 'all' ? 'bg-indigo-600 text-white shadow-md' : 'text-zinc-400 hover:text-white'}`}
              >
                {t.filterAll} ({sortedAllItems.length})
              </button>
              <button
                onClick={() => setFilterType('video')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${filterType === 'video' ? 'bg-indigo-600 text-white shadow-md' : 'text-zinc-400 hover:text-white'}`}
              >
                {t.filterVideos}
              </button>
              <button
                onClick={() => setFilterType('photo')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${filterType === 'photo' ? 'bg-indigo-600 text-white shadow-md' : 'text-zinc-400 hover:text-white'}`}
              >
                {t.filterPhotos}
              </button>
            </div>
          </div>

          {/* Notificación limpia de contenido explícito gratis incluido (SOLO si tiene acceso desbloqueado y aplica entrada) */}
          {(!hasClaimedFreeItem && hasStoreAccessUnlocked && (isColombia || effectiveInternationalGateEnabled)) && (
            <div className="px-4 py-3 rounded-2xl bg-gradient-to-r from-emerald-50 via-green-50 to-amber-50 border border-emerald-200/80 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs text-zinc-900 shadow-sm animate-fadeIn">
              <div className="flex items-center gap-2.5 text-center sm:text-left">
                <div className="w-8 h-8 rounded-full bg-emerald-500/15 flex items-center justify-center shrink-0">
                  <Gift className="w-4 h-4 text-emerald-600" />
                </div>
                <div>
                  <div className="font-extrabold text-zinc-900 text-xs sm:text-sm">
                    {lang === 'es'
                      ? '🎁 Elige tu contenido explícito gratis incluido con tu entrada'
                      : '🎁 Pick your free explicit content included with your pass'}
                  </div>
                  <div className="text-[11px] text-zinc-600">
                    {isColombia ? (
                      <span className="inline-flex items-center gap-1 flex-wrap">
                        <span>Toca el botón verde en tu favorito</span>
                        <span className="inline-flex items-center gap-1 font-bold">
                          (<CountryFlag countryCode="CO" fallbackEmoji="🇨🇴" size="xs" />
                          <span>$35.000 COP</span>)
                        </span>
                        <span>para recibirlo en privado.</span>
                      </span>
                    ) : (
                      (() => {
                        const maxFreeUsd = promoInternationalActive ? 5 : 10;
                        const dualCap = formatDualPrice(maxFreeUsd, visitorCountry);
                        return lang === 'es' ? (
                          <span className="inline-flex items-center gap-1 flex-wrap">
                            <span>Toca el botón verde en tu favorito</span>
                            <span className="inline-flex items-center gap-1 font-bold">
                              <span>(</span>
                              {!dualCap.isUsdNative ? (
                                <>
                                  <CountryFlag countryCode={dualCap.countryCode} fallbackEmoji={dualCap.flag} size="xs" />
                                  <span>{dualCap.localFormatted}</span>
                                  <span>·</span>
                                </>
                              ) : null}
                              <CountryFlag countryCode="US" fallbackEmoji="🇺🇸" size="xs" />
                              <span>${maxFreeUsd} USD</span>
                              <span>)</span>
                            </span>
                            <span>para recibirlo en privado.</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 flex-wrap">
                            <span>Tap the green button on your favorite</span>
                            <span className="inline-flex items-center gap-1 font-bold">
                              <span>(</span>
                              {!dualCap.isUsdNative ? (
                                <>
                                  <CountryFlag countryCode={dualCap.countryCode} fallbackEmoji={dualCap.flag} size="xs" />
                                  <span>{dualCap.localFormatted}</span>
                                  <span>·</span>
                                </>
                              ) : null}
                              <CountryFlag countryCode="US" fallbackEmoji="🇺🇸" size="xs" />
                              <span>${maxFreeUsd} USD</span>
                              <span>)</span>
                            </span>
                            <span>to receive it in private.</span>
                          </span>
                        );
                      })()
                    )}
                  </div>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full bg-emerald-600 text-white font-black text-[10px] uppercase tracking-wider shrink-0 shadow-xs">
                {lang === 'es' ? 'Toca botón verde' : 'Tap green button'}
              </span>
            </div>
          )}

          {/* GRID DE PRODUCTOS DE LA TIENDA (2 POR LÍNEA EN CELULARES Y PC) */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
            {filteredItems.map((item) => {
              // Estricto: Solo y exclusivamente en Colombia y con pago verificado por Mercado Pago API se desbloquea el grupo
              const isUnlocked = isColombia && unlockedMediaIds.includes(item.id);
              const prices = getCalculatedPrices(item.price, item.id);
              const isLatest = latest2VideoIds.includes(item.id);
              const maxFreeUsd = promoInternationalActive ? 5 : 10;
              const canShowFreeGift = !hasClaimedFreeItem && hasStoreAccessUnlocked && (isColombia || effectiveInternationalGateEnabled);

              // Entrada incluye bienvenida + 1 contenido a elección (<= $35.000 COP en Colombia, o <= $10 USD normal / <= $5 USD en promo fuera de Colombia)
              const isEligibleIncluded = canShowFreeGift && item.type !== 'bundle' && item.id !== 'acceso_full_cat_actual' && (
                isColombia
                  ? prices.finalNumericPrice <= 35000
                  : prices.finalNumericPrice <= maxFreeUsd + 0.01
              );

              // Blur 50% si el cobro de entrada fuera de Colombia está desactivado, 10% en caso contrario
              const useStrongBlur = !isUnlocked && isOutsideColombia && !effectiveInternationalGateEnabled;

              const handleCardClick = () => {
                if (isColombia && isUnlocked) {
                  // SÍ Y SOLO SÍ en Colombia y verificado por Mercado Pago API se redirige al grupo
                  const targetUrl = 'https://t.me/Angieguz69';
                  window.open(targetUrl, '_blank');
                } else if (isEligibleIncluded) {
                  // Reclamar 1 solo contenido gratis incluido con el acceso (sin comprobante)
                  try {
                    localStorage.setItem('geolink_claimed_free_entry_item', 'true');
                    setHasClaimedFreeItem(true);
                  } catch {}
                  const savedContact = (localStorage.getItem('geolink_visitor_contact') || '').trim();
                  const activeAccessCode = (localStorage.getItem('geolink_active_access_code') || '').trim();
                  const contactLine = savedContact ? `\n👤 Mi contacto: ${savedContact}` : '';
                  const codeLine = activeAccessCode ? `\n🔑 Código de acceso: ${activeAccessCode}` : '';
                  const mediaEmoji = item.type === 'video' ? '🎥' : '📸';
                  const claimMsg = encodeURIComponent(
                    lang === 'es'
                      ? `¡Hola Angelina! 💋 Ya tengo mi acceso y elegí este contenido explícito gratis incluido con mi entrada:\n\n${mediaEmoji} "${item.title}"${contactLine}${codeLine}`
                      : `Hi Angelina! 💋 I have my store access and picked this free explicit content included with my pass:\n\n${mediaEmoji} "${item.title}"${contactLine}${codeLine}`
                  );
                  // Redirección limpia y universal a Telegram (funciona al 100% en iOS Safari, Android y PC sin bloqueos)
                  const tgUrl = `https://t.me/Angieguz69?text=${claimMsg}`;
                  window.location.href = tgUrl;
                } else if (isColombia) {
                  // Para visitantes en Colombia: modal exclusivo con Mercado Pago y Nequi Llave Bre-B
                  onOpenPurchaseModal(item);
                } else if (paymentVisibility?.direct_telegram_mode) {
                  const finalPrice = promoInternationalActive ? getShiftedPromoPrice(item.price) : (globalDiscount > 0 ? (item.price * (1 - globalDiscount / 100)) : item.price);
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
                  // Fuera de Colombia: abrir modal para Stripe, PayPal o Transferencias
                  onOpenPurchaseModal(item);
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
                                  {lang === 'es' ? 'PEDIR GRATIS ↗' : 'GET FREE ↗'}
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
    </div>
  );
};
