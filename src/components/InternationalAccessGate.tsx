import React, { useState, useEffect } from 'react';
import { CreatorProfile } from '../types';
import { api } from '../services/api';
import { getStripePaymentUrl } from '../utils/stripeLinks';
import { detectLanguage, SupportedLanguage } from '../data/translations';
import { CurrencyDualDisplay } from './CurrencyDualDisplay';
import { CountryFlag } from './CountryFlag';
import { formatDualPrice } from '../utils/currencyConverter';
import { Lock, Sparkles, MessageCircle, CreditCard, Send, CheckCircle, ExternalLink, ShieldCheck, Flame, Gift } from 'lucide-react';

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
  benefit1: string;
  benefit2: string;
  benefit3: string;
  contactPlaceholder: string;
  payBtn: string;
  instantNote: string;
  sendReceiptBtn: string;
  sentNotice: string;
  footerChat: string;
}> = {
  es: {
    badge: 'Acceso a la Tienda Web',
    subtitle: 'Entrada para explorar el perfil exclusivo y catálogo de',
    benefit1: 'Video explícito de bienvenida 💋',
    benefit2: 'Contenido explícito gratis a tu elección ($5 USD) 🎁',
    benefit3: 'Mi contacto de chat privado 💬',
    contactPlaceholder: 'Tu WhatsApp o @Telegram (opcional)',
    payBtn: 'Pagar $5.00 USD para Ingresar',
    instantNote: '🔒 Pago seguro con Stripe · Al volver se abrirá Telegram para entregarte tu contenido',
    sendReceiptBtn: 'Ya pagué — Enviar Comprobante a Telegram',
    sentNotice: 'Redirigiendo a Telegram al volver del pago para entregarte tu contenido.',
    footerChat: 'Soporte directo en Telegram',
  },
  en: {
    badge: 'Website Store Entry Pass',
    subtitle: 'Entry pass to explore the exclusive profile & store of',
    benefit1: 'Exclusive explicit welcome video 💋',
    benefit2: 'Free explicit content of your choice ($5 USD) 🎁',
    benefit3: 'My private chat contact 💬',
    contactPlaceholder: 'Your WhatsApp or @Telegram (optional)',
    payBtn: 'Pay $5.00 USD to Enter',
    instantNote: '🔒 Secure payment via Stripe · Returning here redirects you to Telegram for your content',
    sendReceiptBtn: 'I already paid — Send Receipt on Telegram',
    sentNotice: 'Return here after paying to open Telegram and receive your content.',
    footerChat: 'Direct support on Telegram',
  },
  pt: {
    badge: 'Acesso à Loja do Site',
    subtitle: 'Entrada para explorar o perfil exclusivo e catálogo de',
    benefit1: 'Vídeo explícito de boas-vindas 💋',
    benefit2: 'Conteúdo explícito grátis à sua escolha ($5 USD) 🎁',
    benefit3: 'Meu contato de chat privado 💬',
    contactPlaceholder: 'Seu WhatsApp ou @Telegram (opcional)',
    payBtn: 'Pagar $5.00 USD para Entrar',
    instantNote: '🔒 Pagamento seguro via Stripe · Ao voltar você será levado ao Telegram para receber seu conteúdo',
    sendReceiptBtn: 'Já paguei — Enviar Comprobante no Telegram',
    sentNotice: 'Ao concluir o pagamento e voltar, você receberá seu conteúdo no Telegram.',
    footerChat: 'Suporte direto no Telegram',
  },
  fr: {
    badge: 'Accès à la Boutique du Site',
    subtitle: 'Accès pour explorer le profil exclusif et la boutique de',
    benefit1: 'Vidéo explicite de bienvenue 💋',
    benefit2: 'Contenu explicite gratuit de votre choix (5 $ USD) 🎁',
    benefit3: 'Mon contact de chat privé 💬',
    contactPlaceholder: 'Votre WhatsApp ou @Telegram (optionnel)',
    payBtn: 'Payer 5,00 $ USD pour Entrer',
    instantNote: '🔒 Paiement sécurisé Stripe · Au retour, redirection vers Telegram pour recevoir votre contenu',
    sendReceiptBtn: "J'ai payé — Envoyer le reçu sur Telegram",
    sentNotice: 'Revenez ici après le paiement pour recevoir votre contenu sur Telegram.',
    footerChat: 'Support direct sur Telegram',
  },
  de: {
    badge: 'Zugang zum Webseiten-Shop',
    subtitle: 'Zugangspass zum exklusiven Profil und Shop von',
    benefit1: 'Explizites Willkommensvideo 💋',
    benefit2: 'Gratis expliziter Inhalt deiner Wahl (5 $ USD) 🎁',
    benefit3: 'Mein privater Chat-Kontakt 💬',
    contactPlaceholder: 'Dein WhatsApp oder @Telegram (optional)',
    payBtn: '5,00 $ USD zahlen & Eintreten',
    instantNote: '🔒 Sichere Zahlung über Stripe · Nach Rückkehr Weiterleitung zu Telegram für deinen Inhalt',
    sendReceiptBtn: 'Bereits bezahlt — Beleg auf Telegram senden',
    sentNotice: 'Kehre nach der Zahlung hierher zurück, um deinen Inhalt auf Telegram zu erhalten.',
    footerChat: 'Direkter Support auf Telegram',
  },
  it: {
    badge: 'Accesso al Negozio del Sito',
    subtitle: 'Ingresso per esplorare il profilo esclusivo e il catalogo di',
    benefit1: 'Video esplicito di benvenuto 💋',
    benefit2: 'Contenuto esplicito gratis a tua scelta ($5 USD) 🎁',
    benefit3: 'Il mio contatto di chat privata 💬',
    contactPlaceholder: 'Il tuo WhatsApp o @Telegram (opzionale)',
    payBtn: 'Paga $5.00 USD per Entrare',
    instantNote: '🔒 Pagamento sicuro con Stripe · Al ritorno verrai reindirizzato su Telegram per il tuo contenuto',
    sendReceiptBtn: 'Ho già pagato — Invia ricevuta su Telegram',
    sentNotice: 'Torna qui dopo il pagamento per ricevere il tuo contenido su Telegram.',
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
  const dual = formatDualPrice(5, visitorCountryCode);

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
        mediaTitle: '🌍 Entrada Web Internacional ($5.00 USD · Video Bienvenida + Contenido a Elección)',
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

          {/* Resaltar valor local primero con bandera y abajo dólares con bandera USA */}
          {!dual.isUsdNative ? (
            <div className="pt-0.5 space-y-0.5">
              <div className="text-3xl font-black text-zinc-900 flex items-center justify-center gap-2">
                <CountryFlag countryCode={dual.countryCode} fallbackEmoji={dual.flag} size="lg" />
                <span>{dual.localFormatted}</span>
              </div>
              <div className="text-xs font-bold text-zinc-500 flex items-center justify-center gap-1.5" title={dual.rateNotice}>
                <CountryFlag countryCode="US" fallbackEmoji="🇺🇸" size="xs" />
                <span>$5.00 USD</span>
                <span className="text-[10px] text-zinc-400 font-normal">({dual.rateNotice})</span>
              </div>
            </div>
          ) : (
            <div className="text-3xl font-black text-zinc-900 pt-0.5 flex items-center justify-center gap-2">
              <CountryFlag countryCode="US" fallbackEmoji="🇺🇸" size="lg" />
              <span>$5.00 USD</span>
            </div>
          )}

          {/* Conversor Multimoneda interactivo estilo Stripe */}
          <CurrencyDualDisplay
            usdAmount={5}
            countryCode={visitorCountryCode}
          />

          {/* Beneficios incluidos limpios y directos */}
          <div className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200 text-left space-y-2 my-1 text-xs">
            <div className="flex items-center gap-2 text-zinc-800 font-semibold">
              <Sparkles className="w-4 h-4 text-rose-500 shrink-0" />
              <span>{tx.benefit1}</span>
            </div>
            <div className="flex items-center gap-2 text-rose-600 font-bold">
              <Gift className="w-4 h-4 text-rose-500 shrink-0" />
              <span className="flex items-center gap-1 flex-wrap">
                <span>
                  {lang === 'en' ? 'Free explicit content of your choice' :
                   lang === 'pt' ? 'Conteúdo explícito grátis à sua escolha' :
                   lang === 'fr' ? 'Contenu explicite gratuit de votre choix' :
                   lang === 'de' ? 'Gratis expliziter Inhalt deiner Wahl' :
                   lang === 'it' ? 'Contenuto esplicito gratis a tua scelta' :
                   'Contenido explícito gratis a tu elección'}
                </span>
                {!dual.isUsdNative ? (
                  <span className="inline-flex items-center gap-1 font-bold">
                    (<CountryFlag countryCode={dual.countryCode} fallbackEmoji={dual.flag} size="xs" />
                    <span>{dual.localFormatted}</span>
                    <span>·</span>
                    <CountryFlag countryCode="US" fallbackEmoji="🇺🇸" size="xs" />
                    <span>$5 USD</span>)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-bold">
                    (<CountryFlag countryCode="US" fallbackEmoji="🇺🇸" size="xs" />
                    <span>$5 USD</span>)
                  </span>
                )}
                <span>🎁</span>
              </span>
            </div>
            <div className="flex items-center gap-2 text-indigo-600 font-semibold">
              <MessageCircle className="w-4 h-4 text-indigo-500 shrink-0" />
              <span>{tx.benefit3}</span>
            </div>
          </div>

          <p className="text-[10px] text-zinc-400 leading-tight">
            {tx.subtitle} <strong className="text-white">@{creator.handle}</strong>.
          </p>
        </div>

        {/* Cuerpo de Pago Directo */}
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
            onClick={handlePay5UsdClick}
            className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white font-extrabold text-xs uppercase tracking-wider shadow-xl shadow-indigo-600/30 flex items-center justify-center gap-2 transition-all cursor-pointer border border-indigo-400/40 hover:scale-[1.01]"
          >
            <CreditCard className="w-4 h-4 text-white shrink-0" />
            {!dual.isUsdNative ? (
              <span className="flex items-center gap-1.5 flex-wrap justify-center text-center">
                <span>{lang === 'en' ? 'Pay' : (lang === 'pt' ? 'Pagar' : (lang === 'fr' ? 'Payer' : (lang === 'de' ? 'Zahlen' : (lang === 'it' ? 'Paga' : 'Pagar'))))}</span>
                <span className="inline-flex items-center gap-1 font-black text-amber-200">
                  <CountryFlag countryCode={dual.countryCode} fallbackEmoji={dual.flag} size="sm" />
                  <span>{dual.localFormatted}</span>
                </span>
                <span className="inline-flex items-center gap-1 text-white/85 text-[11px] font-semibold">
                  (<CountryFlag countryCode="US" fallbackEmoji="🇺🇸" size="xs" />
                  <span>$5.00 USD</span>)
                </span>
                <span>{lang === 'en' ? 'to Enter' : (lang === 'pt' ? 'para Entrar' : (lang === 'fr' ? 'pour Entrer' : (lang === 'de' ? '& Eintreten' : (lang === 'it' ? 'per Entrare' : 'para Ingresar'))))}</span>
              </span>
            ) : (
              <span className="flex items-center gap-1.5">
                <CountryFlag countryCode="US" fallbackEmoji="🇺🇸" size="sm" />
                <span>{tx.payBtn}</span>
              </span>
            )}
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
