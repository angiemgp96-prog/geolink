import React, { useState, useEffect, useRef } from 'react';
import { ShieldAlert, ShieldCheck, CreditCard, ShoppingBag, Link as LinkIcon, MessageSquare, MessageCircle, History, Plus, Trash2, Edit, Save, CheckCircle, AlertCircle, RefreshCw, Send, DollarSign, Globe, Lock, UserCheck, Sparkles, Eye } from 'lucide-react';
import { CreatorProfile, MediaItem, PurchaseRecord, CustomLink, VisitorLead, PaymentMethodsVisibility } from '../types';
import { COUNTRIES_LIST } from '../data/countries';
import { api } from '../services/api';

interface CreatorDashboardProps {
  creator: CreatorProfile;
  mediaItems: MediaItem[];
  onUpdateCreator: (updated: CreatorProfile) => void;
  onRefreshData: () => void;
  onTestLeadModal?: () => void;
}

export const CreatorDashboard: React.FC<CreatorDashboardProps> = ({
  creator,
  mediaItems,
  onUpdateCreator,
  onRefreshData,
  onTestLeadModal,
}) => {
  const [activeTab, setActiveTab] = useState<'geoblock' | 'store' | 'payments' | 'whatsapp' | 'links' | 'sales' | 'leads'>('geoblock');
  
  // Profile edit state
  const [profile, setProfile] = useState<CreatorProfile>({ ...creator });
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingSettingsFromDb, setIsLoadingSettingsFromDb] = useState(true);
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const lastSavedProfileJsonRef = useRef<string>('');
  const multiplierSaveTimerRef = useRef<any>(null);
  const profileSaveTimerRef = useRef<any>(null);
  const bigoUrlSaveTimerRef = useRef<any>(null);

  const runAutoSave = async (task: () => Promise<any>) => {
    setAutoSaveStatus('saving');
    setIsSaving(true);
    try {
      await task();
      setAutoSaveStatus('saved');
      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
      }, 2500);
    } catch (e) {
      console.error('Auto-save error:', e);
    } finally {
      setIsSaving(false);
    }
  };

  const handleFileUpload = async (file: File, callback: (url: string) => void) => {
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (data.success && data.url) {
        callback(data.url);
      } else {
        alert('Error al subir imagen: ' + (data.error || 'Verifica configuración Supabase'));
      }
    } catch (err) {
      alert('Error de red al subir imagen');
    }
  };

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [visitorLeads, setVisitorLeads] = useState<VisitorLead[]>([]);

  // New Media Item Form State
  const [isAddingMedia, setIsAddingMedia] = useState(false);
  const [editingMedia, setEditingMedia] = useState<MediaItem | null>(null);
  const [newMedia, setNewMedia] = useState<Partial<MediaItem>>({
    title: '',
    description: '',
    type: 'video',
    price: 10,
    currency: 'USD',
    previewUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80',
    downloadUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    fileSize: '500 MB',
    duration: '10:00 min',
  });

  // New Link Form State
  const [newLinkTitle, setNewLinkTitle] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newLinkIcon, setNewLinkIcon] = useState('Instagram');

  // Sales History
  const [purchasesHistory, setPurchasesHistory] = useState<PurchaseRecord[]>([]);
  const [tgMediaId, setTgMediaId] = useState<string>('acceso_full_cat_actual');
  const [tgContactInfo, setTgContactInfo] = useState<string>('');
  const [tgGeneratedLink, setTgGeneratedLink] = useState<string>('');
  const [isGeneratingTgLink, setIsGeneratingTgLink] = useState<boolean>(false);

  const handleGenerateTgMediaLink = async () => {
    if (!tgContactInfo.trim()) return;
    setIsGeneratingTgLink(true);
    try {
      const res = await api.createCustomMediaUnlockLink(tgMediaId, tgContactInfo);
      setTgGeneratedLink(res.link);
    } catch (err) {
      console.error('Error generando enlace de Telegram:', err);
    } finally {
      setIsGeneratingTgLink(false);
    }
  };
  const [testPhone, setTestPhone] = useState('');
  const [waTestResponse, setWaTestResponse] = useState<string | null>(null);
  const [requireLeadCapture, setRequireLeadCapture] = useState<boolean>(true);
  const [internationalGateEnabled, setInternationalGateEnabled] = useState<boolean>(true);
  const [geoRedirectMode, setGeoRedirectMode] = useState<'onlyfans' | 'instagram' | 'none'>('none');

  const handleToggleInternationalGate = async (enabled: boolean) => {
    setInternationalGateEnabled(enabled);
    onUpdateCreator({ ...profile, internationalGateEnabled: enabled });
    await runAutoSave(() => api.updateInternationalGateSetting(enabled));
  };

  const handleSelectGeoRedirect = async (mode: 'onlyfans' | 'instagram' | 'none') => {
    setGeoRedirectMode(mode);
    onUpdateCreator({ ...profile, geoRedirectMode: mode });
    await runAutoSave(() => api.updateGeoRedirectMode(mode));
  };
  const [colombiaRequests, setColombiaRequests] = useState<any[]>([]);

  const [bigoIsLive, setBigoIsLive] = useState<boolean>(false);
  const [bigoStreamUrl, setBigoStreamUrl] = useState<string>('https://www.bigo.tv/es/sid/2525959848_1493541244_1775323289?c=7&p=2&t=0&b=690015288&h=angelinaguzman');

  const handleToggleBigoLive = async (isLive: boolean) => {
    setBigoIsLive(isLive);
    await runAutoSave(() => api.updateBigoLiveSettings({ isLive, streamUrl: bigoStreamUrl }));
  };

  const handleBigoUrlChange = (newUrl: string) => {
    setBigoStreamUrl(newUrl);
    if (bigoUrlSaveTimerRef.current) clearTimeout(bigoUrlSaveTimerRef.current);
    bigoUrlSaveTimerRef.current = setTimeout(() => {
      runAutoSave(() => api.updateBigoLiveSettings({ isLive: bigoIsLive, streamUrl: newUrl }));
    }, 600);
  };

  const handleApproveColombiaAccess = async (id: string) => {
    try {
      const success = await api.approveColombiaAccessRequest(id);
      if (success) {
        const targetReq = colombiaRequests.find((r) => r.id === id);
        const codeToUse = targetReq?.customCode || targetReq?.custom_code || id;
        const hostUrl = typeof window !== 'undefined' ? window.location.origin : 'https://geolink-1.onrender.com';
        const accessUrl = `${hostUrl}/?access=${codeToUse}`;

        try {
          await navigator.clipboard.writeText(accessUrl);
          alert(`✅ ¡Acceso Aprobado Exitosamente!\n\nEl dispositivo/IP de "${targetReq?.contactInfo || 'Cliente'}" ha sido liberado en la base de datos.\n\nEnlace VIP de Acceso Copiado al Portapapeles:\n${accessUrl}`);
        } catch {
          alert(`✅ ¡Acceso Aprobado Exitosamente!\n\nEl dispositivo de "${targetReq?.contactInfo || 'Cliente'}" ha sido liberado.\n\nEnlace VIP de Acceso:\n${accessUrl}`);
        }
      } else {
        alert('Error al aprobar el acceso de Colombia.');
      }
      await loadColombiaRequests();
    } catch (e) {
      console.error(e);
      alert('Error al procesar la aprobación.');
    }
  };

  const handleDeleteColombiaAccess = async (id: string) => {
    if (confirm('¿Deseas eliminar esta solicitud de acceso?')) {
      await api.deleteColombiaAccessRequest(id);
      await loadColombiaRequests();
    }
  };

  const handleClearPendingColombiaAccess = async () => {
    if (confirm('¿Deseas eliminar TODAS las solicitudes de acceso a Colombia en estado PENDIENTE?')) {
      await api.clearPendingColombiaAccessRequests();
      await loadColombiaRequests();
    }
  };

  const handleDeletePurchase = async (id: string) => {
    if (confirm('¿Deseas eliminar este registro de venta?')) {
      await api.deletePurchase(id);
      await loadPurchases();
    }
  };

  const handleClearPendingPurchases = async () => {
    if (confirm('¿Deseas eliminar TODAS las ventas registradas en estado PENDIENTE?')) {
      await api.clearPendingPurchases();
      await loadPurchases();
    }
  };

  const loadColombiaRequests = () => {
    api.getColombiaAccessRequests().then(setColombiaRequests).catch(() => {});
  };

  useEffect(() => {
    loadColombiaRequests();
  }, []);

  const [newCustomLinkContact, setNewCustomLinkContact] = useState('');
  const [newCustomLinkCode, setNewCustomLinkCode] = useState('');
  const [generatedLinkResult, setGeneratedLinkResult] = useState<string | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);

  const handleGenerateCustomLink = async () => {
    const res = await api.createColombiaCustomAccessLink(newCustomLinkContact || 'Cliente Telegram', newCustomLinkCode);
    setGeneratedLinkResult(res.link);
    setNewCustomLinkContact('');
    setNewCustomLinkCode('');
    loadColombiaRequests();
  };

  const handleCopyCustomLink = (linkText: string, id: string) => {
    try { navigator.clipboard.writeText(linkText); } catch {}
    setCopiedLinkId(id);
    setTimeout(() => setCopiedLinkId(null), 1800);
  };

  const [globalDiscountInput, setGlobalDiscountInput] = useState<string>('');
  const [colombiaMultiplierInput, setColombiaMultiplierInput] = useState<string>('');
  const [savedColombiaMultiplier, setSavedColombiaMultiplier] = useState<number>(7);
  const [savedDiscountActive, setSavedDiscountActive] = useState<number>(0);
  const [promoInternationalActive, setPromoInternationalActive] = useState<boolean>(false);
  const [promoColombiaActive, setPromoColombiaActive] = useState<boolean>(false);
  const [isSavingPromo, setIsSavingPromo] = useState<boolean>(false);

  // Cargar TODAS las configuraciones desde la Base de Datos PRIMERO al abrir el panel
  useEffect(() => {
    let mounted = true;
    setIsLoadingSettingsFromDb(true);
    Promise.all([
      api.getGlobalDiscount().catch(() => null),
      api.getInternationalGateSetting().catch(() => null),
      api.getGeoRedirectMode().catch(() => null),
      api.getLeadCaptureSetting().catch(() => null),
      api.getPaymentMethodsVisibility().catch(() => null),
      api.getBigoLiveSettings().catch(() => null),
    ]).then(([discountRes, intlGateRes, geoRes, leadRes, visRes, bigoRes]) => {
      if (!mounted) return;
      if (discountRes) {
        setSavedDiscountActive(discountRes.discountPercentage);
        setGlobalDiscountInput(discountRes.discountPercentage > 0 ? String(discountRes.discountPercentage) : '');
        if (discountRes.colombiaMultiplier !== undefined && discountRes.colombiaMultiplier !== null && Number(discountRes.colombiaMultiplier) > 0) {
          setSavedColombiaMultiplier(Number(discountRes.colombiaMultiplier));
          setColombiaMultiplierInput(String(discountRes.colombiaMultiplier));
        }
        if (typeof discountRes.promoInternationalActive === 'boolean') {
          setPromoInternationalActive(discountRes.promoInternationalActive);
        }
        if (typeof discountRes.promoColombiaActive === 'boolean') {
          setPromoColombiaActive(discountRes.promoColombiaActive);
        }
      }
      if (typeof intlGateRes === 'boolean') {
        setInternationalGateEnabled(intlGateRes);
      }
      if (geoRes) {
        setGeoRedirectMode(geoRes);
      }
      if (typeof leadRes === 'boolean') {
        setRequireLeadCapture(leadRes);
      }
      if (visRes) {
        setPaymentVisibility(visRes);
      }
      if (bigoRes) {
        setBigoIsLive(Boolean(bigoRes.isLive));
        if (bigoRes.streamUrl) setBigoStreamUrl(bigoRes.streamUrl);
      }
    }).finally(() => {
      if (mounted) setIsLoadingSettingsFromDb(false);
    });
    return () => { mounted = false; };
  }, []);

  const getEffectiveMultiplier = (overrideStr?: string): number => {
    const raw = overrideStr !== undefined ? overrideStr : colombiaMultiplierInput;
    const mVal = Number(raw);
    if (raw.trim() !== '' && !isNaN(mVal) && mVal > 0) {
      return mVal;
    }
    return savedColombiaMultiplier > 0 ? savedColombiaMultiplier : 7;
  };

  const handleTogglePromoInternational = async (active: boolean) => {
    setPromoInternationalActive(active);
    setIsSavingPromo(true);
    try {
      const cleanMult = getEffectiveMultiplier();
      await runAutoSave(() => api.saveGlobalDiscount(
        Number(globalDiscountInput) || 0,
        cleanMult,
        active,
        promoColombiaActive
      ));
    } finally {
      setIsSavingPromo(false);
    }
  };

  const handleTogglePromoColombia = async (active: boolean) => {
    setPromoColombiaActive(active);
    setIsSavingPromo(true);
    try {
      const cleanMult = getEffectiveMultiplier();
      await runAutoSave(() => api.saveGlobalDiscount(
        Number(globalDiscountInput) || 0,
        cleanMult,
        promoInternationalActive,
        active
      ));
    } finally {
      setIsSavingPromo(false);
    }
  };

  const handleMultiplierChange = (value: string) => {
    setColombiaMultiplierInput(value);
    const parsed = Number(value);
    if (value.trim() === '' || isNaN(parsed) || parsed <= 0) return;

    setSavedColombiaMultiplier(parsed);
    if (multiplierSaveTimerRef.current) clearTimeout(multiplierSaveTimerRef.current);
    multiplierSaveTimerRef.current = setTimeout(async () => {
      setIsSavingPromo(true);
      try {
        const dVal = Number(globalDiscountInput);
        const cleanDiscount = !isNaN(dVal) && dVal > 0 ? dVal : 0;
        await runAutoSave(() => api.saveGlobalDiscount(cleanDiscount, parsed, promoInternationalActive, promoColombiaActive));
      } finally {
        setIsSavingPromo(false);
      }
    }, 450);
  };

  const handleSaveDiscount = async () => {
    const dVal = Number(globalDiscountInput);
    const cleanDiscount = !isNaN(dVal) && dVal > 0 ? dVal : 0;
    const cleanMultiplier = getEffectiveMultiplier();

    setIsSavingPromo(true);
    try {
      setSavedColombiaMultiplier(cleanMultiplier);
      await runAutoSave(() => api.saveGlobalDiscount(cleanDiscount, cleanMultiplier, promoInternationalActive, promoColombiaActive));
      setSavedDiscountActive(cleanDiscount);
      if (cleanDiscount <= 0) setGlobalDiscountInput('');
    } finally {
      setIsSavingPromo(false);
    }
  };


  const [paymentVisibility, setPaymentVisibility] = useState<PaymentMethodsVisibility>({
    stripe: true,
    mercadopago: false,
    paypal: true,
    paypal_telegram: true,
    nequi_usa: true,
    direct_telegram_mode: false,
  });

  const handleToggleLeadCapture = async (enabled: boolean) => {
    setRequireLeadCapture(enabled);
    await runAutoSave(() => api.updateLeadCaptureSetting(enabled));
  };

  const handleTogglePaymentVisibility = async (key: keyof PaymentMethodsVisibility, value: boolean) => {
    const updated = { ...paymentVisibility, [key]: value };
    setPaymentVisibility(updated);
    await runAutoSave(() => api.updatePaymentMethodsVisibility(updated));
  };

  useEffect(() => {
    if (creator) {
      const normalizedProfile: CreatorProfile = {
        ...creator,
        blockedCountries: Array.isArray(creator.blockedCountries) ? creator.blockedCountries : [],
        links: Array.isArray(creator.links) ? creator.links : [],
        paymentSettings: creator.paymentSettings || {
          mercadoPagoAccessToken: '',
          mercadoPagoPublicKey: '',
          payPalClientId: '',
          payPalClientSecret: '',
          payPalMode: 'live',
          customPaymentLinks: []
        }
      };
      lastSavedProfileJsonRef.current = JSON.stringify(normalizedProfile);
      setProfile(normalizedProfile);
    }
    loadPurchases();
    loadVisitorLeads();
  }, [creator]);

  // Auto-guardado automático para cualquier edición en campos de texto del perfil (bio, nombre, mensaje de bloqueo, whatsapp, llaves de pago, etc.)
  useEffect(() => {
    if (isLoadingSettingsFromDb) return;
    const currentJson = JSON.stringify(profile);
    if (!lastSavedProfileJsonRef.current || currentJson === lastSavedProfileJsonRef.current) return;

    if (profileSaveTimerRef.current) clearTimeout(profileSaveTimerRef.current);
    profileSaveTimerRef.current = setTimeout(() => {
      lastSavedProfileJsonRef.current = currentJson;
      runAutoSave(async () => {
        await api.saveCreator(profile);
        onUpdateCreator(profile);
      });
    }, 650);

    return () => {
      if (profileSaveTimerRef.current) clearTimeout(profileSaveTimerRef.current);
    };
  }, [profile, isLoadingSettingsFromDb]);

  const loadPurchases = async () => {
    try {
      const data = await api.getPurchases(creator.handle);
      const list = Array.isArray(data) ? data : [];
      list.sort((a, b) => {
        const tA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return tB - tA;
      });
      // Filtrar pases de entrada a la página de Colombia del historial de ventas de contenido
      const filtered = list.filter((p) => {
        const titleLower = (p.mediaTitle || '').toLowerCase();
        const isPase = p.mediaId === 'acceso_pagina_colombia' || titleLower.includes('pase') || titleLower.includes('página web') || titleLower.includes('pagina web');
        return !isPase;
      });
      setPurchasesHistory(filtered);
    } catch {
      setPurchasesHistory([]);
    }
  };

  const loadVisitorLeads = async () => {
    try {
      const data = await api.getVisitorLeads();
      setVisitorLeads(Array.isArray(data) ? data : []);
    } catch {
      setVisitorLeads([]);
    }
  };

  const handleApprovePurchase = async (tokenOrId: string) => {
    try {
      const res = await api.approvePurchaseManual(tokenOrId);
      if (res.success) {
        await loadPurchases();
        if (onRefreshData) onRefreshData();
        const unlockToken = res.purchase?.token || tokenOrId;
        const unlockUrl = `${window.location.origin}/?unlock=${unlockToken}`;
        try {
          await navigator.clipboard.writeText(unlockUrl);
          alert(`✅ ¡Compra Aprobada Exitosamente!\n\nSe ha copiado al portapapeles el Enlace VIP de Desbloqueo:\n${unlockUrl}\n\nEnvíalo a tu cliente por Telegram si lo requiere.`);
        } catch {
          alert(`✅ ¡Compra Aprobada Exitosamente!\n\nEnlace VIP de Desbloqueo:\n${unlockUrl}`);
        }
      } else {
        alert(res.error || 'Error al aprobar la venta');
      }
    } catch {
      alert('Error de conexión al aprobar la venta');
    }
  };

  const handleBlockIp = async (ipAddress: string) => {
    if (!ipAddress || ipAddress === 'Detected') {
      alert('Dirección IP no válida para bloquear');
      return;
    }
    let deviceHash = '';
    try {
      deviceHash = localStorage.getItem('geolink_device_fingerprint') || '';
    } catch {}

    if (confirm(`¿Estás seguro de que deseas bloquear la IP ${ipAddress}? Este comprador y su dispositivo quedarán bloqueados en Supabase.`)) {
      try {
        const res = await api.blockIp(creator.handle, ipAddress, deviceHash);
        alert(res.message || `IP ${ipAddress} y Dispositivo bloqueados exitosamente.`);
        await loadPurchases();
        if (onRefreshData) onRefreshData();
      } catch {
        alert('Error al bloquear la IP y dispositivo');
      }
    }
  };

  const saveProfileImmediately = async (updatedProfile: CreatorProfile) => {
    lastSavedProfileJsonRef.current = JSON.stringify(updatedProfile);
    setProfile(updatedProfile);
    onUpdateCreator(updatedProfile);
    await runAutoSave(() => api.saveCreator(updatedProfile));
  };

  // Toggle Country in Geo-Block list (auto-guardado inmediato en Supabase)
  const toggleCountryBlock = (countryCode: string) => {
    const exists = profile.blockedCountries.includes(countryCode);
    const updatedList = exists
      ? profile.blockedCountries.filter(c => c !== countryCode)
      : [...profile.blockedCountries, countryCode];
    saveProfileImmediately({ ...profile, blockedCountries: updatedList });
  };

  const MIDDLE_EAST_COUNTRIES = ['MA', 'SA', 'AE', 'QA', 'BH', 'KW', 'OM', 'EG', 'IQ', 'IR', 'JO', 'LB'];

  const toggleMiddleEastGroupBlock = () => {
    const isGroupBlocked = MIDDLE_EAST_COUNTRIES.every(c => profile.blockedCountries.includes(c));
    const updatedList = isGroupBlocked
      ? profile.blockedCountries.filter(c => !MIDDLE_EAST_COUNTRIES.includes(c))
      : [...new Set([...profile.blockedCountries, ...MIDDLE_EAST_COUNTRIES])];
    saveProfileImmediately({ ...profile, blockedCountries: updatedList });
  };


  // Add new media item
  const handleSaveMediaItem = async () => {
    if (!newMedia.title || !newMedia.price) return;
    const itemToSave: MediaItem = {
      id: `media_${Date.now()}`,
      creatorId: profile.id,
      creatorHandle: profile.handle,
      title: newMedia.title || 'Contenido Exclusivo',
      description: newMedia.description || '',
      type: newMedia.type as any || 'video',
      price: Number(newMedia.price) || 9.99,
      currency: newMedia.currency || 'USD',
      previewUrl: newMedia.previewUrl || 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80',
      downloadUrl: newMedia.downloadUrl || 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
      fileSize: newMedia.fileSize || '350 MB',
      duration: newMedia.duration || '12:00 min',
      purchasesCount: 0,
      createdAt: new Date().toISOString()
    };

    await api.saveMediaItem(itemToSave);
    setIsAddingMedia(false);
    onRefreshData();
  };

  const handleDeleteMedia = async (id: string) => {
    if (confirm('¿Eliminar este contenido de la tienda?')) {
      await api.deleteMediaItem(id);
      onRefreshData();
    }
  };

  // Update existing media item
  const handleUpdateMediaItem = async () => {
    if (!editingMedia || !editingMedia.title || !editingMedia.price) return;
    const itemToSave: MediaItem = {
      ...editingMedia,
      createdAt: new Date().toISOString()
    };
    await api.saveMediaItem(itemToSave);
    setEditingMedia(null);
    onRefreshData();
  };

  // Add Custom Link (auto-guardado inmediato)
  const handleAddLink = () => {
    if (!newLinkTitle || !newLinkUrl) return;
    const link: CustomLink = {
      id: `link_${Date.now()}`,
      title: newLinkTitle,
      url: newLinkUrl,
      icon: newLinkIcon,
      active: true,
      clicks: 0
    };
    saveProfileImmediately({
      ...profile,
      links: [...profile.links, link]
    });
    setNewLinkTitle('');
    setNewLinkUrl('');
  };

  const handleToggleLinkActive = (id: string) => {
    const updated = profile.links.map(l => l.id === id ? { ...l, active: !l.active } : l);
    saveProfileImmediately({ ...profile, links: updated });
  };

  const handleDeleteLink = (id: string) => {
    const updated = profile.links.filter(l => l.id !== id);
    saveProfileImmediately({ ...profile, links: updated });
  };

  // Send WhatsApp Test
  const handleSendWaTest = async () => {
    if (!testPhone) return;
    setWaTestResponse('Enviando...');
    const res = await api.sendWhatsAppConfirmation(testPhone, 'Video Demo Exclusivo 4K', 'unlock_demo_123');
    setWaTestResponse(JSON.stringify(res, null, 2));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 text-white">
      
      {/* Header Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8 bg-slate-900 border border-slate-800 p-6 rounded-3xl">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs bg-purple-500/20 text-purple-300 font-bold px-3 py-1 rounded-full border border-purple-500/30">
              PANEL CREADOR / MODELO
            </span>
            <span className="text-xs text-slate-400">@{profile.handle}</span>
          </div>
          <h1 className="text-2xl font-bold text-white mt-1">Configuración y Gestión de @{profile.handle}</h1>
        </div>

        <div
          id="autosave-status-badge"
          className={`py-2.5 px-5 rounded-2xl border font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all ${
            isLoadingSettingsFromDb
              ? 'bg-slate-800 border-slate-700 text-slate-300'
              : (isSaving || autoSaveStatus === 'saving')
              ? 'bg-amber-500/15 border-amber-400/40 text-amber-300'
              : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
          }`}
        >
          {isLoadingSettingsFromDb ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin text-sky-400" />
              <span>Cargando configuración desde BD...</span>
            </>
          ) : (isSaving || autoSaveStatus === 'saving') ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin text-amber-300" />
              <span>Guardando automáticamente en BD...</span>
            </>
          ) : (
            <>
              <CheckCircle className="w-4 h-4 text-emerald-400" />
              <span>{saveSuccess ? '¡Guardado al instante en Supabase!' : 'Auto-guardado activo en Supabase'}</span>
            </>
          )}
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-4 mb-8">
        
        <button
          id="tab-geoblock"
          onClick={() => setActiveTab('geoblock')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl font-semibold text-xs md:text-sm transition-all ${
            activeTab === 'geoblock'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
              : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <ShieldAlert className="w-4 h-4 text-amber-400" />
          <span>Bloqueo Geográfico IP ({(profile.blockedCountries || []).length})</span>
        </button>

        <button
          id="tab-store"
          onClick={() => setActiveTab('store')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl font-semibold text-xs md:text-sm transition-all ${
            activeTab === 'store'
              ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40 shadow-sm'
              : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <ShoppingBag className="w-4 h-4 text-purple-400" />
          <span>Tienda Fotos/Videos ({Array.from(new Map((mediaItems || []).map(item => [item.id, item])).values()).length})</span>
        </button>

        <button
          id="tab-payments"
          onClick={() => setActiveTab('payments')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl font-semibold text-xs md:text-sm transition-all ${
            activeTab === 'payments'
              ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 shadow-sm'
              : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <CreditCard className="w-4 h-4 text-sky-400" />
          <span>Pasarelas de Pago API</span>
        </button>

        <button
          id="tab-whatsapp"
          onClick={() => setActiveTab('whatsapp')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl font-semibold text-xs md:text-sm transition-all ${
            activeTab === 'whatsapp'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm'
              : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <MessageSquare className="w-4 h-4 text-emerald-400" />
          <span>WhatsApp Notificaciones</span>
        </button>

        <button
          id="tab-links"
          onClick={() => setActiveTab('links')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl font-semibold text-xs md:text-sm transition-all ${
            activeTab === 'links'
              ? 'bg-pink-500/20 text-pink-300 border border-pink-500/40 shadow-sm'
              : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <LinkIcon className="w-4 h-4 text-pink-400" />
          <span>Perfil & Enlaces ({(profile.links || []).length})</span>
        </button>

        <button
          id="tab-sales"
          onClick={() => setActiveTab('sales')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl font-semibold text-xs md:text-sm transition-all ${
            activeTab === 'sales'
              ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 shadow-sm'
              : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <History className="w-4 h-4 text-indigo-400" />
          <span>Ventas & Descargas ({(purchasesHistory || []).length})</span>
        </button>

        <button
          id="tab-leads"
          onClick={() => { setActiveTab('leads'); loadVisitorLeads(); }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl font-semibold text-xs md:text-sm transition-all ${
            activeTab === 'leads'
              ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40 shadow-sm'
              : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <UserCheck className="w-4 h-4 text-purple-400" />
          <span>Prospectos / Leads ({(visitorLeads || []).length})</span>
        </button>

      </div>

      {/* TAB 1: GEO-BLOCKING MANAGER */}
      {activeTab === 'geoblock' && (
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 md:p-8 space-y-6">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-amber-500/20 text-amber-400 rounded-2xl border border-amber-500/30">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-white">Bloqueo Geográfico por Dirección IP</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Selecciona los países donde NO quieres que tu perfil y tienda sean visibles.
                </p>
              </div>
            </div>

            {/* Middle East & Morocco Master Toggle */}
            <button
              type="button"
              onClick={toggleMiddleEastGroupBlock}
              className={`w-full p-4 rounded-2xl border flex items-center justify-between transition-all cursor-pointer mb-4 ${
                MIDDLE_EAST_COUNTRIES.every(c => profile.blockedCountries.includes(c))
                  ? 'bg-red-950/60 border-red-500/80 text-red-300 shadow-md'
                  : 'bg-slate-800/60 border-slate-700/80 text-slate-300 hover:border-slate-600'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="text-2xl">🌍</span>
                <div className="text-left">
                  <span className="text-sm font-bold block">Bloquear Todo Medio Oriente y Marruecos</span>
                  <span className="text-xs opacity-70">Aplica a Arabia Saudita, Emiratos Árabes, Marruecos, Qatar, etc.</span>
                </div>
              </div>
              {MIDDLE_EAST_COUNTRIES.every(c => profile.blockedCountries.includes(c)) ? (
                <span className="text-xs bg-red-500/20 text-red-400 px-3 py-1 rounded-full font-bold">BLOQUEADO</span>
              ) : (
                <span className="text-xs text-emerald-400 font-semibold">Visible</span>
              )}
            </button>

            {/* Blocked Countries Selector Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {COUNTRIES_LIST.map((country) => {
                const isBlocked = profile.blockedCountries.includes(country.code);
                return (
                  <button
                    key={country.code}
                    id={`toggle-country-${country.code}`}
                    onClick={() => toggleCountryBlock(country.code)}
                    className={`p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                      isBlocked
                        ? 'bg-red-950/60 border-red-500/80 text-red-300 shadow-md'
                        : 'bg-slate-800/60 border-slate-700/80 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{country.flag}</span>
                      <span className="text-xs font-semibold">{country.name}</span>
                    </div>
                    {isBlocked ? (
                      <span className="text-[10px] bg-red-500/20 text-red-400 px-2 py-0.5 rounded-full font-bold">
                        BLOQUEADO
                      </span>
                    ) : (
                      <span className="text-[10px] text-emerald-400 font-semibold">
                        Visible
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Custom Blocked Message Input */}
            <div className="pt-4 border-t border-slate-800">
              <label className="block text-xs font-semibold text-slate-300 mb-2">
                Mensaje personalizado para visitantes bloqueados:
              </label>
              <textarea
                id="custom-blocked-message-input"
                rows={2}
                value={profile.blockedMessage}
                onChange={(e) => setProfile({ ...profile, blockedMessage: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-amber-500"
                placeholder="Escribe el motivo o advertencia cuando ingresen desde un país bloqueado..."
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: STORE MANAGER (Fotos y Videos) */}
      {activeTab === 'store' && (
        <div className="space-y-6">
          
          {/* Store Mode Selector Card */}
          <div className="bg-gradient-to-r from-purple-950/60 via-slate-900 to-indigo-950/60 border border-purple-500/40 rounded-3xl p-6 space-y-3 shadow-xl">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-400" />
              <h4 className="font-extrabold text-base text-white">Modo de Operación de la Tienda</h4>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Selecciona cómo deseas ofrecer tu contenido exclusivo a los visitantes. Puedes alternar entre suscripciones mensuales y ventas de productos individuales.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setProfile({ ...profile, storeMode: 'subscription' })}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                  (profile.storeMode || 'subscription') === 'subscription'
                    ? 'bg-purple-600/30 border-purple-500 text-white shadow-lg shadow-purple-900/30'
                    : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <div className="font-bold text-sm text-purple-300 mb-1 flex items-center gap-1.5">
                  👑 Membresía Suscripción
                </div>
                <div className="text-[11px] text-slate-300 leading-snug">
                  Muestra el botón de <strong>$50 USD Acceso Full</strong>. Desbloquea todo el catálogo estándar automáticamente por 30 días.
                </div>
              </button>

              <button
                type="button"
                onClick={() => setProfile({ ...profile, storeMode: 'store' })}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                  profile.storeMode === 'store'
                    ? 'bg-indigo-600/30 border-indigo-500 text-white shadow-lg shadow-indigo-900/30'
                    : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <div className="font-bold text-sm text-indigo-300 mb-1 flex items-center gap-1.5">
                  🛍️ Tienda de Ventas Individuales
                </div>
                <div className="text-[11px] text-slate-300 leading-snug">
                  Oculta la suscripción y vende cada foto o video de forma independiente por su precio asignado.
                </div>
              </button>

              <button
                type="button"
                onClick={() => setProfile({ ...profile, storeMode: 'hybrid' })}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                  profile.storeMode === 'hybrid'
                    ? 'bg-amber-600/30 border-amber-500 text-white shadow-lg shadow-amber-900/30'
                    : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <div className="font-bold text-sm text-amber-300 mb-1 flex items-center gap-1.5">
                  ⚡ Modo Híbrido (Ambos)
                </div>
                <div className="text-[11px] text-slate-300 leading-snug">
                  Ofrece el botón de Suscripción $50 USD y también permite la compra individual de cada producto.
                </div>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <h3 className="text-xl font-bold text-white">Gestión de Contenido Exclusivo</h3>
            <button
              id="add-media-item-button"
              onClick={() => setIsAddingMedia(!isAddingMedia)}
              className="py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs flex items-center gap-2 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Añadir Nuevo Foto/Video</span>
            </button>
          </div>

          {/* Add Media Item Form */}
          {isAddingMedia && (
            <div className="bg-slate-900 border border-purple-500/40 rounded-3xl p-6 space-y-4">
              <h4 className="font-bold text-base text-purple-300">Añadir Nuevo Producto Digital</h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Título del Contenido:</label>
                  <input
                    id="new-media-title-input"
                    type="text"
                    placeholder="ej. 🔥 Video Exclusivo Beach Uncut 4K"
                    value={newMedia.title}
                    onChange={(e) => setNewMedia({ ...newMedia, title: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">Tipo de Contenido:</label>
                  <select
                    id="new-media-type-select"
                    value={newMedia.type}
                    onChange={(e) => setNewMedia({ ...newMedia, type: e.target.value as any })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
                  >
                    <option value="video">🎥 Video Full HD / 4K</option>
                    <option value="photo">📸 Sesión / Set de Fotos</option>
                    <option value="bundle">📦 Pack Especial VIP</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">Precio:</label>
                  <input
                    id="new-media-price-input"
                    type="number"
                    step="0.5"
                    value={newMedia.price}
                    onChange={(e) => setNewMedia({ ...newMedia, price: parseFloat(e.target.value) })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">Moneda:</label>
                  <select
                    id="new-media-currency-select"
                    value={newMedia.currency}
                    onChange={(e) => setNewMedia({ ...newMedia, currency: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
                  >
                    <option value="USD">USD ($ Dólares)</option>
                    <option value="ARS">ARS ($ Pesos Argentinos)</option>
                    <option value="EUR">EUR (€ Euros)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">URL de Vista Previa (Blur/Portada):</label>
                  <div className="flex gap-2">
                    <input
                      id="new-media-preview-url-input"
                      type="text"
                      value={newMedia.previewUrl}
                      onChange={(e) => setNewMedia({ ...newMedia, previewUrl: e.target.value })}
                      className="flex-1 bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
                    />
                    <label className="bg-indigo-600 hover:bg-indigo-500 cursor-pointer px-3 py-2.5 rounded-xl text-xs font-bold text-white flex items-center justify-center shrink-0">
                      Subir
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          handleFileUpload(e.target.files[0], (url) => setNewMedia({ ...newMedia, previewUrl: url }));
                        }
                      }} />
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">URL de Descarga Directa (Archivo Real):</label>
                  <input
                    id="new-media-download-url-input"
                    type="text"
                    value={newMedia.downloadUrl}
                    onChange={(e) => setNewMedia({ ...newMedia, downloadUrl: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">Duración (ej. 10:00 min):</label>
                  <input
                    id="new-media-duration-input"
                    type="text"
                    placeholder="ej. 10:00 min"
                    value={newMedia.duration || ''}
                    onChange={(e) => setNewMedia({ ...newMedia, duration: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">Tamaño / Peso del Archivo:</label>
                  <input
                    id="new-media-filesize-input"
                    type="text"
                    placeholder="ej. 350 MB o 15 Fotos HD"
                    value={newMedia.fileSize || ''}
                    onChange={(e) => setNewMedia({ ...newMedia, fileSize: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
                  />
                </div>

                {/* Extra Premium Checkbox */}
                <div className="md:col-span-2 bg-slate-800/80 p-3 rounded-2xl border border-amber-500/30 flex items-center gap-3">
                  <input
                    id="new-media-extra-premium-checkbox"
                    type="checkbox"
                    checked={Boolean(newMedia.isExtraPremium)}
                    onChange={(e) => setNewMedia({ ...newMedia, isExtraPremium: e.target.checked })}
                    className="w-4 h-4 text-amber-500 rounded focus:ring-amber-400 cursor-pointer"
                  />
                  <label htmlFor="new-media-extra-premium-checkbox" className="text-xs font-bold text-amber-300 cursor-pointer flex items-center gap-1">
                    💎 Marcar como EXTRA PREMIUM (Excluido de la Suscripción Mensual $50 USD)
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">Descripción corta:</label>
                <textarea
                  id="new-media-desc-input"
                  rows={2}
                  value={newMedia.description}
                  onChange={(e) => setNewMedia({ ...newMedia, description: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  id="cancel-add-media-button"
                  onClick={() => setIsAddingMedia(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs"
                >
                  Cancelar
                </button>
                <button
                  id="save-new-media-button"
                  onClick={handleSaveMediaItem}
                  className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs"
                >
                  Guardar en Tienda
                </button>
              </div>
            </div>
          )}

          {/* Edit Media Item Form */}
          {editingMedia && (
            <div className="bg-slate-900 border border-indigo-500/40 rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-base text-indigo-300">Editar Producto Digital</h4>
                <span className="text-xs text-slate-400 font-mono">ID: {editingMedia.id}</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Título del Contenido:</label>
                  <input
                    id="edit-media-title-input"
                    type="text"
                    value={editingMedia.title}
                    onChange={(e) => setEditingMedia({ ...editingMedia, title: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">Tipo de Contenido:</label>
                  <select
                    id="edit-media-type-select"
                    value={editingMedia.type}
                    onChange={(e) => setEditingMedia({ ...editingMedia, type: e.target.value as any })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
                  >
                    <option value="video">🎥 Video Full HD / 4K</option>
                    <option value="photo">📸 Sesión / Set de Fotos</option>
                    <option value="bundle">📦 Pack Especial VIP</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">Precio:</label>
                  <input
                    id="edit-media-price-input"
                    type="number"
                    step="0.5"
                    value={editingMedia.price}
                    onChange={(e) => setEditingMedia({ ...editingMedia, price: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">Moneda:</label>
                  <select
                    id="edit-media-currency-select"
                    value={editingMedia.currency}
                    onChange={(e) => setEditingMedia({ ...editingMedia, currency: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
                  >
                    <option value="USD">USD ($ Dólares)</option>
                    <option value="ARS">ARS ($ Pesos Argentinos)</option>
                    <option value="EUR">EUR (€ Euros)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">URL de Vista Previa (Blur/Portada):</label>
                  <div className="flex gap-2">
                    <input
                      id="edit-media-preview-url-input"
                      type="text"
                      value={editingMedia.previewUrl}
                      onChange={(e) => setEditingMedia({ ...editingMedia, previewUrl: e.target.value })}
                      className="flex-1 bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
                    />
                    <label className="bg-indigo-600 hover:bg-indigo-500 cursor-pointer px-3 py-2.5 rounded-xl text-xs font-bold text-white flex items-center justify-center shrink-0">
                      Subir
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          handleFileUpload(e.target.files[0], (url) => setEditingMedia({ ...editingMedia, previewUrl: url }));
                        }
                      }} />
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">URL de Descarga Directa (Archivo Real):</label>
                  <input
                    id="edit-media-download-url-input"
                    type="text"
                    value={editingMedia.downloadUrl}
                    onChange={(e) => setEditingMedia({ ...editingMedia, downloadUrl: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">Duración (ej. 10:00 min):</label>
                  <input
                    id="edit-media-duration-input"
                    type="text"
                    placeholder="ej. 10:00 min"
                    value={editingMedia.duration || ''}
                    onChange={(e) => setEditingMedia({ ...editingMedia, duration: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">Tamaño / Peso del Archivo:</label>
                  <input
                    id="edit-media-filesize-input"
                    type="text"
                    placeholder="ej. 350 MB o 15 Fotos HD"
                    value={editingMedia.fileSize || ''}
                    onChange={(e) => setEditingMedia({ ...editingMedia, fileSize: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
                  />
                </div>

                {/* Extra Premium Checkbox */}
                <div className="md:col-span-2 bg-slate-800/80 p-3 rounded-2xl border border-amber-500/30 flex items-center gap-3">
                  <input
                    id="edit-media-extra-premium-checkbox"
                    type="checkbox"
                    checked={Boolean(editingMedia.isExtraPremium)}
                    onChange={(e) => setEditingMedia({ ...editingMedia, isExtraPremium: e.target.checked })}
                    className="w-4 h-4 text-amber-500 rounded focus:ring-amber-400 cursor-pointer"
                  />
                  <label htmlFor="edit-media-extra-premium-checkbox" className="text-xs font-bold text-amber-300 cursor-pointer flex items-center gap-1">
                    💎 Marcar como EXTRA PREMIUM (Excluido de la Suscripción Mensual $50 USD)
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">Descripción corta:</label>
                <textarea
                  id="edit-media-desc-input"
                  rows={2}
                  value={editingMedia.description}
                  onChange={(e) => setEditingMedia({ ...editingMedia, description: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  id="cancel-edit-media-button"
                  onClick={() => setEditingMedia(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  id="save-edit-media-button"
                  onClick={handleUpdateMediaItem}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs cursor-pointer"
                >
                  Guardar Cambios en Supabase & Tienda
                </button>
              </div>
            </div>
          )}

          {/* List of Store Items */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array.from(new Map((mediaItems || []).map(item => [item.id, item])).values())
              .sort((a, b) => {
                const tA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
                const tB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
                return tB - tA;
              })
              .map((item) => (
              <div key={item.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex gap-4 items-center">
                <img
                  src={item.previewUrl}
                  alt={item.title}
                  className="w-20 h-20 rounded-xl object-cover shrink-0 border border-slate-700"
                />
                <div className="flex-1 overflow-hidden">
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-sm text-white truncate">{item.title}</h4>
                    {item.isExtraPremium && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0">
                        💎 EXTRA PREMIUM
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-purple-400 font-semibold mt-0.5">
                    ${item.price.toFixed(2)} {item.currency}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Compras acumuladas: <span className="text-emerald-400">{item.purchasesCount}</span>
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    id={`edit-media-${item.id}`}
                    onClick={() => setEditingMedia({ ...item })}
                    className="p-2 bg-purple-950/60 text-purple-400 border border-purple-500/30 rounded-xl hover:bg-purple-900 transition-colors"
                    title="Editar contenido"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    id={`delete-media-${item.id}`}
                    onClick={() => handleDeleteMedia(item.id)}
                    className="p-2 bg-red-950/60 text-red-400 border border-red-500/30 rounded-xl hover:bg-red-900 transition-colors"
                    title="Eliminar contenido"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: PAYMENTS API CONFIGURATION */}
      {activeTab === 'payments' && (
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 md:p-8 space-y-6">
            <h3 className="text-xl font-bold text-white flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-sky-400" />
              <span>Configuración de Pasarelas de Pago API</span>
            </h3>

            {/* CONTROL DE REDIRECCION AUTOMATICA (MEXICO, USA, EUROPA, CANADA) */}
            <div className="bg-gradient-to-r from-blue-950/70 via-slate-900 to-indigo-950/70 border-2 border-indigo-500/50 rounded-3xl p-5 sm:p-6 space-y-4 shadow-xl">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <h4 className="font-extrabold text-base text-white flex items-center gap-2">
                    <span>🚀 Redirección Automática (USA, México, Canadá, Europa)</span>
                  </h4>
                  <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
                    Elige a dónde redirigir automáticamente al entrar a las visitas de estos países. Si ambas opciones están desactivadas, verán la vista normal actual.
                  </p>
                </div>
                <span className={"px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider shrink-0 " + (geoRedirectMode === "onlyfans" ? "bg-sky-500/20 text-sky-300 border border-sky-400/40" : geoRedirectMode === "instagram" ? "bg-pink-500/20 text-pink-300 border border-pink-400/40" : "bg-zinc-700/40 text-zinc-300 border border-zinc-600/40")}>
                  {geoRedirectMode === "onlyfans" ? "🔵 DIRECTO A ONLYFANS" : geoRedirectMode === "instagram" ? "🟣 DIRECTO A INSTAGRAM" : "⚪ DESACTIVADO (VISTA ACTUAL)"}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleSelectGeoRedirect("onlyfans")}
                  className={"p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 " + (geoRedirectMode === "onlyfans" ? "bg-sky-600/30 border-sky-400 ring-2 ring-sky-400/50 shadow-lg shadow-sky-500/20" : "bg-slate-950/60 border-slate-700/80 hover:border-slate-500 text-slate-400")}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-white flex items-center gap-1.5">
                      <span>💙 Direct OnlyFans</span>
                    </span>
                    <span className={"w-4 h-4 rounded-full border flex items-center justify-center text-[10px] " + (geoRedirectMode === "onlyfans" ? "border-sky-400 bg-sky-500 text-white font-bold" : "border-slate-600")}>
                      {geoRedirectMode === "onlyfans" ? "✓" : ""}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-snug">
                    Redirige de inmediato a <strong>onlyfans.com/angeline_le</strong> al ingresar sin mostrar nada más.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectGeoRedirect("instagram")}
                  className={"p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 " + (geoRedirectMode === "instagram" ? "bg-pink-600/30 border-pink-400 ring-2 ring-pink-400/50 shadow-lg shadow-pink-500/20" : "bg-slate-950/60 border-slate-700/80 hover:border-slate-500 text-slate-400")}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-white flex items-center gap-1.5">
                      <span>📸 Direct Instagram</span>
                    </span>
                    <span className={"w-4 h-4 rounded-full border flex items-center justify-center text-[10px] " + (geoRedirectMode === "instagram" ? "border-pink-400 bg-pink-500 text-white font-bold" : "border-slate-600")}>
                      {geoRedirectMode === "instagram" ? "✓" : ""}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-snug">
                    Redirige de inmediato a <strong>instagram.com/angelinecutet</strong> al ingresar sin mostrar nada más.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectGeoRedirect("none")}
                  className={"p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 " + (geoRedirectMode === "none" ? "bg-zinc-700/30 border-zinc-400 ring-2 ring-zinc-400/50 shadow-lg" : "bg-slate-950/60 border-slate-700/80 hover:border-slate-500 text-slate-400")}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-white flex items-center gap-1.5">
                      <span>⚪ Desactivar Redirección</span>
                    </span>
                    <span className={"w-4 h-4 rounded-full border flex items-center justify-center text-[10px] " + (geoRedirectMode === "none" ? "border-zinc-400 bg-zinc-400 text-black font-bold" : "border-slate-600")}>
                      {geoRedirectMode === "none" ? "✓" : ""}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-snug">
                    Si ambas están desactivadas, muestra la <strong>vista actual</strong> normal sin redirigir.
                  </p>
                </button>
              </div>
            </div>
            
            {/* CONTROL DE COBRO DE ENTRADA INTERNACIONAL ($10 USD NORMAL / $5 USD CON PROMO FUERA DE COLOMBIA) */}
            <div className={`rounded-3xl p-5 sm:p-6 border-2 transition-all shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
              internationalGateEnabled
                ? 'bg-gradient-to-r from-indigo-950/80 via-slate-900 to-purple-950/80 border-indigo-500/60'
                : 'bg-slate-900/90 border-slate-700/80'
            }`}>
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="font-extrabold text-base text-white flex items-center gap-2">
                    <span>🌍 Cobro de Entrada Internacional ({promoInternationalActive ? '$5.00 USD Promo' : '$10.00 USD'})</span>
                  </h4>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                    internationalGateEnabled
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                  }`}>
                    {internationalGateEnabled ? '🟢 ACTIVADO (ON)' : '🔴 DESACTIVADO (OFF)'}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-snug max-w-2xl">
                  {internationalGateEnabled
                    ? `Activo: A los visitantes fuera de Colombia se les pide pagar ${promoInternationalActive ? '$5.00 USD (Promo activa · link Stripe $5)' : '$10.00 USD (link Stripe $10)'} para ingresar, al volver van a tu Telegram y las imágenes se ven al 10% de blur. (Colombia sigue intacto en $35.000 COP).`
                    : 'Desactivado: Los visitantes fuera de Colombia entran directo sin pagar entrada, las imágenes se muestran al 50% de blur y sin botón de regalo gratis. (Colombia sigue pidiendo $35.000 COP normalmente).'}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleInternationalGate(true)}
                  className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                    internationalGateEnabled
                      ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                      : 'bg-slate-950 text-slate-400 border border-slate-700 hover:text-white'
                  }`}
                >
                  {promoInternationalActive ? '🟢 ACTIVAR $5 USD' : '🟢 ACTIVAR $10 USD'}
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleInternationalGate(false)}
                  className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                    !internationalGateEnabled
                      ? 'bg-rose-600 text-white shadow-lg shadow-rose-600/30'
                      : 'bg-slate-950 text-slate-400 border border-slate-700 hover:text-white'
                  }`}
                >
                  🔴 DESACTIVAR
                </button>
              </div>
            </div>

            {/* SECCIÓN DE PROMOCIONES Y DESCUENTOS ACTIVABLES */}
            <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/40 border border-amber-500/30 rounded-3xl p-5 sm:p-6 space-y-6 shadow-2xl">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <h4 className="font-extrabold text-base text-amber-300 flex items-center gap-2">
                    <span className="text-xl">🏷️</span>
                    <span>Gestión de Promociones y Descuentos Oficiales</span>
                  </h4>
                  <p className="text-xs text-slate-300 mt-1 leading-snug">
                    Activa o desactiva de forma independiente las promociones para clientes internacionales (Stripe) y para Colombia (Mercado Pago / Nequi).
                  </p>
                </div>
              </div>

              {/* DUAL PROMO GRID */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* 1. PROMOCIÓN FUERA DE COLOMBIA (STRIPE TIERS) */}
                <div className={`p-5 rounded-2xl border transition-all duration-300 flex flex-col justify-between ${
                  promoInternationalActive
                    ? 'bg-gradient-to-br from-amber-950/60 via-slate-900 to-slate-900 border-amber-500/70 shadow-lg shadow-amber-500/10'
                    : 'bg-slate-950/60 border-slate-800'
                }`}>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">🌍</span>
                        <div>
                          <span className="text-sm font-bold text-white block">Promoción Fuera de Colombia</span>
                          <span className="text-[10px] text-amber-400 font-semibold uppercase tracking-wider">Escala Stripe Tiers</span>
                        </div>
                      </div>

                      {/* Toggle Button */}
                      <button
                        type="button"
                        disabled={isSavingPromo}
                        onClick={() => handleTogglePromoInternational(!promoInternationalActive)}
                        className={`w-14 h-7 rounded-full p-1 transition-colors duration-300 ease-in-out cursor-pointer relative shrink-0 ${
                          promoInternationalActive ? 'bg-amber-500' : 'bg-slate-700'
                        }`}
                      >
                        <div className={`bg-white w-5 h-5 rounded-full shadow-md transform transition-transform duration-300 ease-in-out ${
                          promoInternationalActive ? 'translate-x-7' : 'translate-x-0'
                        }`} />
                      </button>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">
                      Al activarse, los precios se corren al tier inmediato inferior de Stripe garantizando el 100% de coincidencia con los links predefinidos:
                    </p>

                    {/* Visual Pills for Stripe Shift */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-1">
                      <div className="bg-slate-900/90 border border-amber-500/30 rounded-lg px-2 py-1 text-center">
                        <span className="text-[10px] text-rose-400 line-through font-bold block">$50</span>
                        <span className="text-xs text-amber-300 font-black block">➔ $30 USD</span>
                      </div>
                      <div className="bg-slate-900/90 border border-amber-500/30 rounded-lg px-2 py-1 text-center">
                        <span className="text-[10px] text-rose-400 line-through font-bold block">$30</span>
                        <span className="text-xs text-amber-300 font-black block">➔ $20 USD</span>
                      </div>
                      <div className="bg-slate-900/90 border border-amber-500/30 rounded-lg px-2 py-1 text-center">
                        <span className="text-[10px] text-rose-400 line-through font-bold block">$20</span>
                        <span className="text-xs text-amber-300 font-black block">➔ $10 USD</span>
                      </div>
                      <div className="bg-slate-900/90 border border-amber-500/30 rounded-lg px-2 py-1 text-center">
                        <span className="text-[10px] text-rose-400 line-through font-bold block">$10</span>
                        <span className="text-xs text-amber-300 font-black block">➔ $5 USD</span>
                      </div>
                      <div className="bg-slate-900/90 border border-slate-700 rounded-lg px-2 py-1 text-center col-span-2 sm:col-span-1">
                        <span className="text-[10px] text-slate-400 block">Mínimo</span>
                        <span className="text-xs text-slate-200 font-black block">$5 (se queda en $5)</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-white/5 mt-4 flex items-center justify-between text-xs">
                    <span className="text-slate-400">Estado:</span>
                    <span className={`font-bold px-2 py-0.5 rounded-full text-[10px] ${
                      promoInternationalActive
                        ? 'bg-amber-500 text-slate-950 font-black animate-pulse'
                        : 'bg-slate-800 text-slate-400'
                    }`}>
                      {promoInternationalActive ? '🔥 PROMO STRIPE ACTIVA' : 'DESACTIVADA'}
                    </span>
                  </div>
                </div>

                {/* 2. PROMOCIÓN COLOMBIA (20% OFF COP) */}
                <div className={`p-5 rounded-2xl border transition-all duration-300 flex flex-col justify-between ${
                  promoColombiaActive
                    ? 'bg-gradient-to-br from-emerald-950/60 via-slate-900 to-slate-900 border-emerald-500/70 shadow-lg shadow-emerald-500/10'
                    : 'bg-slate-950/60 border-slate-800'
                }`}>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">🇨🇴</span>
                        <div>
                          <span className="text-sm font-bold text-white block">Promoción Colombia</span>
                          <span className="text-[10px] text-emerald-400 font-semibold uppercase tracking-wider">20% Descuento COP</span>
                        </div>
                      </div>

                      {/* Toggle Button */}
                      <button
                        type="button"
                        disabled={isSavingPromo}
                        onClick={() => handleTogglePromoColombia(!promoColombiaActive)}
                        className={`w-14 h-7 rounded-full p-1 transition-colors duration-300 ease-in-out cursor-pointer relative shrink-0 ${
                          promoColombiaActive ? 'bg-emerald-500' : 'bg-slate-700'
                        }`}
                      >
                        <div className={`bg-white w-5 h-5 rounded-full shadow-md transform transition-transform duration-300 ease-in-out ${
                          promoColombiaActive ? 'translate-x-7' : 'translate-x-0'
                        }`} />
                      </button>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">
                      Aplica automáticamente un <strong className="text-emerald-400">20% de descuento</strong> sobre todos los precios en pesos colombianos para <strong>Mercado Pago</strong>, <strong>Nequi</strong> y <strong>Transferencias</strong>.
                    </p>

                    {/* Multiplicador Colombia (Auto-guardado inmediato en Supabase) */}
                    <div className="pt-2">
                      <label className="block text-[10px] uppercase font-bold text-sky-300 mb-1">
                        Multiplicador Base Colombia (x) — se guarda solo al editar:
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="1"
                          max="50"
                          placeholder={isLoadingSettingsFromDb ? '...' : '7'}
                          disabled={isLoadingSettingsFromDb}
                          value={colombiaMultiplierInput}
                          onChange={(e) => handleMultiplierChange(e.target.value)}
                          onBlur={handleSaveDiscount}
                          className="w-full bg-slate-900 border border-sky-500/40 rounded-xl px-4 py-2 text-xs font-bold text-white outline-none focus:border-sky-400 font-mono disabled:opacity-50"
                        />
                        <span className="px-3 py-2 bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 font-bold text-[11px] rounded-xl shrink-0">
                          {isSavingPromo ? '⏳ Guardando...' : '✅ Auto'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-white/5 mt-4 flex items-center justify-between text-xs">
                    <span className="text-slate-400">Estado:</span>
                    <span className={`font-bold px-2 py-0.5 rounded-full text-[10px] ${
                      promoColombiaActive
                        ? 'bg-emerald-500 text-slate-950 font-black animate-pulse'
                        : 'bg-slate-800 text-slate-400'
                    }`}>
                      {promoColombiaActive ? '✅ 20% OFF COLOMBIA ACTIVO' : 'DESACTIVADA'}
                    </span>
                  </div>
                </div>
              </div>
            </div>


            {/* VISIBILIDAD DE MÉTODOS DE PAGO */}
            <div className="bg-slate-800/60 border border-slate-700/80 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-sm text-indigo-300 flex items-center gap-2">
                    <Eye className="w-4 h-4 text-indigo-400" />
                    <span>Visibilidad de Botones de Pago en Checkout</span>
                  </h4>
                  <p className="text-xs text-slate-400 mt-1">
                    Oculta o muestra los botones de pago que verán tus clientes internacionales. (En Colombia Mercado Pago y Nequi permanecen siempre visibles). No altera tus credenciales API ni el procesamiento.
                  </p>
                </div>
              </div>

              {/* MODO DIRECTO TELEGRAM TOGGLE */}
              <div className="flex items-center justify-between p-4 bg-emerald-950/20 border border-emerald-900/30 rounded-2xl mb-4">
                <div className="pr-4">
                  <h4 className="text-sm font-semibold text-emerald-100 flex items-center gap-2">
                    <MessageCircle className="w-4 h-4 text-emerald-400" />
                    MODO DIRECTO TELEGRAM
                  </h4>
                  <p className="text-xs text-emerald-200/70 mt-1">
                    Si activas esto, al hacer clic en un producto los clientes irán directo a tu Telegram para solicitártelo manualmente. Se ocultarán todas las pasarelas.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleTogglePaymentVisibility('direct_telegram_mode', !paymentVisibility.direct_telegram_mode)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${paymentVisibility.direct_telegram_mode ? 'bg-emerald-500' : 'bg-slate-700'}`}
                >
                  <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${paymentVisibility.direct_telegram_mode ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {/* Stripe (Tarjetas Internacionales) */}
                <div className="flex items-center justify-between p-3.5 bg-slate-900/80 border border-slate-700/60 rounded-xl">
                  <div className="flex items-center gap-3">
                    <span className="text-base shrink-0">💳</span>
                    <div>
                      <div className="text-xs font-bold text-white">Stripe (Tarjetas Internacionales)</div>
                      <div className="text-[10px] text-slate-400">Checkout Oficial Directo · Visa, Mastercard, Apple/Google Pay</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleTogglePaymentVisibility('stripe', !paymentVisibility.stripe)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${paymentVisibility.stripe ? 'bg-purple-500' : 'bg-slate-700'}`}
                  >
                    <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${paymentVisibility.stripe ? 'translate-x-5' : 'translate-x-0'}`} />
                  </button>
                </div>

                {/* Stripe Credentials */}
            <div className="bg-slate-800/60 border border-slate-700/80 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-sm text-purple-300">Stripe Live API Credentials</h4>
                <span className="text-[10px] bg-purple-500/20 text-purple-300 px-2 py-0.5 rounded font-semibold">
                  Stripe Live API
                </span>
              </div>

              <div className="bg-emerald-950/40 border border-emerald-500/30 rounded-xl p-3 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div className="text-xs text-emerald-200 leading-relaxed">
                  <span className="font-bold text-emerald-300">Protección Anti-Baneo de Stripe Activada: </span>
                  Todos los títulos, descripciones y metadatos enviados a Stripe se sanitizan automáticamente a conceptos neutros PG-13 (ej. "Pase Digital VIP") para garantizar el cumplimiento 100% estricto con las políticas de Stripe.
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Stripe Publishable Key:</label>
                  <input
                    id="stripe-publishable-key-input"
                    type="text"
                    placeholder="pk_live_..."
                    value={profile.paymentSettings?.stripePublishableKey || ''}
                    onChange={(e) => setProfile({
                      ...profile,
                      paymentSettings: {
                        ...profile.paymentSettings,
                        stripePublishableKey: e.target.value
                      }
                    })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-sm text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">Stripe Secret Key:</label>
                  <input
                    id="stripe-secret-key-input"
                    type="password"
                    placeholder="sk_live_..."
                    value={profile.paymentSettings?.stripeSecretKey || ''}
                    onChange={(e) => setProfile({
                      ...profile,
                      paymentSettings: {
                        ...profile.paymentSettings,
                        stripeSecretKey: e.target.value
                      }
                    })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-sm text-white font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Mercado Pago */}
                <div className="flex items-center justify-between p-3.5 bg-slate-900/80 border border-slate-700/60 rounded-xl">
                  <div className="flex items-center gap-3">
                    <CreditCard className="w-5 h-5 text-sky-400 shrink-0" />
                    <div>
                      <div className="text-xs font-bold text-white">Mercado Pago</div>
                      <div className="text-[10px] text-slate-400">Tarjetas fuera de Colombia (en CO siempre visible)</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleTogglePaymentVisibility('mercadopago', !paymentVisibility.mercadopago)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${paymentVisibility.mercadopago ? 'bg-sky-500' : 'bg-slate-700'}`}
                  >
                    <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${paymentVisibility.mercadopago ? 'translate-x-5' : 'translate-x-0'}`} />
                  </button>
                </div>

                {/* PayPal Live API */}
                <div className="flex items-center justify-between p-3.5 bg-slate-900/80 border border-slate-700/60 rounded-xl">
                  <div className="flex items-center gap-3">
                    <div className="w-5 h-5 rounded bg-blue-600/30 text-blue-400 font-extrabold italic text-xs flex items-center justify-center shrink-0">P</div>
                    <div>
                      <div className="text-xs font-bold text-white">PayPal (API Directa)</div>
                      <div className="text-[10px] text-slate-400">Checkout Oficial API</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleTogglePaymentVisibility('paypal', !paymentVisibility.paypal)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${paymentVisibility.paypal ? 'bg-blue-500' : 'bg-slate-700'}`}
                  >
                    <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${paymentVisibility.paypal ? 'translate-x-5' : 'translate-x-0'}`} />
                  </button>
                </div>

                {/* PayPal Telegram */}
                <div className="flex items-center justify-between p-3.5 bg-slate-900/80 border border-slate-700/60 rounded-xl">
                  <div className="flex items-center gap-3">
                    <Send className="w-5 h-5 text-emerald-400 shrink-0" />
                    <div>
                      <div className="text-xs font-bold text-white">PayPal vía Telegram</div>
                      <div className="text-[10px] text-slate-400">Enlace paypal.me + Chat</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleTogglePaymentVisibility('paypal_telegram', !paymentVisibility.paypal_telegram)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${paymentVisibility.paypal_telegram ? 'bg-emerald-500' : 'bg-slate-700'}`}
                  >
                    <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${paymentVisibility.paypal_telegram ? 'translate-x-5' : 'translate-x-0'}`} />
                  </button>
                </div>

                {/* Nequi USA */}
                <div className="flex items-center justify-between p-3.5 bg-slate-900/80 border border-slate-700/60 rounded-xl">
                  <div className="flex items-center gap-3">
                    <span className="text-base shrink-0">🇨🇴</span>
                    <div>
                      <div className="text-xs font-bold text-white">Nequi Giro USA</div>
                      <div className="text-[10px] text-slate-400">Giros desde Estados Unidos</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleTogglePaymentVisibility('nequi_usa', !paymentVisibility.nequi_usa)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${paymentVisibility.nequi_usa ? 'bg-purple-500' : 'bg-slate-700'}`}
                  >
                    <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${paymentVisibility.nequi_usa ? 'translate-x-5' : 'translate-x-0'}`} />
                  </button>
                </div>
              </div>
            </div>

            {/* Mercado Pago */}
            <div className="bg-slate-800/60 border border-slate-700/80 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-sm text-sky-300">Mercado Pago API Credentials</h4>
                <span className="text-[10px] bg-sky-500/20 text-sky-300 px-2 py-0.5 rounded font-semibold">
                  Mercado Pago Direct
                </span>
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">Mercado Pago Access Token:</label>
                <input
                  id="mp-access-token-input"
                  type="password"
                  placeholder="APP_USR-xxxxxx-xxxxxx-xxxxxx"
                  value={profile.paymentSettings?.mercadoPagoAccessToken || ''}
                  onChange={(e) => setProfile({
                    ...profile,
                    paymentSettings: {
                      mercadoPagoPublicKey: profile.paymentSettings?.mercadoPagoPublicKey || '',
                      payPalClientId: profile.paymentSettings?.payPalClientId || '',
                      payPalClientSecret: profile.paymentSettings?.payPalClientSecret || '',
                      payPalMode: profile.paymentSettings?.payPalMode || 'live',
                      customPaymentLinks: profile.paymentSettings?.customPaymentLinks || [],
                      mercadoPagoAccessToken: e.target.value
                    }
                  })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-sm text-white font-mono"
                />
              </div>
            </div>

            {/* PayPal */}
            <div className="bg-slate-800/60 border border-slate-700/80 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-sm text-blue-300">PayPal REST API Credentials</h4>
                <span className="text-[10px] bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded font-semibold">
                  PayPal REST v2
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">PayPal Client ID:</label>
                  <input
                    id="paypal-client-id-input"
                    type="text"
                    placeholder="AXXXXXX..."
                    value={profile.paymentSettings?.payPalClientId || ''}
                    onChange={(e) => setProfile({
                      ...profile,
                      paymentSettings: {
                        mercadoPagoAccessToken: profile.paymentSettings?.mercadoPagoAccessToken || '',
                        mercadoPagoPublicKey: profile.paymentSettings?.mercadoPagoPublicKey || '',
                        payPalClientSecret: profile.paymentSettings?.payPalClientSecret || '',
                        payPalMode: profile.paymentSettings?.payPalMode || 'live',
                        customPaymentLinks: profile.paymentSettings?.customPaymentLinks || [],
                        payPalClientId: e.target.value
                      }
                    })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-sm text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">PayPal Client Secret:</label>
                  <input
                    id="paypal-secret-input"
                    type="password"
                    placeholder="EXXXXXX..."
                    value={profile.paymentSettings?.payPalClientSecret || ''}
                    onChange={(e) => setProfile({
                      ...profile,
                      paymentSettings: {
                        mercadoPagoAccessToken: profile.paymentSettings?.mercadoPagoAccessToken || '',
                        mercadoPagoPublicKey: profile.paymentSettings?.mercadoPagoPublicKey || '',
                        payPalClientId: profile.paymentSettings?.payPalClientId || '',
                        payPalMode: profile.paymentSettings?.payPalMode || 'live',
                        customPaymentLinks: profile.paymentSettings?.customPaymentLinks || [],
                        payPalClientSecret: e.target.value
                      }
                    })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-sm text-white font-mono"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ULTRAMSG WHATSAPP SERVICE */}
      {activeTab === 'whatsapp' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 md:p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-emerald-500/20 text-emerald-400 rounded-2xl border border-emerald-500/30">
              <MessageSquare className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-white">Servicio de Notificaciones de WhatsApp (UltraMsg API)</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Envía automáticamente comprobantes y enlaces de descarga a WhatsApp al confirmar el pago.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1">Número de WhatsApp de la creadora:</label>
            <input
              id="creator-whatsapp-number-input"
              type="tel"
              placeholder="+5491155443322"
              value={profile.whatsappNumber}
              onChange={(e) => setProfile({ ...profile, whatsappNumber: e.target.value })}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
            />
          </div>

          {/* Test WhatsApp Message Tool */}
          <div className="pt-4 border-t border-slate-800 space-y-3">
            <h4 className="font-bold text-sm text-emerald-300">Prueba de Envío de Mensaje WhatsApp</h4>
            <div className="flex gap-2">
              <input
                id="test-phone-input"
                type="tel"
                placeholder="Número destino (+549...)"
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                className="flex-1 bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
              />
              <button
                id="send-test-whatsapp-button"
                onClick={handleSendWaTest}
                className="py-2.5 px-5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl flex items-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" /> Probador
              </button>
            </div>

            {waTestResponse && (
              <pre className="bg-slate-950 p-3 rounded-xl border border-slate-800 text-xs text-emerald-300 overflow-x-auto">
                {waTestResponse}
              </pre>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: LINKS & PROFILE BRANDING */}
      {activeTab === 'links' && (
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 md:p-8 space-y-6">
            <h3 className="text-xl font-bold text-white">Información de Perfil & Enlaces Estilo Link.me</h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Nombre Público:</label>
                <input
                  id="creator-name-input"
                  type="text"
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">Handle / Usuario:</label>
                <input
                  id="creator-handle-input"
                  type="text"
                  value={profile.handle}
                  onChange={(e) => setProfile({ ...profile, handle: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">URL de Foto de Perfil:</label>
                <input
                  id="creator-avatar-input"
                  type="text"
                  value={profile.avatar}
                  onChange={(e) => setProfile({ ...profile, avatar: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">URL de Portada Banner:</label>
                <input
                  id="creator-banner-input"
                  type="text"
                  value={profile.banner}
                  onChange={(e) => setProfile({ ...profile, banner: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1">Biografía / Presentación:</label>
              <textarea
                id="creator-bio-input"
                rows={3}
                value={profile.bio}
                onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
              />
            </div>

            {/* Custom Links Management */}
            <div className="pt-4 border-t border-slate-800 space-y-4">
              <h4 className="font-bold text-sm text-pink-300">Añadir Enlace Personalizado</h4>
              
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  id="new-link-title-input"
                  type="text"
                  placeholder="Título (ej. Telegram VIP)"
                  value={newLinkTitle}
                  onChange={(e) => setNewLinkTitle(e.target.value)}
                  className="bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
                />
                <input
                  id="new-link-url-input"
                  type="text"
                  placeholder="URL Destino"
                  value={newLinkUrl}
                  onChange={(e) => setNewLinkUrl(e.target.value)}
                  className="bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-white"
                />
                <button
                  id="add-custom-link-button"
                  onClick={handleAddLink}
                  className="py-2.5 bg-pink-600 hover:bg-pink-500 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Añadir Enlace
                </button>
              </div>

              {/* List of Custom Links */}
              <div className="space-y-2 pt-2">
                {profile.links.map((link) => (
                  <div key={link.id} className="bg-slate-800/80 border border-slate-700 p-3 rounded-xl flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={link.active}
                        onChange={() => handleToggleLinkActive(link.id)}
                        className="w-4 h-4 rounded text-purple-600 bg-slate-900 border-slate-700 cursor-pointer"
                      />
                      <span className={`text-sm font-semibold ${link.active ? 'text-white' : 'text-slate-500 line-through'}`}>
                        {link.title}
                      </span>
                      <span className="text-xs text-slate-400 truncate max-w-xs">({link.url})</span>
                    </div>

                    <button
                      id={`delete-link-${link.id}`}
                      onClick={() => handleDeleteLink(link.id)}
                      className="text-red-400 p-1 hover:bg-slate-700 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: SALES & DOWNLOADS HISTORY */}
      {activeTab === 'sales' && (
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 md:p-8 space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <h3 className="text-xl font-bold text-white">Historial de Ventas Verificadas</h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleClearPendingPurchases}
                  className="px-3 py-1.5 bg-rose-950/80 hover:bg-rose-900 border border-rose-500/50 text-rose-200 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                  <span>Eliminar Pendientes</span>
                </button>
                <button
                  id="refresh-sales-history-button"
                  onClick={async () => {
    setIsRefreshing(true);
    await Promise.all([
      loadPurchases(),
      loadVisitorLeads(),
      loadColombiaRequests()
    ]);
    setTimeout(() => setIsRefreshing(false), 800);
  }}
                  className="p-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-xs text-slate-300 flex items-center gap-1.5 cursor-pointer border border-slate-700/60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-indigo-400' : ''}`} />
                  <span>{isRefreshing ? 'Actualizando...' : 'Actualizar'}</span>
                </button>
              </div>
            </div>

            {purchasesHistory.length === 0 ? (
              <div className="text-center py-12 text-slate-400">
                <History className="w-12 h-12 mx-auto mb-2 opacity-50" />
                <p>Aún no hay compras registradas para esta modelo.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-slate-800 text-slate-400 uppercase">
                    <tr>
                      <th className="p-3 rounded-l-xl">Fecha</th>
                      <th className="p-3">Contenido Seleccionado</th>
                      <th className="p-3">Comprador / Ubicación IP</th>
                      <th className="p-3">Método</th>
                      <th className="p-3">Monto</th>
                      <th className="p-3">Estado</th>
                      <th className="p-3 rounded-r-xl">Grupo / Telegram Contenido</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {purchasesHistory
                      .filter((p) => {
                        const titleLower = (p.mediaTitle || '').toLowerCase();
                        return p.mediaId !== 'acceso_pagina_colombia' && !titleLower.includes('pase') && !titleLower.includes('página web') && !titleLower.includes('pagina web');
                      })
                      .map((p) => {
                      const titleLower = (p.mediaTitle || '').toLowerCase();
                      const isPaseEntrada = false;
                      const isFullAccess = p.mediaId === 'acceso_full_cat_actual' || p.mediaId?.includes('acceso_full') || titleLower.includes('full');
                      const matchedMedia = mediaItems.find(m => m.id === p.mediaId || m.title?.toLowerCase() === titleLower);
                      const isColombiaBuyer = p.paymentMethod === 'MERCADOPAGO' || p.paymentMethod === 'NEQUI' || p.currency === 'COP' || p.countryCode === 'CO' || (p.buyerPhone && (p.buyerPhone.startsWith('3') || p.buyerPhone.startsWith('+57'))) || isPaseEntrada;
                      const countryLabel = isColombiaBuyer ? '🇨🇴 Colombia' : p.countryCode ? `🌐 ${p.countryCode}` : '🌐 Internacional';

                      // Compute dynamic USD amount for international sales & COP amount for Colombia sales
                      let rawUsd = p.amount;
                      if (matchedMedia && matchedMedia.price) {
                        rawUsd = matchedMedia.price;
                      } else if (rawUsd >= 100 && rawUsd % 100 === 0 && p.currency !== 'COP') {
                        rawUsd = rawUsd / 100;
                      }

                      const mult = Number(colombiaMultiplierInput) > 0 ? Number(colombiaMultiplierInput) : 1;
                      let copPrice = 35000;
                      if (p.currency === 'COP' || (p.amount >= 1000 && isColombiaBuyer)) {
                        copPrice = p.amount;
                      } else if (isPaseEntrada) {
                        copPrice = 35000;
                      } else if (isFullAccess) {
                        copPrice = Math.round(rawUsd * mult * 3500 * 2);
                      } else if (rawUsd > 0) {
                        copPrice = Math.round(rawUsd * mult * 3500);
                      }

                      // Target Telegram Group / Channel Link
                      const targetTelegramGroup = p.downloadUrl || matchedMedia?.downloadUrl || 'https://t.me/+BzLMicXEu3cxNDFh';
                      
                      let cleanPhoneDigits = (p.buyerPhone || '').replace(/[^0-9]/g, '');
                      if (cleanPhoneDigits.startsWith('57') && cleanPhoneDigits.length > 10) {
                        cleanPhoneDigits = cleanPhoneDigits.substring(2);
                      }
                      const clientChatUrl = cleanPhoneDigits ? `https://t.me/+57${cleanPhoneDigits}` : (p.buyerEmail && !p.buyerEmail.includes('@') ? `https://t.me/${p.buyerEmail.replace('@', '')}` : null);

                      return (
                        <tr key={p.id}>
                          <td className="p-3 text-slate-400 font-mono text-[11px] whitespace-nowrap">
                            {new Date(p.createdAt).toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                            <span className="text-zinc-500 block text-[10px]">{new Date(p.createdAt).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                          </td>
                          <td className="p-3">
                            <div className="flex items-center gap-2">
                              {isPaseEntrada ? (
                                <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/40 text-[10px] font-black uppercase shrink-0">
                                  🇨🇴 Pase Web
                                </span>
                              ) : matchedMedia?.type === 'video' ? (
                                <span className="px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/40 text-[10px] font-black uppercase shrink-0">
                                  🎥 Video
                                </span>
                              ) : matchedMedia?.type === 'bundle' ? (
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-black uppercase shrink-0">
                                  📦 Pack
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/40 text-[10px] font-black uppercase shrink-0">
                                  📸 Foto
                                </span>
                              )}
                              <div className="font-bold text-white text-xs">
                                {p.mediaTitle}
                                {matchedMedia?.duration && (
                                  <span className="text-[10px] text-slate-400 block font-normal">⏱️ {matchedMedia.duration}</span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="p-3 space-y-1">
                            <div className="font-semibold text-white">{p.buyerPhone || 'Sin teléfono'}</div>
                            {p.buyerEmail && <div className="text-slate-400 text-[10px] truncate max-w-[140px]">{p.buyerEmail}</div>}
                            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                              <span className="text-[10px] font-bold text-amber-300 bg-amber-950/70 border border-amber-500/40 px-1.5 py-0.5 rounded">
                                {countryLabel}
                              </span>
                              {p.ipAddress ? (
                                <span className="text-[10px] font-mono text-cyan-300 bg-cyan-950/80 border border-cyan-700/50 px-1.5 py-0.5 rounded">
                                  🌐 {p.ipAddress}
                                </span>
                              ) : (
                                <span className="text-[10px] font-mono text-slate-500 bg-slate-800 px-1.5 py-0.5 rounded">
                                  🌐 IP No reg.
                                </span>
                              )}
                              {p.ipAddress && (
                                <button
                                  onClick={() => handleBlockIp(p.ipAddress!)}
                                  title={`Bloquear IP ${p.ipAddress}`}
                                  className="px-1.5 py-0.5 bg-red-950 hover:bg-red-800 text-red-200 border border-red-500/50 rounded text-[9px] font-bold transition-all cursor-pointer shadow flex items-center gap-0.5"
                                >
                                  🚫 Bloquear
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="p-3 uppercase font-mono text-purple-300 text-xs font-bold">{p.paymentMethod}</td>
                          <td className="p-3">
                            {isColombiaBuyer ? (
                              <div>
                                <div className="font-extrabold text-amber-300 text-xs">
                                  ${copPrice.toLocaleString('es-CO')} COP
                                </div>
                                <span className="text-[10px] text-slate-400 block font-semibold">(${rawUsd} USD)</span>
                              </div>
                            ) : (
                              <div className="font-bold text-emerald-400 text-xs">${rawUsd} {p.currency || 'USD'}</div>
                            )}
                          </td>
                          <td className="p-3">
                            <div className="flex items-center gap-2">
                              <span className={`px-2 py-0.5 rounded font-bold text-[11px] ${p.status === 'completed' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'}`}>
                                {p.status}
                              </span>
                              {p.status !== 'completed' && (
                                <button
                                  onClick={() => handleApprovePurchase(p.token || p.id)}
                                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[10px] font-bold shadow-md transition-all cursor-pointer flex items-center gap-1 shrink-0"
                                >
                                  <CheckCircle className="w-3 h-3" /> Aprobar Manual
                                </button>
                              )}
                              <button
                                onClick={() => handleDeletePurchase(p.id)}
                                title="Eliminar registro"
                                className="p-1 bg-rose-950/80 hover:bg-rose-800 border border-rose-500/50 text-rose-300 rounded-md transition-all cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                          <td className="p-3">
                            <div className="flex flex-col gap-1">
                              <a
                                href={targetTelegramGroup}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1.5 bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white rounded-xl text-[10px] font-extrabold shadow transition-all cursor-pointer inline-flex items-center gap-1.5 w-fit"
                              >
                                <Send className="w-3 h-3" />
                                <span>Abrir Grupo / Canal ✈️</span>
                              </a>
                              {clientChatUrl && (
                                <a
                                  href={clientChatUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[10px] text-purple-300 hover:text-purple-200 font-semibold flex items-center gap-1 hover:underline"
                                >
                                  💬 Chat del comprador
                                </a>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        

          <div className="bg-gradient-to-r from-purple-950/80 via-slate-900 to-indigo-950/80 border-2 border-purple-500/50 rounded-3xl p-6 space-y-4 shadow-xl">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <span>🇨🇴 Solicitudes de Acceso Colombia ($10 USD / $35.000 COP)</span>
                  <span className="bg-amber-400/20 text-amber-300 border border-amber-400/40 text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                    Aprobación Nequi
                  </span>
                </h3>
                <p className="text-xs text-slate-300 mt-1 leading-snug">
                  Usuarios en Colombia que pagaron o enviaron comprobante por Nequi Llave Bre-B para ingresar a la página web.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={handleClearPendingColombiaAccess}
                  className="px-3 py-1.5 bg-rose-950/80 hover:bg-rose-900 border border-rose-500/50 text-rose-200 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                  <span>Eliminar Pendientes</span>
                </button>
                <button
                  onClick={async () => {
    setIsRefreshing(true);
    await Promise.all([
      loadPurchases(),
      loadVisitorLeads(),
      loadColombiaRequests()
    ]);
    setTimeout(() => setIsRefreshing(false), 800);
  }}
                  className="px-3 py-1.5 bg-purple-900/60 hover:bg-purple-800 border border-purple-500/40 text-purple-200 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-purple-300' : ''}`} />
                  <span>{isRefreshing ? 'Actualizando...' : 'Actualizar'}</span>
                </button>
              </div>
            </div>

            {/* Interruptor rápido Cobro Entrada Internacional ($10 USD / $5 USD Promo) */}
            <div className="p-3.5 bg-indigo-950/50 border border-indigo-500/40 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-extrabold text-white flex items-center gap-2">
                  <span>🌍 Entrada Fuera de Colombia ({promoInternationalActive ? '$5.00 USD Promo' : '$10.00 USD'} · Stripe ➔ Telegram)</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-black ${internationalGateEnabled ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'}`}>
                    {internationalGateEnabled ? '🟢 ACTIVO' : '🔴 APAGADO'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Activa o desactiva el cobro de {promoInternationalActive ? '$5 USD (Promo)' : '$10 USD'} para entrar fuera de Colombia (OFF = 50% blur, ON = 10% blur).
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleInternationalGate(true)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer transition-all ${internationalGateEnabled ? 'bg-emerald-600 text-white shadow' : 'bg-slate-900 text-slate-400 border border-slate-700 hover:text-white'}`}
                >
                  🟢 ON
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleInternationalGate(false)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer transition-all ${!internationalGateEnabled ? 'bg-rose-600 text-white shadow' : 'bg-slate-900 text-slate-400 border border-slate-700 hover:text-white'}`}
                >
                  🔴 OFF
                </button>
              </div>
            </div>

            {/* Formulario Generador de Enlaces Únicos (?access=Axwkjl) */}
            <div className="p-4 bg-black/40 border border-purple-500/30 rounded-2xl space-y-3">
              <h4 className="font-bold text-xs text-purple-300 flex items-center gap-1.5">
                <span>🔗 Generador de Enlaces Directos de Acceso para Telegram</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  placeholder="Teléfono / Contacto (Ej: 3132320534)"
                  value={newCustomLinkContact}
                  onChange={(e) => setNewCustomLinkContact(e.target.value)}
                  className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-purple-400"
                />
                <input
                  type="text"
                  placeholder="Código Personalizado (Ej: Axwkjl o dejar en blanco)"
                  value={newCustomLinkCode}
                  onChange={(e) => setNewCustomLinkCode(e.target.value)}
                  className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono outline-none focus:border-purple-400"
                />
                <button
                  onClick={handleGenerateCustomLink}
                  className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs rounded-xl shadow transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> Generar Enlace Único
                </button>
              </div>

              {generatedLinkResult && (
                <div className="p-3 bg-purple-950/60 border border-purple-400/40 rounded-xl flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-xs text-purple-200 font-mono break-all">
                    👉 <strong className="text-amber-300">{generatedLinkResult}</strong>
                  </div>
                  <button
                    onClick={() => handleCopyCustomLink(generatedLinkResult, 'gen_link')}
                    className={`px-3 py-1 text-xs font-bold rounded-lg transition-all flex items-center gap-1 shrink-0 ${copiedLinkId === 'gen_link' ? 'bg-emerald-500 text-white' : 'bg-purple-600 text-white hover:bg-purple-500'}`}
                  >
                    {copiedLinkId === 'gen_link' ? '¡Enlace Copiado!' : 'Copiar Enlace 📋'}
                  </button>
                </div>
              )}
            </div>

            {colombiaRequests.length === 0 ? (
              <div className="text-center py-6 text-slate-400 text-xs bg-black/30 rounded-2xl border border-white/5">
                Aún no hay solicitudes de acceso enviadas desde Colombia.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-black/40 text-purple-300 uppercase font-bold text-[10px]">
                    <tr>
                      <th className="p-2.5 rounded-l-xl">Fecha</th>
                      <th className="p-2.5">Contacto (WhatsApp / Telegram)</th>
                      <th className="p-2.5">Código / Enlace VIP</th>
                      <th className="p-2.5">Método</th>
                      <th className="p-2.5">Estado</th>
                      <th className="p-2.5 rounded-r-xl">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {colombiaRequests.map((req) => {
                      const hostUrl = typeof window !== 'undefined' ? window.location.origin : 'https://geolink-1.onrender.com';
                      const accessCode = req.customCode || req.custom_code;
                      const linkUrl = accessCode
                        ? `${hostUrl}/?access=${accessCode}`
                        : (req.token ? `${hostUrl}/?unlock=${req.token}` : null);
                      const isMp = (req.paymentMethod || '').toUpperCase().includes('MERCADOPAGO');
                      const isNequi = (req.paymentMethod || '').toUpperCase().includes('NEQUI');

                      return (
                        <tr key={req.id}>
                          <td className="p-2.5 text-slate-400">{new Date(req.createdAt).toLocaleDateString()} {new Date(req.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                          <td className="p-2.5 font-bold text-white">
                            <div>{req.contactInfo}</div>
                            {req.ipAddress && (
                              <span className="text-[9px] font-mono text-cyan-300 bg-cyan-950/60 border border-cyan-800/40 px-1 py-0.2 rounded inline-block mt-0.5">
                                🌐 {req.ipAddress}
                              </span>
                            )}
                          </td>
                          <td className="p-2.5">
                            {linkUrl ? (
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono text-amber-300 text-[11px] font-bold bg-amber-950/60 border border-amber-500/30 px-1.5 py-0.5 rounded">
                                  {accessCode || (req.token ? req.token.slice(-6).toUpperCase() : 'VIP')}
                                </span>
                                <button
                                  onClick={() => handleCopyCustomLink(linkUrl, req.id)}
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${copiedLinkId === req.id ? 'bg-emerald-500 text-white' : 'bg-white/10 hover:bg-white/20 text-purple-300'}`}
                                >
                                  {copiedLinkId === req.id ? '¡Copiado!' : 'Copiar Link 📋'}
                                </button>
                              </div>
                            ) : (
                              <span className="text-slate-500 text-[10px]">Sin código</span>
                            )}
                          </td>
                          <td className="p-2.5">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                              isMp
                                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                                : isNequi
                                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                                : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                            }`}>
                              {req.paymentMethod}
                            </span>
                          </td>
                          <td className="p-2.5">
                            <span className={`px-2 py-0.5 rounded font-bold text-[10px] uppercase ${req.status === 'approved' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'}`}>
                              {req.status === 'approved' ? '🟢 APROBADO' : '⏳ PENDIENTE'}
                            </span>
                          </td>
                          <td className="p-2.5">
                            <div className="flex items-center gap-2">
                              {req.status !== 'approved' ? (
                                <button
                                  onClick={() => handleApproveColombiaAccess(req.id)}
                                  className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-extrabold shadow transition-all cursor-pointer flex items-center gap-1 shrink-0"
                                >
                                  <CheckCircle className="w-3.5 h-3.5" /> Aprobar Acceso
                                </button>
                              ) : (
                                <span className="text-emerald-400 font-bold text-xs">Acceso Liberado ✅</span>
                              )}
                              <button
                                onClick={() => handleDeleteColombiaAccess(req.id)}
                                title="Eliminar registro"
                                className="p-1 bg-rose-950/80 hover:bg-rose-800 border border-rose-500/50 text-rose-300 rounded-md transition-all cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          
</div>
      )}

      {/* TAB 7: PROSPECTOS / LEADS CAPTURADOS */}
      {activeTab === 'leads' && (
        <div className="space-y-6">
          {/* Tarjeta de Aprobación de Acceso a la Página Colombia ($30 USD) */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-6">
          
          {/* Bigo Live Transmission Control Card */}
          <div className="bg-slate-800/80 border border-red-500/40 rounded-2xl p-5 space-y-4 shadow-lg">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h4 className="font-extrabold text-sm text-white flex items-center gap-2">
                  <span>🔴 Retransmisión de Bigo Live en Vivo (Reproductor Superior)</span>
                  <span className={`px-2.5 py-0.5 rounded text-[10px] font-black uppercase ${bigoIsLive ? 'bg-red-500/20 text-red-300 border border-red-500/40 animate-pulse' : 'bg-slate-700 text-slate-400 border border-slate-600'}`}>
                    {bigoIsLive ? '🔴 EN VIVO AHORA (ON)' : '⚪ APAGADO (OFF)'}
                  </span>
                </h4>
                <p className="text-xs text-slate-300 mt-1 leading-snug">
                  {bigoIsLive
                    ? 'Transmisión activa: El reproductor de video en vivo aparece automáticamente sobre la foto del avatar en el inicio.'
                    : 'Modo normal: El perfil luce completamente normal sin reproductor de video.'}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleBigoLive(true)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${bigoIsLive ? 'bg-red-600 text-white shadow-lg shadow-red-600/30' : 'bg-slate-900 text-slate-400 border border-slate-700 hover:text-white'}`}
                >
                  🔴 EN VIVO (ON)
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleBigoLive(false)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${!bigoIsLive ? 'bg-slate-700 text-white shadow' : 'bg-slate-900 text-slate-400 border border-slate-700 hover:text-white'}`}
                >
                  ⚪ APAGADO (OFF)
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-2 pt-2 border-t border-slate-700/60">
              <input
                type="text"
                value={bigoStreamUrl}
                onChange={(e) => handleBigoUrlChange(e.target.value)}
                onBlur={() => runAutoSave(() => api.updateBigoLiveSettings({ isLive: bigoIsLive, streamUrl: bigoStreamUrl }))}
                placeholder="URL de Transmisión o Perfil de Bigo Live (se guarda automáticamente)"
                className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-red-500"
              />
              <span className="px-3 py-2 bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 font-bold text-[11px] rounded-xl shrink-0">
                ✅ Auto-guardado
              </span>
            </div>
          </div>
          <div className="bg-slate-800/80 border border-purple-500/40 rounded-2xl p-5 space-y-3 shadow-lg">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h4 className="font-extrabold text-sm text-white flex items-center gap-2">
                  <span>Modo de Captura de Contactos (Modal al Ingresar)</span>
                  <span className={`px-2.5 py-0.5 rounded text-[10px] font-black uppercase ${requireLeadCapture ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'}`}>
                    {requireLeadCapture ? '🟢 ACTIVADO (ON)' : '🔴 DESACTIVADO (OFF)'}
                  </span>
                </h4>
                <p className="text-xs text-slate-300 mt-1 leading-snug">
                  {requireLeadCapture
                    ? 'El visitante debe ingresar su número de WhatsApp o Telegram antes de explorar el perfil.'
                    : 'Los visitantes ingresan directamente sin modal. El sistema guarda silenciosamente su IP y ubicación en Supabase.'}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleLeadCapture(true)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${requireLeadCapture ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30' : 'bg-slate-900 text-slate-400 border border-slate-700 hover:text-white'}`}
                >
                  🟢 ACTIVADO (ON)
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleLeadCapture(false)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${!requireLeadCapture ? 'bg-rose-600 text-white shadow-lg shadow-rose-600/30' : 'bg-slate-900 text-slate-400 border border-slate-700 hover:text-white'}`}
                >
                  🔴 DESACTIVADO (OFF)
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-purple-400" />
                <span>Registro de Visitantes (Leads WhatsApp / Telegram)</span>
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Lista de visitantes ingresados en las <strong className="text-purple-300">últimas 24 horas</strong> (Auto-eliminación de registros antiguos de 1 día activa 🧹).
              </p>
            </div>
            <div className="flex items-center gap-2">
              {onTestLeadModal && (
                <button
                  onClick={onTestLeadModal}
                  className="px-3 py-1.5 rounded-xl bg-purple-600/30 hover:bg-purple-600/50 border border-purple-500/40 text-xs font-bold text-purple-300 flex items-center gap-1.5 transition-all"
                >
                  <Sparkles className="w-3.5 h-3.5 text-purple-400" /> Probar Modal de Captura en Vivo 🚀
                </button>
              )}
              <button
                onClick={async () => {
  setIsRefreshing(true);
  await Promise.all([
    loadPurchases(),
    loadVisitorLeads(),
    loadColombiaRequests()
  ]);
  setTimeout(() => setIsRefreshing(false), 800);
}}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-indigo-400' : ''}`} />
                <span>{isRefreshing ? 'Recargando...' : 'Recargar'}</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-800/80 text-slate-400 uppercase text-[10px] tracking-wider font-bold">
                <tr>
                  <th className="p-3 rounded-l-xl">Fecha / Hora</th>
                  <th className="p-3">Contacto (WhatsApp / Telegram)</th>
                  <th className="p-3">País por Indicativo (+57)</th>
                  <th className="p-3">País por IP Origen</th>
                  <th className="p-3">Estado VPN</th>
                  <th className="p-3 rounded-r-xl">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {(visitorLeads || []).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-500">
                      No hay registros de visitantes aún.
                    </td>
                  </tr>
                ) : (
                  visitorLeads.map((lead) => {
                    const contactStr = (lead.contactInfo || (lead as any).contact_info || '').trim();
                    
                    // Helper phone country prefix mapping
                    const cleanPhone = contactStr.replace(/[^0-9+]/g, '');
                    let phoneCountry = { code: 'GLOBAL', name: 'Internacional', flag: '🌐' };
                    if (cleanPhone.startsWith('+57') || cleanPhone.startsWith('57') || (cleanPhone.length >= 10 && cleanPhone.startsWith('3'))) {
                      phoneCountry = { code: 'CO', name: 'Colombia (+57)', flag: '🇨🇴' };
                    } else if (cleanPhone.startsWith('+1') || cleanPhone.startsWith('1')) {
                      phoneCountry = { code: 'US', name: 'EE.UU. / Canadá (+1)', flag: '🇺🇸' };
                    } else if (cleanPhone.startsWith('+34') || cleanPhone.startsWith('34')) {
                      phoneCountry = { code: 'ES', name: 'España (+34)', flag: '🇪🇸' };
                    } else if (cleanPhone.startsWith('+52') || cleanPhone.startsWith('52')) {
                      phoneCountry = { code: 'MX', name: 'México (+52)', flag: '🇲🇽' };
                    } else if (cleanPhone.startsWith('+507') || cleanPhone.startsWith('507')) {
                      phoneCountry = { code: 'PA', name: 'Panamá (+507)', flag: '🇵🇦' };
                    } else if (cleanPhone.startsWith('+54') || cleanPhone.startsWith('54')) {
                      phoneCountry = { code: 'AR', name: 'Argentina (+54)', flag: '🇦🇷' };
                    } else if (cleanPhone.startsWith('+56') || cleanPhone.startsWith('56')) {
                      phoneCountry = { code: 'CL', name: 'Chile (+56)', flag: '🇨🇱' };
                    } else if (cleanPhone.startsWith('+51') || cleanPhone.startsWith('51')) {
                      phoneCountry = { code: 'PE', name: 'Perú (+51)', flag: '🇵🇪' };
                    } else if (cleanPhone.startsWith('+593') || cleanPhone.startsWith('593')) {
                      phoneCountry = { code: 'EC', name: 'Ecuador (+593)', flag: '🇪🇨' };
                    } else if (cleanPhone.startsWith('+58') || cleanPhone.startsWith('58')) {
                      phoneCountry = { code: 'VE', name: 'Venezuela (+58)', flag: '🇻🇪' };
                    }

                    const ipCountry = lead.countryCode || 'DESCONOCIDO';
                    const isMismatchedVpn = phoneCountry.code === 'CO' && ipCountry !== 'CO' && ipCountry !== 'DESCONOCIDO';

                    return (
                      <tr key={lead.id} className="hover:bg-slate-800/40">
                        <td className="p-3 font-medium text-slate-300">
                          {lead.createdAt ? new Date(lead.createdAt).toLocaleString() : 'Reciente'}
                        </td>
                        <td className="p-3 font-bold text-amber-300 text-sm">
                          {contactStr || 'No especificado'}
                        </td>
                        <td className="p-3 text-slate-300 font-semibold">
                          {phoneCountry.flag} {phoneCountry.name}
                        </td>
                        <td className="p-3 text-slate-400 font-mono">
                          {lead.countryCode ? `🌐 ${lead.countryCode}` : '🌐 Global'} ({lead.ipAddress || 'Protegida'})
                        </td>
                        <td className="p-3">
                          {isMismatchedVpn ? (
                            <span className="px-2 py-0.5 rounded font-bold text-[10px] bg-red-500/20 text-red-400 border border-red-500/40">
                              ⚠️ POSIBLE VPN (Tel +57 vs IP {ipCountry})
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded font-semibold text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                              🟢 Normal
                            </span>
                          )}
                        </td>
                        <td className="p-3">
                          {(() => {
                            const cleanContact = (contactStr || '').trim();
                            let telegramUrl = 'https://t.me/Angieguz69';
                            if (cleanContact.startsWith('@')) {
                              telegramUrl = `https://t.me/${cleanContact.replace('@', '')}`;
                            } else if (cleanContact) {
                              const cleanDigits = cleanContact.replace(/[^0-9]/g, '');
                              telegramUrl = cleanDigits ? `https://t.me/+${cleanDigits}` : `https://t.me/${cleanContact}`;
                            }
                            return (
                              <a
                                href={telegramUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="px-2.5 py-1 rounded-lg bg-sky-950/80 hover:bg-sky-900/80 text-sky-300 font-bold border border-sky-500/40 inline-flex items-center gap-1 cursor-pointer transition-all shadow shadow-sky-500/20"
                              >
                                <Send className="w-3 h-3 text-sky-400" /> Contactar
                              </a>
                            );
                          })()}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      )}

    </div>
  );
};
