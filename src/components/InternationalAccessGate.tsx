import React, { useState, useEffect } from 'react';
import { CreatorProfile } from '../types';
import { api } from '../services/api';
import { getStripePaymentUrl } from '../utils/stripeLinks';
import { detectLanguage, SupportedLanguage } from '../data/translations';
import { Lock, Sparkles, CreditCard, Send, CheckCircle, ExternalLink, ShieldCheck, Flame, Gift } from 'lucide-react';

interface InternationalAccessGateProps {
  creator: CreatorProfile;
  visitorCountryCode?: string;
  onUnlocked: () => void;
  onOpenAdminLogin?: () => void;
}

const TELEGRAM_USER = 'Angieguz69';

const GATE_TEXTS: Record<SupportedLanguage, {
  badge: string;
  subtitle: string;
  includedHeader: string;
  benefit1: string;
  benefit2: string;
  contactPlaceholder: string;
  payBtn: string;
  instantNote: string;
  sendReceiptBtn: string;
  sentNotice: string;
  footerChat: string;
}> = {
  es: {
    badge: 'Pase Tienda Web · Incluye 2 Videos',
    subtitle: 'Entrada para explorar el perfil exclusivo y catálogo de',
    includedHeader: 'Tu entrada incluye 2 VIDEOS en total:',
    benefit1: '1. Video explícito de bienvenida exclusivo 💋',
    benefit2: '2. Video a tu elección: Elige 1 video del catálogo de $5.00 USD o menos incluido gratis 🎁',
    contactPlaceholder: 'Tu WhatsApp o @Telegram (opcional)',
    payBtn: 'Pagar $5.00 USD para Ingresar (2 Videos)',
    instantNote: '🔒 Pago seguro con Stripe · Al volver se abrirá Telegram para entregarte tus 2 videos',
    sendReceiptBtn: 'Ya pagué — Enviar Comprobante a Telegram',
    sentNotice: 'Redirigiendo a Telegram al volver del pago para entregarte tus 2 videos.',
    footerChat: 'Soporte directo en Telegram',
  },
  en: {
    badge: 'Store Entry Pass · Includes 2 Videos',
    subtitle: 'Entry pass to explore the exclusive profile & store of',
    includedHeader: 'Your pass includes 2 VIDEOS in total:',
    benefit1: '1. Exclusive hot welcome video to greet you 💋',
    benefit2: '2. Video of your choice: Pick 1 video from the store of $5.00 USD or less included for free 🎁',
    contactPlaceholder: 'Your WhatsApp or @Telegram (optional)',
    payBtn: 'Pay $5.00 USD to Enter (2 Videos)',
    instantNote: '🔒 Secure payment via Stripe · Returning here redirects you to Telegram for your 2 videos',
    sendReceiptBtn: 'I already paid — Send Receipt on Telegram',
    sentNotice: 'Return here after paying to open Telegram and receive your 2 videos.',
    footerChat: 'Direct support on Telegram',
  },
  pt: {
    badge: 'Acesso à Loja · Inclui 2 Vídeos',
    subtitle: 'Entrada para explorar o perfil exclusivo e catálogo de',
    includedHeader: 'Sua entrada inclui 2 VÍDEOS no total:',
    benefit1: '1. Vídeo explícito de boas-vindas exclusivo 💋',
    benefit2: '2. Vídeo à sua escolha: Escolha 1 vídeo do catálogo de $5.00 USD ou menos incluído grátis 🎁',
    contactPlaceholder: 'Seu WhatsApp ou @Telegram (opcional)',
    payBtn: 'Pagar $5.00 USD para Entrar (2 Vídeos)',
    instantNote: '🔒 Pagamento seguro via Stripe · Ao voltar você será levado ao Telegram para receber seus 2 vídeos',
    sendReceiptBtn: 'Já paguei — Enviar Comprobante no Telegram',
    sentNotice: 'Ao concluir o pagamento e voltar, você receberá seus 2 vídeos no Telegram.',
    footerChat: 'Suporte direto no Telegram',
  },
  fr: {
    badge: 'Accès Boutique · Inclut 2 Vidéos',
    subtitle: 'Accès pour explorer le profil exclusif et la boutique de',
    includedHeader: 'Votre entrée inclut 2 VIDÉOS au total :',
    benefit1: '1. Vidéo explicite de bienvenue exclusive 💋',
    benefit2: '2. Vidéo de votre choix : Choisissez 1 vidéo du catalogue de 5,00 $ USD ou moins incluse gratuitement 🎁',
    contactPlaceholder: 'Votre WhatsApp ou @Telegram (optionnel)',
    payBtn: 'Payer 5,00 $ USD pour Entrer (2 Vidéos)',
    instantNote: '🔒 Paiement sécurisé Stripe · Au retour, redirection vers Telegram pour recevoir vos 2 vidéos',
    sendReceiptBtn: "J'ai payé — Envoyer le reçu sur Telegram",
    sentNotice: 'Revenez ici après le paiement pour recevoir vos 2 vidéos sur Telegram.',
    footerChat: 'Support direct sur Telegram',
  },
  de: {
    badge: 'Shop-Eintritt · Beinhaltet 2 Videos',
    subtitle: 'Zugangspass zum exklusiven Profil und Shop von',
    includedHeader: 'Dein Eintritt beinhaltet 2 VIDEOS insgesamt:',
    benefit1: '1. Exklusives explizites Willkommensvideo 💋',
    benefit2: '2. Video deiner Wahl: Wähle 1 Video aus dem Shop für 5,00 $ USD oder weniger gratis inklusive 🎁',
    contactPlaceholder: 'Dein WhatsApp oder @Telegram (optional)',
    payBtn: '5,00 $ USD zahlen & Eintreten (2 Videos)',
    instantNote: '🔒 Sichere Zahlung über Stripe · Nach Rückkehr Weiterleitung zu Telegram für deine 2 Videos',
    sendReceiptBtn: 'Bereits bezahlt — Beleg auf Telegram senden',
    sentNotice: 'Kehre nach der Zahlung hierher zurück, um deine 2 Videos auf Telegram zu erhalten.',
    footerChat: 'Direkter Support auf Telegram',
  },
  it: {
    badge: 'Accesso Negozio · Include 2 Video',
    subtitle: 'Ingresso per esplorare il profilo esclusivo e il catalogo di',
    includedHeader: 'Il tuo ingresso include 2 VIDEO in totale:',
    benefit1: '1. Video esplicito di benvenuto esclusivo 💋',
    benefit2: '2. Video a tua scelta: Scegli 1 video dal catalogo di $5.00 USD o meno incluso gratis 🎁',
    contactPlaceholder: 'Il tuo WhatsApp o @Telegram (opzionale)',
    payBtn: 'Paga $5.00 USD per Entrare (2 Video)',
    instantNote: '🔒 Pagamento sicuro con Stripe · Al ritorno verrai reindirizzato su Telegram per i tuoi 2 video',
    sendReceiptBtn: 'Ho già pagato — Invia ricevuta su Telegram',
    sentNotice: 'Torna qui dopo il pagamento per ricevere i tuoi 2 video su Telegram.',
    footerChat: 'Supporto directo su Telegram',
  },
};

export const InternationalAccessGate: React.FC<InternationalAccessGateProps> = ({
  creator,
  visitorCountryCode,
  onUnlocked,
  onOpenAdminLogin,
}) => {
  const [lang, setLang] = useState<SupportedLanguage>('es');
  const [contactInfo, setContactInfo] = useState(() => {
    try {
      return localStorage.getItem('geolink_visitor_contact') || '';
    } catch {
      return '';
    }
  });
  const [hasClickedPay, setHasClickedPay] = useState(false);

  useEffect(() => {
    try {
      const detected = detectLanguage(visitorCountryCode);
      setLang(detected);
    } catch {
      setLang('es');
    }
  }, [visitorCountryCode]);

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

  const tx = GATE_TEXTS[lang] || GATE_TEXTS.es;
  const stripe5Url = getStripePaymentUrl(5);

  const getEffectiveContact = () => {
    const direct = contactInfo.trim();
    if (direct) {
      try {
        localStorage.setItem('geolink_visitor_contact', direct);
      } catch {}
      return direct;
    }
    try {
      return (localStorage.getItem('geolink_visitor_contact') || '').trim();
    } catch {
      return '';
    }
  };

  const handlePay5UsdClick = () => {
    getEffectiveContact();
    try {
      localStorage.setItem('geolink_pending_telegram_payment', JSON.stringify({
        mediaId: 'acceso_pagina_internacional_5usd',
        mediaTitle: '🌍 Entrada Web Internacional ($5.00 USD · Incluye 2 Videos: Bienvenida + 1 a Elección)',
        amount: 5,
        currency: 'USD',
        stripeUrl: stripe5Url,
        isInternationalPageGate: true,
        timestamp: Date.now(),
      }));
    } catch {}

    setHasClickedPay(true);
  };

  const handleManualTelegramRedirect = () => {
    const cleanContact = getEffectiveContact();
    const contactLine = cleanContact ? `\n👤 Mi contacto: ${cleanContact}` : '';
    try {
      localStorage.removeItem('geolink_pending_telegram_payment');
    } catch {}
    const msg = encodeURIComponent(
      `¡Hola Angelina! 💋 Acabo de realizar el pago por Stripe para ingresar a tu Tienda Web.${contactLine}\n\nAquí te adjunto mi comprobante para que por favor me des el link de acceso 📎`
    );
    window.location.href = `https://t.me/${TELEGRAM_USER}?text=${msg}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-md overflow-y-auto">
      <div className="w-full max-w-md bg-white border border-zinc-200 rounded-3xl shadow-2xl overflow-hidden my-auto text-center text-zinc-900">

        {/* Encabezado Compacto */}
        <div className="p-5 sm:p-6 bg-gradient-to-b from-rose-50/60 to-white border-b border-zinc-100 text-center space-y-2 relative text-zinc-900">
          <div className="flex items-center justify-between mb-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-[10px] font-black uppercase">
              <span>🌍</span> {tx.badge}
            </div>
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value as SupportedLanguage)}
              className="bg-white text-[10px] font-bold text-zinc-700 border border-zinc-200 rounded-lg px-2 py-0.5 outline-none cursor-pointer shadow-sm"
            >
              <option value="es">🇪🇸 ES</option>
              <option value="en">🇺🇸 EN</option>
              <option value="pt">🇧🇷 PT</option>
              <option value="fr">🇫🇷 FR</option>
              <option value="de">🇩🇪 DE</option>
              <option value="it">🇮🇹 IT</option>
            </select>
          </div>

          <div className="mx-auto w-11 h-11 rounded-2xl bg-gradient-to-tr from-indigo-600 via-purple-600 to-amber-500 flex items-center justify-center shadow-lg shadow-indigo-500/30 border border-white/15">
            <Lock className="w-5 h-5 text-white" />
          </div>

          <div className="text-3xl font-black text-zinc-900 pt-0.5">
            $5.00 USD
          </div>

          {/* Beneficios claros explicados - 2 VIDEOS */}
          <div className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200 text-left space-y-2 my-1 text-xs">
            <div className="text-[11px] font-black uppercase tracking-wide text-zinc-500">
              {tx.includedHeader}
            </div>
            <div className="flex items-start gap-1.5 text-xs text-zinc-800 leading-snug font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
              <span>{tx.benefit1}</span>
            </div>
            <div className="flex items-start gap-1.5 text-xs text-rose-600 leading-snug font-bold">
              <Gift className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
              <span>{tx.benefit2}</span>
            </div>
          </div>

          <p className="text-[10px] text-zinc-400 leading-tight">
            {tx.subtitle} <strong className="text-white">@{creator.handle}</strong>.
          </p>
        </div>

        {/* Cuerpo de Pago Directo $10 USD */}
        <div className="p-4 space-y-3 text-left">
          <div>
            <input
              type="text"
              value={contactInfo}
              onChange={(e) => setContactInfo(e.target.value)}
              placeholder={tx.contactPlaceholder}
              className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-xs text-zinc-900 placeholder-zinc-400 outline-none focus:border-rose-400"
            />
          </div>

          <a
            id="pay-5usd-entry-button"
            href={stripe5Url}
            target="_blank"
            rel="noreferrer"
            onClick={handlePay10UsdClick}
            className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white font-extrabold text-xs uppercase tracking-wider shadow-xl shadow-indigo-600/30 flex items-center justify-center gap-2 transition-all cursor-pointer border border-indigo-400/40 hover:scale-[1.01]"
          >
            <CreditCard className="w-4 h-4 text-white shrink-0" />
            <span>{tx.payBtn}</span>
            <ExternalLink className="w-3.5 h-3.5 text-white/90 shrink-0" />
          </a>

          <p className="text-[10px] text-center text-indigo-200/80 font-medium leading-snug flex items-center justify-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>{tx.instantNote}</span>
          </p>

          {hasClickedPay && (
            <div className="space-y-2 pt-1 border-t border-white/10">
              <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-semibold text-center flex items-center justify-center gap-1.5">
                <CheckCircle className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                <span>{tx.sentNotice}</span>
              </div>

              <button
                type="button"
                onClick={handleManualTelegramRedirect}
                className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-extrabold text-[11px] uppercase tracking-wide shadow-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <Send className="w-3.5 h-3.5 text-white" />
                <span>{tx.sendReceiptBtn}</span>
              </button>
            </div>
          )}
        </div>

        {/* Footer Discreto */}
        <div className="py-2 px-4 bg-black/60 border-t border-white/5 text-[9px] text-zinc-500 flex items-center justify-between">
          <span>{tx.footerChat}: @{TELEGRAM_USER}</span>
          {onOpenAdminLogin && (
            <button
              type="button"
              onClick={onOpenAdminLogin}
              className="text-zinc-600 hover:text-zinc-400 transition-colors cursor-pointer px-1 select-none"
            >
              Derechos reservados
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
