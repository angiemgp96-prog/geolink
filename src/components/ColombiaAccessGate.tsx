import React, { useState, useEffect } from 'react';
import { CreatorProfile } from '../types';
import { api } from '../services/api';
import { CountryFlag } from './CountryFlag';
import { ShieldCheck, CheckCircle, Send, Loader2, AlertCircle, CreditCard, Smartphone, Sparkles, MessageCircle, Gift } from 'lucide-react';

interface ColombiaAccessGateProps {
  creator: CreatorProfile;
  onUnlocked: () => void;
  onOpenAdminLogin?: () => void;
}

const TELEGRAM_USER = 'Angieguz69';

export const ColombiaAccessGate: React.FC<ColombiaAccessGateProps> = ({ creator, onUnlocked, onOpenAdminLogin }) => {
  const [activePaymentTab, setActivePaymentTab] = useState<'mercadopago' | 'nequi'>('mercadopago');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [contactInfo, setContactInfo] = useState(() => {
    try {
      return localStorage.getItem('geolink_visitor_contact') || '';
    } catch {
      return '';
    }
  });
  const [contactError, setContactError] = useState('');
  const [isLoadingMp, setIsLoadingMp] = useState(false);
  const [submittedNequi, setSubmittedNequi] = useState(false);

  // Poll in real-time for manual Nequi or MercadoPago approval so screen unlocks automatically
  useEffect(() => {
    let isMounted = true;
    const pollCheck = async () => {
      try {
        const approved = await api.checkColombiaAccessApproved();
        if (approved && isMounted) {
          onUnlocked();
        }
      } catch {}
    };

    pollCheck();
    const interval = setInterval(pollCheck, 3500);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [onUnlocked]);

  const handleCopy = (text: string, fieldId: string) => {
    try {
      navigator.clipboard.writeText(text);
    } catch {}
    setCopiedField(fieldId);
    setTimeout(() => setCopiedField(null), 1800);
  };

  const handleMercadoPagoPay = async () => {
    setIsLoadingMp(true);
    try {
      const data = await api.createMercadoPagoPreference('acceso_pagina_colombia', '', contactInfo || 'Pagina Colombia', 35000);
      if (data.init_point) {
        window.location.href = data.init_point;
      } else {
        alert('No se pudo abrir Mercado Pago. Intenta nuevamente.');
      }
    } catch {
      alert('Error de conexión con Mercado Pago.');
    } finally {
      setIsLoadingMp(false);
    }
  };

  const handleNequiTelegramSubmit = async () => {
    setContactError('');

    const cleanContact = contactInfo.trim();
    if (cleanContact) {
      try {
        localStorage.setItem('geolink_visitor_contact', cleanContact);
      } catch {}
    }

    const contactStr = cleanContact || 'Visitante';
    await api.saveColombiaAccessRequest(contactStr, 'nequi');
    setSubmittedNequi(true);

    const contactText = cleanContact ? `\n\nMi contacto: ${cleanContact}` : '';
    const msg = encodeURIComponent(
      `¡Hola Angelina! ✨ Ya realicé el pago de $35.000 COP por Nequi (@NEQUIANG05606) para mi Acceso Web. Incluye mi Video de Bienvenida y 1 contenido exclusivo gratis de $35.000 COP a mi elección.${contactText}\n\nAquí te adjunto mi comprobante de pago 📎`
    );

    window.open(`https://t.me/${TELEGRAM_USER}?text=${msg}`, '_blank');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-md overflow-y-auto">
      <div className="w-full max-w-md bg-white border border-zinc-200 rounded-3xl shadow-2xl overflow-hidden my-auto text-center text-zinc-900">
        
        {/* Encabezado Limpio con Avatar */}
        <div className="p-5 sm:p-6 bg-gradient-to-b from-rose-50/60 to-white border-b border-zinc-100 text-center space-y-3">
          {onOpenAdminLogin && (
            <div className="flex justify-end -mt-2 -mr-2">
              <button
                type="button"
                onClick={onOpenAdminLogin}
                className="text-[9px] text-zinc-400 hover:text-zinc-600 bg-transparent border-0 p-1 select-none"
              >
                © Privado
              </button>
            </div>
          )}

          <div className="mx-auto w-16 h-16 rounded-full p-0.5 bg-gradient-to-tr from-rose-500 to-pink-500 shadow-md">
            <img
              src={creator.avatar || 'https://i.ibb.co/KS16WTg/live3d-73fe0d151f1a2cdd658d4e9e2245f583-1.jpg'}
              alt={creator.name}
              className="w-full h-full object-cover rounded-full"
            />
          </div>

          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-black uppercase tracking-wider">
              <CountryFlag countryCode="CO" fallbackEmoji="🇨🇴" size="xs" />
              <span>Acceso Exclusivo Colombia</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-zinc-900 mt-2 flex items-center justify-center gap-2">
              <CountryFlag countryCode="CO" fallbackEmoji="🇨🇴" size="md" />
              <span>$35.000 COP</span>
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">@{creator.handle}</p>
          </div>

          {/* Beneficios incluidos limpios */}
          <div className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200/80 text-left space-y-2 text-xs">
            <div className="flex items-center gap-2 text-zinc-800 font-semibold">
              <Sparkles className="w-4 h-4 text-rose-500 shrink-0" />
              <span>Video exclusivo de bienvenida ✨</span>
            </div>
            <div className="flex items-center gap-2 text-rose-600 font-bold">
              <Gift className="w-4 h-4 text-rose-500 shrink-0" />
              <span>1 contenido exclusivo gratis a tu elección ($35.000 COP) 🎁</span>
            </div>
            <div className="flex items-center gap-2 text-indigo-600 font-semibold">
              <MessageCircle className="w-4 h-4 text-indigo-500 shrink-0" />
              <span>Mi contacto de chat privado 💬</span>
            </div>
          </div>
        </div>

        {/* Pestañas de Pago Limpias */}
        <div className="p-5 sm:p-6 space-y-4 text-left">
          <div className="grid grid-cols-2 gap-2 p-1 bg-zinc-100 rounded-2xl">
            <button
              type="button"
              onClick={() => setActivePaymentTab('mercadopago')}
              className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                activePaymentTab === 'mercadopago'
                  ? 'bg-white text-sky-600 shadow-sm border border-zinc-200/60'
                  : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" /> Mercado Pago
            </button>
            <button
              type="button"
              onClick={() => setActivePaymentTab('nequi')}
              className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                activePaymentTab === 'nequi'
                  ? 'bg-white text-purple-600 shadow-sm border border-zinc-200/60'
                  : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" /> Nequi Bre-B
            </button>
          </div>

          {activePaymentTab === 'mercadopago' && (
            <div className="space-y-3">
              <button
                id="pay-colombia-mp-button"
                type="button"
                disabled={isLoadingMp}
                onClick={handleMercadoPagoPay}
                className="w-full py-4 px-5 rounded-2xl bg-sky-500 hover:bg-sky-600 active:bg-sky-700 text-white font-extrabold text-sm shadow-md shadow-sky-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
              >
                {isLoadingMp ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>Conectando con Mercado Pago...</span>
                  </>
                ) : (
                  <>
                    <CreditCard className="w-4 h-4" />
                    <span>PAGAR $35.000 COP CON MERCADO PAGO</span>
                  </>
                )}
              </button>
              <div className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-500 text-center font-medium">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Desbloqueo automático inmediato al pagar · PSE, Nequi y Tarjetas</span>
              </div>
            </div>
          )}

          {activePaymentTab === 'nequi' && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-2xl bg-purple-50 border border-purple-200 space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-zinc-600 font-medium">Llave Bre-B Nequi:</span>
                  <button
                    type="button"
                    onClick={() => handleCopy('@NEQUIANG05606', 'nequi_key')}
                    className="font-mono font-bold text-purple-700 bg-white px-2 py-0.5 rounded border border-purple-200 flex items-center gap-1 text-[11px] cursor-pointer"
                  >
                    @NEQUIANG05606
                    <span>{copiedField === 'nequi_key' ? '✓' : '📋'}</span>
                  </button>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-zinc-600 font-medium">Monto exacto:</span>
                  <span className="font-bold text-zinc-900">$35.000 COP</span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                  Tu usuario de Telegram o WhatsApp (para enviarte el acceso):
                </label>
                <input
                  type="text"
                  value={contactInfo}
                  onChange={(e) => setContactInfo(e.target.value)}
                  placeholder="@tu_usuario o +57300..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-purple-500"
                />
              </div>

              <button
                id="submit-nequi-telegram-button"
                type="button"
                onClick={handleNequiTelegramSubmit}
                className="w-full py-3.5 px-4 rounded-2xl bg-purple-600 hover:bg-purple-700 active:bg-purple-800 text-white font-extrabold text-xs sm:text-sm shadow-md shadow-purple-600/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>ENVIAR COMPROBANTE POR TELEGRAM</span>
              </button>
              {submittedNequi && (
                <p className="text-center text-xs text-emerald-600 font-semibold">
                  ✓ Comprobante enviado. Al verificar se desbloqueará tu tienda automáticamente.
                </p>
              )}
            </div>
          )}

          <div className="pt-2 border-t border-zinc-100 flex items-center justify-center gap-1.5 text-[11px] text-zinc-400">
            <ShieldCheck className="w-3.5 h-3.5 text-zinc-400" />
            <span>Pago seguro y confidencial</span>
          </div>
        </div>
      </div>
    </div>
  );
};
