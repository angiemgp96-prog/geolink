import React, { useState, useEffect, useRef } from 'react';
import { CreatorProfile, MediaItem, VisitorLocation, PurchaseRecord } from './types';
import { api } from './services/api';
import { HeaderBar } from './components/HeaderBar';
import { GeoBlockingBanner } from './components/GeoBlockingBanner';
import { PublicCreatorView } from './components/PublicCreatorView';
import { CleanStripeProfileView } from './components/CleanStripeProfileView';
import { CreatorDashboard } from './components/CreatorDashboard';
import { PurchaseModal } from './components/PurchaseModal';
import { NewCreatorModal } from './components/NewCreatorModal';
import { AdminLoginModal } from './components/AdminLoginModal';
import { VisitorLeadModal } from './components/VisitorLeadModal';
import { ColombiaAccessGate } from './components/ColombiaAccessGate';
import { InternationalAccessGate } from './components/InternationalAccessGate';
import { UsaOnlyFansView } from './components/UsaOnlyFansView';
import { StripePendingReceiptModal, PendingStripePayment } from './components/StripePendingReceiptModal';
import { INITIAL_CREATORS, INITIAL_MEDIA_ITEMS } from './data/mockData';
import { Lock } from 'lucide-react';

// Lista de códigos de países de Europa
const EUROPE_AND_NORTH_AMERICA_CODES = new Set([
  'CA',
  'MX',
  'ES', 'FR', 'DE', 'IT', 'GB', 'PT', 'NL', 'BE', 'CH', 'AT', 'SE', 'NO', 'DK', 'FI',
  'IE', 'PL', 'CZ', 'RO', 'GR', 'HU', 'UA', 'RU', 'TR', 'BG', 'HR', 'SK', 'RS', 'SI',
  'LT', 'LV', 'EE', 'LU', 'IS', 'CY', 'MT', 'AL', 'BA', 'ME', 'MK', 'MD', 'BY', 'AD',
  'LI', 'MC', 'SM', 'VA'
]);

export default function App() {
  const [isAppReady, setIsAppReady] = useState<boolean>(false);

  const [creators, setCreators] = useState<CreatorProfile[]>(INITIAL_CREATORS);
  const [currentCreator, setCurrentCreator] = useState<CreatorProfile>(INITIAL_CREATORS[0]);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>(INITIAL_MEDIA_ITEMS);
  const [isVisitorLeadModalOpen, setIsVisitorLeadModalOpen] = useState<boolean>(false);
  const [visitorContact, setVisitorContact] = useState<string>('');

  const [visitorLocation, setVisitorLocation] = useState<VisitorLocation>(() => ({
    ip: '',
    countryCode: 'US',
    countryName: 'Estados Unidos',
    city: 'Detecting...',
  }));

  const [simulatedCountry, setSimulatedCountry] = useState<string>('');
  const [accessAllowed, setAccessAllowed] = useState<boolean>(true);
  const [accessInfo, setAccessInfo] = useState<{
    visitorCountry: string;
    visitorCountryName: string;
    blockedMessage?: string;
  }>(() => ({
    visitorCountry: 'US',
    visitorCountryName: 'Estados Unidos',
  }));

  // Admin Mode Controls (Public visitors do NOT see internal controls by default)
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(false);
  const [isAdminLoginModalOpen, setIsAdminLoginModalOpen] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<'public' | 'dashboard'>('public');
  const [selectedMediaForPurchase, setSelectedMediaForPurchase] = useState<MediaItem | null>(null);
  const [pendingStripePayment, setPendingStripePayment] = useState<PendingStripePayment | null>(null);

  // Auto-abrir modal de compra si se ingresa con enlace directo ?media=<id> o ?item=<id>
  useEffect(() => {
    if (!isAppReady || !mediaItems || mediaItems.length === 0) return;
    try {
      const params = new URLSearchParams(window.location.search);
      const targetId = params.get('media') || params.get('item');
      if (targetId) {
        if (targetId === 'acceso_full_cat_actual' || targetId === 'vip' || targetId === 'full') {
          const fullItem: MediaItem = {
            id: 'acceso_full_cat_actual',
            creatorId: currentCreator.id,
            creatorHandle: currentCreator.handle,
            title: 'Acceso Total a Contenidos VIP',
            description: 'Acceso ilimitado a todos los videos y fotos exclusivos',
            type: 'bundle',
            price: 50,
            currency: 'USD',
            previewUrl: currentCreator.avatar,
            downloadUrl: currentCreator.avatar,
            isFeatured: true,
            createdAt: new Date().toISOString()
          };
          setSelectedMediaForPurchase(fullItem);
          return;
        }
        const found = mediaItems.find(m => String(m.id) === String(targetId));
        if (found) {
          setSelectedMediaForPurchase(found);
        }
      }
    } catch {}
  }, [isAppReady, mediaItems]);

  const checkAndOpenPendingStripePayment = async () => {
    // Si la persona ya cerró o descartó el modal en esta sesión, no volver a abrir hasta recargar
    try {
      if (sessionStorage.getItem('geolink_stripe_modal_dismissed') === 'true') {
        return;
      }
    } catch {}

    // Exclusivo del dispositivo específico que inició el pago
    try {
      const saved = localStorage.getItem('geolink_pending_stripe_payment');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.status === 'pending') {
          // Verificar en la base de datos si la compra sigue pendiente o si ya fue borrada/aprobada por el admin
          if (parsed.id) {
            const isStillPending = await api.checkPurchaseStillPending(parsed.id);
            if (!isStillPending) {
              try {
                localStorage.removeItem('geolink_pending_stripe_payment');
              } catch {}
              setPendingStripePayment(null);
              return;
            }
          }
          setPendingStripePayment(parsed);
        }
      }
    } catch {}
  };

  const checkAndRedirectPendingTelegramPayment = async () => {
    try {
      const raw = localStorage.getItem('geolink_pending_telegram_payment');
      if (!raw) return;

      const data = JSON.parse(raw);
      if (!data || !data.mediaTitle) return;

      const elapsed = Date.now() - (data.timestamp || 0);
      // Wait at least 2.5 seconds to avoid accidental immediate focus shifts, and expire after 24h
      if (elapsed < 2500 || elapsed > 24 * 60 * 60 * 1000) return;

      // Clean up storage immediately so it never repeats or causes a loop
      localStorage.removeItem('geolink_pending_telegram_payment');

      // Registrar la intención de compra / redirección en el historial de ventas del admin
      if (data.isInternationalPageGate) {
        const savedGateContact = (localStorage.getItem('geolink_visitor_contact') || '').trim();
        const gateContactLine = savedGateContact ? `\n👤 Mi contacto: ${savedGateContact}` : '';
        const paidAmount = data.amount ? Number(data.amount) : 10;
        const amountLabel = data.isPromo || paidAmount <= 5 ? '$5.00 USD (Promo)' : `$${paidAmount.toFixed(2)} USD`;
        const gateMsg = encodeURIComponent(
          `¡Hola Angelina! 💋 Acabo de realizar el pago de ${amountLabel} por Stripe para ingresar a tu Tienda Web.${gateContactLine}\n\nAquí te adjunto mi comprobante para que por favor me des el link de acceso 📎`
        );
        window.location.href = `https://t.me/Angieguz69?text=${gateMsg}`;
        return;
      }
      const contactStr = localStorage.getItem('geolink_visitor_contact') || 'Cliente Stripe ➔ Telegram';
      try {
        await api.createPendingDirectPurchase({
          mediaId: data.mediaId,
          mediaTitle: data.mediaTitle,
          paymentMethod: 'STRIPE',
          amount: data.amount ? Number(data.amount) : 10,
          contactInfo: contactStr,
          downloadUrl: data.downloadUrl || '',
        });
      } catch (e) {
        console.warn('Error recording pending telegram purchase:', e);
      }

      const formattedAmount = data.amount ? `$${Number(data.amount).toFixed(2)} ${data.currency || 'USD'}` : '';
      const msg = encodeURIComponent(
        `¡Hola Angelina! 🔥💋 Acabo de realizar el pago seguro por Stripe (${formattedAmount}) para comprar: "${data.mediaTitle}".\n\nAquí te adjunto mi comprobante para que me pases el contenido y empecemos nuestro chat privado 📎💬`
      );
      const savedVipContact = (localStorage.getItem('geolink_visitor_contact') || '').trim();
      const vipContactLine = savedVipContact ? `\n👤 Mi contacto: ${savedVipContact}` : '';
      const finalEncodedMsg = data.isHotChatPass
        ? encodeURIComponent(
            `¡Hola Angelina! 🔥💋 Acabo de realizar el pago de ${formattedAmount || '$10.00 USD'} por Stripe para la opción "Chat Caliente · Conóceme" (chatear contigo 1 a 1 en privado y conocernos sin censura).${vipContactLine}\n\nAquí te adjunto mi comprobante para empezar nuestro chat caliente 💬📎`
          )
        : data.isVipGroupPass
        ? encodeURIComponent(
            `¡Hola Angelina! Acabo de realizar el Pago Único de ${formattedAmount || '$50.00 USD'} por Stripe para ingresar al Grupo VIP Permanente 👑.${vipContactLine}\n\nAquí te adjunto mi comprobante de pago para mi ingreso al Grupo VIP 📎`
          )
        : msg;
      const telegramUrl = `https://t.me/Angieguz69?text=${finalEncodedMsg}`;
      window.location.href = telegramUrl;
    } catch (err) {
      console.warn('Error checking pending telegram redirect:', err);
    }
  };

  // Manejo de scroll para efecto glassmorphism
  useEffect(() => {
    checkAndRedirectPendingTelegramPayment();
    checkAndOpenPendingStripePayment();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkAndRedirectPendingTelegramPayment();
        checkAndOpenPendingStripePayment();
        // Force refresh of unlocked items and creator data to prevent stale views (e.g. old mock products)
        checkUnlockedItems();
        if (currentCreator?.handle) {
          loadCreatorDetails(currentCreator.handle);
        } else {
          initAppData();
        }
      }
    };

    const handleFocus = () => {
      checkAndRedirectPendingTelegramPayment();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
    };
  }, []);
  const [isNewCreatorModalOpen, setIsNewCreatorModalOpen] = useState<boolean>(false);
  const [requireLeadCapture, setRequireLeadCapture] = useState<boolean>(true);

  // ─── Acceso por link manual (?access=, ?code=, ?pass=, ?unlock=, ?token=) ───
  // Se detecta y persiste SINCRÓNICAMENTE antes de montar PublicCreatorView para evitar condiciones de carrera.
  // Cada código único solo habilita el regalo gratis la PRIMERA vez que se usa en este dispositivo.
  const [hasManualAccessLink] = useState<boolean>(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      const rawCode = (p.get('access') || p.get('code') || p.get('pass') || p.get('unlock') || p.get('token') || '').trim();
      const hasLink = p.has('access') || p.has('code') || p.has('pass') || p.has('unlock') || p.has('token');
      if (hasLink) {
        localStorage.setItem('geolink_colombia_page_unlocked', 'true');
        localStorage.setItem('geolink_international_page_unlocked', 'true');
        localStorage.setItem('geolink_usa_store_unlocked', 'true');
        if (rawCode) {
          localStorage.setItem('geolink_active_access_code', rawCode);
        }

        const codeKey = (rawCode || 'manual_link').toLowerCase();
        let usedCodes: string[] = [];
        try {
          const parsed = JSON.parse(localStorage.getItem('geolink_used_access_codes') || '[]');
          if (Array.isArray(parsed)) usedCodes = parsed;
        } catch {}

        // Solo si es un código NUEVO nunca usado antes en este navegador, habilitar el regalo de 1 contenido gratis
        if (!usedCodes.includes(codeKey)) {
          usedCodes.push(codeKey);
          localStorage.setItem('geolink_used_access_codes', JSON.stringify(usedCodes.slice(-30)));
          localStorage.removeItem('geolink_claimed_free_entry_item');
          localStorage.setItem('geolink_manual_invite_gift_ready', 'true');
        }
      }
      return hasLink;
    } catch {
      return false;
    }
  });

  // Auto-recarga obligatoria (F5) tras cada deploy para que nadie se quede con código viejo
  useEffect(() => {
    let checking = false;
    const checkVersion = async () => {
      if (checking) return;
      checking = true;
      try {
        const res = await fetch(`/api/version?_t=${Date.now()}`, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (data && data.deployId) {
            const savedDeployId = localStorage.getItem('geolink_deploy_build_id');
            if (savedDeployId && savedDeployId !== data.deployId) {
              localStorage.setItem('geolink_deploy_build_id', data.deployId);
              // Conservar el acceso activo y recargar limpiamente
              window.location.reload();
              return;
            }
            localStorage.setItem('geolink_deploy_build_id', data.deployId);
          }
        }
      } catch {}
      finally {
        checking = false;
      }
    };

    checkVersion();
    const interval = setInterval(checkVersion, 25000);
    const onVis = () => {
      if (document.visibilityState === 'visible') checkVersion();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // Limpiar los parámetros de acceso de la URL sin borrar ?media= si existiera
  React.useEffect(() => {
    if (hasManualAccessLink) {
      try {
        const url = new URL(window.location.href);
        let changed = false;
        ['access', 'code', 'pass', 'unlock', 'token'].forEach((k) => {
          if (url.searchParams.has(k)) {
            url.searchParams.delete(k);
            changed = true;
          }
        });
        if (changed) {
          window.history.replaceState({}, document.title, url.pathname + (url.search ? url.search : ''));
        }
      } catch {}
    }
  }, [hasManualAccessLink]);

  const [isColombiaPageUnlocked, setIsColombiaPageUnlocked] = useState<boolean>(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      if (p.has('access') || p.has('code') || p.has('pass') || p.has('unlock') || p.has('token')) return true;
      return localStorage.getItem('geolink_colombia_page_unlocked') === 'true' ||
             localStorage.getItem('geolink_international_page_unlocked') === 'true';
    } catch {
      return false;
    }
  });
  const [isUsaStoreUnlocked, setIsUsaStoreUnlocked] = useState<boolean>(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      if (p.has('access') || p.has('code') || p.has('pass') || p.has('unlock') || p.has('token')) return true;
      return localStorage.getItem('geolink_usa_store_unlocked') === 'true';
    } catch {
      return false;
    }
  });
  const [internationalGateEnabled, setInternationalGateEnabled] = useState<boolean>(true);

  useEffect(() => {
    if (activeTab === 'public') {
      api.getInternationalGateSetting().then(setInternationalGateEnabled).catch(() => {});
    }
  }, [activeTab]);
  const [isCleanHomeMode, setIsCleanHomeMode] = useState<boolean>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.has('home') || params.has('clean') || params.get('mode') === 'clean';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      const savedContact = localStorage.getItem('geolink_visitor_contact');
      if (savedContact) {
        setVisitorContact(savedContact);
      }
    } catch {}

    api.getLeadCaptureSetting().then(setRequireLeadCapture).catch(() => {});
  }, []);

  // Check if Colombia page access has been approved for this device
  useEffect(() => {
    const isCo = (visitorLocation.countryCode === 'CO' || simulatedCountry === 'CO');
    if (isCo) {
      api.checkColombiaAccessApproved().then(setIsColombiaPageUnlocked).catch(() => {});
    }
  }, [visitorLocation.countryCode, simulatedCountry]);

  // Reactively trigger lead modal or perform silent IP capture
  useEffect(() => {
    if (!isAppReady) return;
    const effectiveLeadCountry = (simulatedCountry || visitorLocation.countryCode || '').toUpperCase();
    if (effectiveLeadCountry === 'US') {
      setIsVisitorLeadModalOpen(false);
      if (!isAdminLoggedIn) {
        api.saveVisitorLead('Visita USA -> OnlyFans', 'US').catch(() => {});
      }
      return;
    }
    if (accessAllowed && !isAdminLoggedIn) {
      if (!requireLeadCapture) {
        // OFF MODE: Silent IP & Location logging in Supabase
        setIsVisitorLeadModalOpen(false);
        api.saveVisitorLead('Captura Silenciosa por IP', visitorLocation.countryCode).catch(() => {});
        return;
      }

      // ON MODE: Modal popup requirement
      try {
        const savedContact = localStorage.getItem('geolink_visitor_contact');
        if (!savedContact) {
          const timer = setTimeout(() => {
            setIsVisitorLeadModalOpen(true);
          }, 800);
          return () => clearTimeout(timer);
        }
      } catch {}
    }
  }, [isAppReady, accessAllowed, isAdminLoggedIn, requireLeadCapture, visitorLocation.countryCode, simulatedCountry]);

  const [unlockedMediaIds, setUnlockedMediaIds] = useState<string[]>([]);
  const [unlockedTokensMap, setUnlockedTokensMap] = useState<Record<string, string>>({});

  // Secret PIN 0777 Key Sequence Listener (Active only when typed dynamically)
  const [isBypassedWith0777, setIsBypassedWith0777] = useState<boolean>(false);
  const isBypassedRef = useRef<boolean>(false); // ref to avoid stale closure in checkGeoAccess
  const [showBypassToast, setShowBypassToast] = useState<boolean>(false);

  // Clear any old sessionStorage flags on startup
  useEffect(() => {
    sessionStorage.removeItem('bypass_0777');
  }, []);

  const checkUnlockedItems = async () => {
    try {
      const savedTokensRaw = localStorage.getItem('geolink_unlocked_tokens');
      const savedTokens: string[] = savedTokensRaw ? JSON.parse(savedTokensRaw) : [];
      const res = await api.getUnlockedItems(savedTokens);
      const mediaIds = res.unlockedMediaIds || [];
      setUnlockedMediaIds(mediaIds);
      setUnlockedTokensMap(res.unlockedTokensMap || {});

      if (mediaIds.includes('acceso_pagina_colombia')) {
        setIsColombiaPageUnlocked(true);
      }
    } catch (e) {
      console.warn('Error fetching unlocked items:', e);
    }
  };

  const addUnlockedToken = (token: string) => {
    try {
      const savedTokensRaw = localStorage.getItem('geolink_unlocked_tokens');
      const savedTokens: string[] = savedTokensRaw ? JSON.parse(savedTokensRaw) : [];
      if (!savedTokens.includes(token)) {
        savedTokens.push(token);
        localStorage.setItem('geolink_unlocked_tokens', JSON.stringify(savedTokens));
      }
      checkUnlockedItems();
    } catch (e) {
      console.warn('Error saving unlocked token:', e);
    }
  };

  // Global keypress listener for typing '0777' anywhere on the page
  useEffect(() => {
    let keyBuffer = '';
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing inside text input fields or textareas
      const targetTag = (e.target as HTMLElement)?.tagName?.toUpperCase();
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA') return;

      if (e.key && e.key.length === 1) {
        keyBuffer = (keyBuffer + e.key).slice(-4);
        if (keyBuffer === '0777') {
          isBypassedRef.current = true; // update ref immediately
          setIsBypassedWith0777(true);
          setAccessAllowed(true);
          setIsColombiaPageUnlocked(true);
          setIsAdminLoggedIn(true);
          setActiveTab('dashboard');
          setShowBypassToast(true);
          setTimeout(() => setShowBypassToast(false), 4000);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // 1. Initial Data Fetching & GeoIP Lookup
  useEffect(() => {
    initAppData();
    checkUnlockedItems();
  }, []);

  const initAppData = async () => {
    try {
      const allCreators = await api.getCreators();
      if (allCreators && allCreators.length > 0) {
        setCreators(allCreators);
        await loadCreatorDetails(allCreators[0].handle);
      } else {
        await loadCreatorDetails(INITIAL_CREATORS[0].handle);
      }

      const loc = await api.getVisitorLocation(simulatedCountry);
      const cCode = (simulatedCountry || loc.countryCode || '').toUpperCase();
      const isTargetRegion = (cCode === 'US' || EUROPE_AND_NORTH_AMERICA_CODES.has(cCode));

      // Obtener el modo de redirección real guardado (por defecto 'none' si está desactivado)
      const realRedirectMode = await api.getGeoRedirectMode().catch(() => 'none');

      // Redirección explícita SOLO si el parámetro en la URL trae ?to=onlyfans, ?to=instagram o ?to=telegram
      const urlParams = new URLSearchParams(window.location.search);
      const explicitTo = (urlParams.get('to') || '').toLowerCase();
      const hasAccessCode = urlParams.has('access') || urlParams.has('code') || urlParams.has('pass') || urlParams.has('token') || urlParams.has('unlock');
      let hasVerifiedStoreAccess = false;
      try {
        hasVerifiedStoreAccess = localStorage.getItem('geolink_usa_store_unlocked') === 'true' || localStorage.getItem('geolink_colombia_page_unlocked') === 'true';
      } catch {}

      if (isTargetRegion && !isAdminLoggedIn && !window.location.search.includes('admin')) {
        if (explicitTo === 'onlyfans' || explicitTo === 'of' || explicitTo === 'only') {
          window.location.replace('https://onlyfans.com/angeline_le');
          return;
        } else if (explicitTo === 'instagram' || explicitTo === 'ig' || explicitTo === 'insta') {
          window.location.replace('https://www.instagram.com/angelinecutet');
          return;
        } else if (explicitTo === 'telegram' || explicitTo === 'tg' || explicitTo === 'vip') {
          window.location.replace('https://t.me/+DOyyB8MN-I04YWJh');
          return;
        }

        // SOLO redirige si el admin activó EXPLÍCITAMENTE 'onlyfans' o 'instagram' en el panel
        if (!hasAccessCode && !hasVerifiedStoreAccess && !isUsaStoreUnlocked && !isColombiaPageUnlocked) {
          if (realRedirectMode === 'onlyfans') {
            window.location.replace('https://onlyfans.com/angeline_le');
            return;
          } else if (realRedirectMode === 'instagram') {
            window.location.replace('https://www.instagram.com/angelinecutet');
            return;
          }
        }
      }
      setVisitorLocation(loc);
      const intlGateActive = await api.getInternationalGateSetting().catch(() => true);
      setInternationalGateEnabled(intlGateActive);
      if (loc.countryCode !== 'CO' && simulatedCountry !== 'CO') {
        api.checkColombiaAccessApproved().then(approved => {
          if (approved) setIsColombiaPageUnlocked(true);
        }).catch(() => {});
      }
      const isCo = (loc.countryCode === 'CO' || simulatedCountry === 'CO');
      if (isCo) {
        api.checkColombiaAccessApproved().then(approved => {
          if (approved) setIsColombiaPageUnlocked(true);
        }).catch(() => {});
      }
      if (loc.hasApprovedPurchaseByIp) {
        setIsColombiaPageUnlocked(true);
      }

      // Check for returning payment redirect parameters or direct VIP access codes (?access=Axwkjl)
      const params = new URLSearchParams(window.location.search);
      const accessCode = params.get('access') || params.get('code') || params.get('pass');
      if (accessCode) {
        try {
          const isValidCode = await api.checkColombiaCustomCode(accessCode);
          if (isValidCode) {
            setIsColombiaPageUnlocked(true);
            setIsUsaStoreUnlocked(true);
            try {
              localStorage.setItem('geolink_usa_store_unlocked', 'true');
            } catch {}
            try {
              window.history.replaceState({}, document.title, window.location.pathname);
            } catch {}
          }
        } catch {}
      }

      const token = params.get('token') || params.get('unlock') || params.get('external_reference');
      const isMpReturn = params.get('payment') === 'success' || params.get('collection_status') === 'approved' || params.get('status') === 'approved';
      const isPpReturn = params.get('payment') === 'paypal_success';

      if (isMpReturn) {
        if (token) {
          try {
            // This verification call also tells the server to check MP API and mark the purchase as "completed" in Supabase
            const verifyRes = await api.verifyPurchase(token, true);
            if (verifyRes.valid && verifyRes.purchase) {
              if (verifyRes.purchase.mediaId === 'acceso_pagina_colombia') {
                await api.autoApproveMercadoPagoColombiaAccess();
                setIsColombiaPageUnlocked(true);
                setIsUsaStoreUnlocked(true);
                try {
                  localStorage.setItem('geolink_colombia_page_unlocked', 'true');
                  localStorage.setItem('geolink_usa_store_unlocked', 'true');
                } catch {}
                window.location.href = window.location.pathname;
                return;
              } else {
                addUnlockedToken(token);
                // Redirigir directamente al grupo de Telegram asociado a la compra
                const targetTelegram = verifyRes.purchase.downloadUrl
                  || mediaItems.find(m => m.id === verifyRes.purchase?.mediaId)?.downloadUrl
                  || (isCo ? 'https://t.me/+vREXeP2U7Kw3ZTJh' : 'https://t.me/+BzLMicXEu3cxNDFh');
                window.location.href = targetTelegram;
                return;
              }
            }
          } catch {}
        }
        
        // Fallback for old links or if token is missing
        try {
          await api.autoApproveMercadoPagoColombiaAccess();
          setIsColombiaPageUnlocked(true);
          window.location.href = window.location.pathname;
        } catch {}
      }
    } catch (e) {
      console.warn('Init error, using defaults:', e);
    } finally {
      setIsAppReady(true);
    }
  };

  // 2. Load details for a selected creator handle
  const loadCreatorDetails = async (handle: string) => {
    try {
      const data = await api.getCreator(handle);
      setCurrentCreator(data.creator);
      // Desduplicar estrictamente por id único
      const uniqueMedia = Array.from(
        new Map((data.mediaItems || []).map(item => [item.id, item])).values()
      );
      setMediaItems(uniqueMedia);
      checkGeoAccess(handle, simulatedCountry);
    } catch (e) {
      console.warn('Creator fetch fallback:', e);
    }
  };

  // 3. Perform Geo-blocking Check
  const checkGeoAccess = async (handle: string, countryCode?: string) => {
    const res = await api.checkAccess(handle, countryCode);
    setAccessInfo({
      visitorCountry: res.visitorCountry,
      visitorCountryName: res.visitorCountryName,
      blockedMessage: res.blockedMessage,
    });

    // Use ref so we always read the latest bypass value (avoids stale closure)
    if (isBypassedRef.current || isAdminLoggedIn) {
      setAccessAllowed(true);
    } else {
      setAccessAllowed(res.allowed);
    }
  };

  // 4. Handle Creator Selection
  const handleSelectCreator = (handle: string) => {
    const found = creators.find(c => c.handle === handle);
    if (found) {
      setCurrentCreator(found);
      loadCreatorDetails(found.handle);
    }
  };

  // 5. Handle Geo Simulation Country Change
  const handleSimulateCountryChange = (countryCode: string) => {
    setSimulatedCountry(countryCode);
    checkGeoAccess(currentCreator.handle, countryCode);
  };

  // 6. Handle Profile Updates from Dashboard
  const handleUpdateCreator = (updated: CreatorProfile) => {
    setCurrentCreator(updated);
    setCreators(prev => prev.map(c => c.handle === updated.handle ? updated : c));
    checkGeoAccess(updated.handle, simulatedCountry);
  };

  const handleRefreshData = () => {
    loadCreatorDetails(currentCreator.handle);
  };

  if (!isAppReady) {
    return (
      <div className="min-h-screen bg-[#f8fafc] font-sans flex items-center justify-center relative overflow-hidden">
        {/* Background Ambient Orbs */}
        <div className="fixed top-[-10%] left-[-10%] w-[500px] h-[500px] bg-indigo-600/20 rounded-full blur-[120px] pointer-events-none z-0" />
        <div className="fixed bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-purple-600/20 rounded-full blur-[120px] pointer-events-none z-0" />
        <div className="fixed top-[40%] right-[30%] w-[400px] h-[400px] bg-pink-600/10 rounded-full blur-[140px] pointer-events-none z-0" />
        
        <div className="relative z-10 flex flex-col items-center gap-6 animate-pulse">
          <div className="w-16 h-16 rounded-full border-4 border-t-indigo-500 border-r-purple-500 border-b-pink-500 border-l-transparent animate-spin" />
          <div className="text-zinc-600 font-semibold tracking-widest text-sm uppercase">Cargando...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] font-sans text-zinc-900 antialiased relative overflow-x-hidden selection:bg-rose-500 selection:text-white">



      {/* Navigation Header ONLY visible when Model / Admin is logged in */}
      {isAdminLoggedIn && (
        <div className="relative z-10">
          <HeaderBar
            creators={creators}
            currentCreator={currentCreator}
            onSelectCreator={handleSelectCreator}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            visitorLocation={visitorLocation}
            simulatedCountry={simulatedCountry}
            onSimulateCountryChange={handleSimulateCountryChange}
            onOpenNewCreatorModal={() => setIsNewCreatorModalOpen(true)}
            onLogoutAdmin={() => {
              setIsAdminLoggedIn(false);
              setActiveTab('public');
            }}
          />
        </div>
      )}

      {/* Main Content Render */}
      <main className="relative z-10">
        {!isAdminLoggedIn || activeTab === 'public' ? (
          !accessAllowed ? (
            /* Geo-blocked Notice */
            <GeoBlockingBanner
              creator={currentCreator}
              visitorCountryCode={accessInfo.visitorCountry}
              visitorCountryName={accessInfo.visitorCountryName}
              onBypassSimulation={() => {
                setIsAdminLoginModalOpen(true);
              }}
            />
          ) : (
            /* Clean Public Link.me Profile & Photo/Video Store */
            /* hasManualAccessLink se detecta UNA VEZ al cargar (antes de que replaceState borre la URL).
               Con cualquier ?access=, ?code=, ?pass=, ?unlock= o ?token=, se salta TODOS los gates. */
            ((visitorLocation.countryCode === 'CO' || simulatedCountry === 'CO') && !isColombiaPageUnlocked && !isAdminLoggedIn && !isBypassedWith0777 && !hasManualAccessLink) ? (
              <ColombiaAccessGate
                creator={currentCreator}
                onUnlocked={() => {
                  setIsColombiaPageUnlocked(true);
                  try {
                    localStorage.setItem('geolink_colombia_page_unlocked', 'true');
                  } catch {}
                }}
                onOpenAdminLogin={() => setIsAdminLoginModalOpen(true)}
              />
            ) : (
              ((['US', ...EUROPE_AND_NORTH_AMERICA_CODES].includes((simulatedCountry || visitorLocation.countryCode || '').toUpperCase())) && !isCleanHomeMode && !isUsaStoreUnlocked && !isColombiaPageUnlocked && !hasManualAccessLink && (currentCreator?.geoRedirectMode === 'onlyfans' || currentCreator?.geoRedirectMode === 'instagram')) ? (
                (() => {
                  const redirectMode = currentCreator?.geoRedirectMode || 'none';
                  const currentParams = new URLSearchParams(window.location.search);
                  let isStoreAlreadyUnlocked = false;
                  try {
                    isStoreAlreadyUnlocked = localStorage.getItem('geolink_usa_store_unlocked') === 'true' || localStorage.getItem('geolink_colombia_page_unlocked') === 'true';
                  } catch {}

                  const hasDirectMediaLink = currentParams.has('media') || currentParams.has('item');
                  if (!isAdminLoggedIn && !window.location.search.includes('admin') && !hasManualAccessLink && !hasDirectMediaLink && !isStoreAlreadyUnlocked && !isUsaStoreUnlocked && !isColombiaPageUnlocked) {
                    const toParam = (currentParams.get('to') || '').toLowerCase();
                    if (toParam === 'onlyfans' || toParam === 'of' || toParam === 'only') {
                      window.location.replace('https://onlyfans.com/angeline_le');
                      return null;
                    } else if (toParam === 'instagram' || toParam === 'ig' || toParam === 'insta') {
                      window.location.replace('https://www.instagram.com/angelinecutet');
                      return null;
                    } else if (toParam === 'telegram' || toParam === 'tg' || toParam === 'vip') {
                      window.location.replace('https://t.me/+DOyyB8MN-I04YWJh');
                      return null;
                    }

                    if (redirectMode === 'onlyfans') {
                      window.location.replace('https://onlyfans.com/angeline_le');
                      return null;
                    } else if (redirectMode === 'instagram') {
                      window.location.replace('https://www.instagram.com/angelinecutet');
                      return null;
                    }
                  }
                  return (
                    <UsaOnlyFansView
                      creator={currentCreator}
                      visitorCountryCode={simulatedCountry || visitorLocation.countryCode}
                      onOpenAdminLogin={() => setIsAdminLoginModalOpen(true)}
                      onUnlockStore={() => {
                        setIsUsaStoreUnlocked(true);
                        setIsColombiaPageUnlocked(true);
                        try {
                          localStorage.setItem('geolink_usa_store_unlocked', 'true');
                          localStorage.setItem('geolink_colombia_page_unlocked', 'true');
                        } catch {}
                      }}
                    />
                  );
                })()
              ) : (internationalGateEnabled && !isColombiaPageUnlocked && !isCleanHomeMode && !isAdminLoggedIn && !isBypassedWith0777 && !hasManualAccessLink) ? (
                <InternationalAccessGate
                  creator={currentCreator}
                  visitorCountryCode={simulatedCountry || visitorLocation.countryCode}
                  onUnlocked={() => {
                    setIsColombiaPageUnlocked(true);
                    try {
                      localStorage.setItem('geolink_colombia_page_unlocked', 'true');
                      localStorage.setItem('geolink_international_page_unlocked', 'true');
                      localStorage.setItem('geolink_usa_store_unlocked', 'true');
                    } catch {}
                  }}
                  onOpenAdminLogin={() => setIsAdminLoginModalOpen(true)}
                />
              ) : isCleanHomeMode ? (
                <CleanStripeProfileView
                  creator={currentCreator}
                  onOpenPurchaseModal={(item) => setSelectedMediaForPurchase(item)}
                />
              ) : (
                <PublicCreatorView
                  creator={currentCreator}
                  mediaItems={mediaItems}
                  unlockedMediaIds={unlockedMediaIds}
                  unlockedTokensMap={unlockedTokensMap}
                  internationalGateEnabled={internationalGateEnabled}
                  visitorCountryCode={simulatedCountry || visitorLocation.countryCode}
                  onOpenPurchaseModal={(item) => setSelectedMediaForPurchase(item)}
                />
              )
            )
          )
        ) : (
          /* SaaS Admin Dashboard for Model */
          <CreatorDashboard
            creator={currentCreator}
            mediaItems={mediaItems}
            onUpdateCreator={handleUpdateCreator}
            onRefreshData={handleRefreshData}
            onTestLeadModal={() => {
              localStorage.removeItem('geolink_visitor_contact');
              setVisitorContact('');
              setIsVisitorLeadModalOpen(true);
              setActiveTab('public');
            }}
          />
        )}
      </main>

      {/* Purchase Modal with Real Payment Verification */}
      {selectedMediaForPurchase && (
        <PurchaseModal
          item={selectedMediaForPurchase}
          internationalGateEnabled={internationalGateEnabled}
          visitorCountryCode={simulatedCountry || visitorLocation.countryCode}
          onClose={() => {
            setSelectedMediaForPurchase(null);
            try {
              const url = new URL(window.location.href);
              if (url.searchParams.has('media') || url.searchParams.has('item')) {
                url.searchParams.delete('media');
                url.searchParams.delete('item');
                window.history.replaceState({}, '', url.pathname + (url.search ? url.search : ''));
              }
            } catch {}
          }}
          onPurchaseSuccess={(record) => {
            if (record && record.token) {
              addUnlockedToken(record.token);
            }
            handleRefreshData();
          }}
        />
      )}

      {/* New Model Registration Modal */}
      {isNewCreatorModalOpen && (
        <NewCreatorModal
          onClose={() => setIsNewCreatorModalOpen(false)}
          onCreatorCreated={(newCreator) => {
            setCreators(prev => [...prev, newCreator]);
            setCurrentCreator(newCreator);
            loadCreatorDetails(newCreator.handle);
          }}
        />
      )}

      {/* PIN Unlock Toast Notification */}
      {showBypassToast && (
        <div className="fixed top-6 right-6 z-50 bg-emerald-500/90 text-white font-semibold text-sm px-5 py-3 rounded-2xl shadow-2xl border border-emerald-400/50 backdrop-blur-md flex items-center gap-3 animate-bounce">
          <span className="text-xl">🔓</span>
          <div>
            <div className="font-bold">Acceso Especial Activado</div>
            <div className="text-xs text-emerald-100 font-normal">Geobloqueo omitido para esta sesión</div>
          </div>
        </div>
      )}

      {/* Secret Admin Login Modal */}
      {isAdminLoginModalOpen && (
        <AdminLoginModal
          onClose={() => setIsAdminLoginModalOpen(false)}
          onLoginSuccess={() => {
            setIsAdminLoggedIn(true);
            setIsAdminLoginModalOpen(false);
            setActiveTab('dashboard');
          }}
        />
      )}

      {/* Footer with Discreet Model Access Button (Oculto cuando el Gate de Colombia está activo) */}
      {!((visitorLocation.countryCode === 'CO' || simulatedCountry === 'CO') && !isColombiaPageUnlocked && !isAdminLoggedIn && !isBypassedWith0777) && !(((simulatedCountry || visitorLocation.countryCode || '').toUpperCase() === 'US') && !isCleanHomeMode && !isAdminLoggedIn && !isUsaStoreUnlocked) && !(internationalGateEnabled && !isColombiaPageUnlocked && !isCleanHomeMode && !isAdminLoggedIn && !isBypassedWith0777) && (
        <footer className="relative z-10 py-6 px-8 bg-white border-t border-zinc-200 text-[11px] text-zinc-500 uppercase tracking-widest flex flex-col sm:flex-row justify-between items-center gap-4">
          <div>Link.me VIP • {currentCreator.name}</div>
          
          <button
            onClick={() => setIsAdminLoginModalOpen(true)}
            className="text-[9px] text-zinc-600/80 hover:text-zinc-500 font-normal normal-case tracking-normal bg-transparent border-0 p-1 select-none"
          >

            <span>© Derechos reservados</span>
          </button>
        </footer>
      )}

      {/* Stripe Pending Receipt Modal */}
      {pendingStripePayment && (
        <StripePendingReceiptModal
          payment={pendingStripePayment}
          onClose={() => setPendingStripePayment(null)}
          onMarkSent={() => {
            if (pendingStripePayment.id) {
              api.markStripePaymentSent(pendingStripePayment.id).catch(() => {});
            }
            try {
              localStorage.removeItem('geolink_pending_stripe_payment');
            } catch {}
            setPendingStripePayment(null);
          }}
        />
      )}

      {/* Visitor Lead Capture Modal (Only for allowed countries and non-admins) */}
      {accessAllowed && !isAdminLoggedIn && (
        <VisitorLeadModal
          isOpen={isVisitorLeadModalOpen}
          onClose={(contact) => {
            setVisitorContact(contact);
            setIsVisitorLeadModalOpen(false);
            if (contact && contact.trim()) {
              api.saveVisitorLead(contact.trim(), visitorLocation.countryCode).catch(() => {});
            }
          }}
        />
      )}
    </div>
  );
}
