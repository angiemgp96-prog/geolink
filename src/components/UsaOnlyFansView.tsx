import React from 'react';
import { CreatorProfile } from '../types';
import { CheckCircle2, Send, ExternalLink, MessageCircle, Flame, Lock, Eye, Heart, Sparkles, Instagram } from 'lucide-react';
import { detectLanguage, SupportedLanguage } from '../data/translations';

interface UsaOnlyFansViewProps {
  creator: CreatorProfile;
  visitorCountryCode?: string;
  onOpenAdminLogin?: () => void;
  onUnlockStore?: () => void;
}

const ONLYFANS_URL = 'https://onlyfans.com/angeline_le';
const INSTAGRAM_CHAT_URL = 'https://www.instagram.com/angelinecutet';
const INSTAGRAM_AVATAR = 'https://i.ibb.co/wng9HkK/live3d-1d1911c20cbf04541acc46efc8173148.jpg';

const TEXTS: Record<SupportedLanguage, {
  onlineBadge: string;
  badgeTag: string;
  storyP1: string;
  storyP2: string;
  igBadge1: string;
  igBadge2: string;
  igSubtitle: string;
  igFollowBtn: string;
  ofBadge1: string;
  ofBadge2: string;
  ofTitle: string;
  ofSub: string;
  ofEnterBtn: string;
  featuresDMs: string;
  featuresPosts: string;
  sneakPeekTitle: string;
  sneakPeekInside: string;
  sneakPeekFooter: string;
  t1: string;
  t2: string;
  t3: string;
  whyTitle: string;
  whyPoint1: string;
  whyPoint2: string;
  whyCta: string;
}> = {
  en: {
    onlineBadge: 'Online now · Send me a DM 💬',
    badgeTag: '🇨🇴 Colombian Creator',
    storyP1: 'Colombian creator sharing exclusive photography, lifestyle and behind-the-scenes ✨',
    storyP2: 'Follow my new Instagram to chat and get all my updates 💬. Want to see my private VIP gallery and chat 1-on-1? Visit my VIP profile ✨',
    igBadge1: '✨ NEW OFFICIAL INSTAGRAM',
    igBadge2: 'CHAT & MORE INFO 💬',
    igSubtitle: 'Chat with me in private DMs & stay updated with my stories',
    igFollowBtn: 'FOLLOW',
    ofBadge1: '✨ 100% EXCLUSIVE VIP',
    ofBadge2: 'PRIVATE CHAT & UPDATES 💬',
    ofTitle: 'Official VIP Profile 💙',
    ofSub: 'Direct private chat, exclusive sets & daily VIP updates ✨',
    ofEnterBtn: 'ENTER NOW',
    featuresDMs: 'Direct DMs & private chat',
    featuresPosts: 'Exclusive daily posts',
    sneakPeekTitle: 'Sneak Peek · Exclusive Gallery ✨',
    sneakPeekInside: 'See Inside →',
    sneakPeekFooter: 'Tap anywhere to explore my exclusive gallery & message me privately on',
    t1: 'Exclusive Look ✨',
    t2: 'Behind the Scenes 📸',
    t3: 'Private Chat 💬',
    whyTitle: 'What you will find inside…',
    whyPoint1: 'Direct chat & connection: Tell me about your day and chat directly with me 1-on-1 in private.',
    whyPoint2: 'Colombian charm & exclusive content: VIP videos and photo sets you won’t find anywhere else.',
    whyCta: 'Explore My VIP Profile ✨',
  },
  es: {
    onlineBadge: 'En línea ahora · Escríbeme por DM 💬',
    badgeTag: '🇨🇴 Creadora Colombiana',
    storyP1: 'Creadora colombiana compartiendo fotografía exclusiva, estilo de vida y contenido VIP ✨',
    storyP2: 'Sigue mi nuevo Instagram para chatear y tener más info 💬. ¿Quieres ver mi galería privada VIP y chatear 1 a 1? Entra a mi perfil VIP ✨',
    igBadge1: '✨ NUEVO INSTAGRAM OFICIAL',
    igBadge2: 'CHAT Y MÁS INFO 💬',
    igSubtitle: 'Chatea conmigo en privado por DM y entérate de mis historias',
    igFollowBtn: 'SEGUIR',
    ofBadge1: '✨ 100% EXCLUSIVO VIP',
    ofBadge2: 'CHAT PRIVADO & NOVEDADES 💬',
    ofTitle: 'Perfil Oficial VIP 💙',
    ofSub: 'Chat privado directo, sesiones exclusivas y actualizaciones diarias ✨',
    ofEnterBtn: 'ENTRAR AHORA',
    featuresDMs: 'DMs directos & chat privado',
    featuresPosts: 'Contenido exclusivo diario',
    sneakPeekTitle: 'Vistazo · Galería Exclusiva ✨',
    sneakPeekInside: 'Ver Dentro →',
    sneakPeekFooter: 'Toca en cualquier parte para explorar mi galería exclusiva y escribirme en privado en',
    t1: 'Sesión Exclusiva ✨',
    t2: 'Detrás de Cámaras 📸',
    t3: 'Chat Privado 💬',
    whyTitle: 'Lo que encontrarás dentro…',
    whyPoint1: 'Chat directo y cercanía: Cuéntame tu día y conversemos directamente 1 a 1 en privado.',
    whyPoint2: 'Encanto colombiano y contenido exclusivo: Videos VIP y sesiones fotográficas únicas.',
    whyCta: 'Explorar Mi Perfil VIP ✨',
  },
  fr: {
    onlineBadge: 'En ligne maintenant · Envoie-moi un DM 💬',
    badgeTag: '🇨🇴 Créatrice Colombienne',
    storyP1: 'Créatrice colombienne partageant des photos exclusives et du contenu VIP ✨',
    storyP2: 'Suis mon nouvel Instagram pour chatter et avoir plus d\'infos 💬. Envie de découvrir ma galerie VIP privée ? Rejoins mon profil VIP ✨',
    igBadge1: '✨ NOUVEL INSTAGRAM OFFICIEL',
    igBadge2: 'CHAT & INFOS 💬',
    igSubtitle: 'Chatte avec moi en privé par DM et suis mes stories',
    igFollowBtn: 'SUIVRE',
    ofBadge1: '✨ 100% EXCLUSIF VIP',
    ofBadge2: 'CHAT PRIVÉ & NOUVEAUTÉS 💬',
    ofTitle: 'Profil Officiel VIP 💙',
    ofSub: 'Chat privé direct, séances exclusives et nouveautés quotidiennes ✨',
    ofEnterBtn: 'ENTRER',
    featuresDMs: 'DMs directs & chat privé',
    featuresPosts: 'Contenu exclusif quotidien',
    sneakPeekTitle: 'Aperçu · Galerie Exclusive ✨',
    sneakPeekInside: 'Voir →',
    sneakPeekFooter: 'Touche n\'importe où pour découvrir ma galerie exclusive et m\'écrire sur',
    t1: 'Look Exclusif ✨',
    t2: 'Coulisses 📸',
    t3: 'Chat Privé 💬',
    whyTitle: 'Ce que tu trouveras à l\'intérieur…',
    whyPoint1: 'Chat direct : Raconte-moi ta journée et discutons en privé.',
    whyPoint2: 'Contenu VIP : Vidéos et séances photo exclusives introuvables ailleurs.',
    whyCta: 'Découvrir Mon Profil VIP ✨',
  },
  de: {
    onlineBadge: 'Jetzt online · Schreib mir eine DM 💬',
    badgeTag: '🇨🇴 Kolumbianische Creatorin',
    storyP1: 'Kolumbianische Creatorin mit exklusiver Fotografie und VIP-Inhalten ✨',
    storyP2: 'Folge meinem neuen Instagram für Updates 💬. Möchtest du meine exklusive VIP-Galerie entdecken? Besuche mein VIP-Profil ✨',
    igBadge1: '✨ NEUES OFFIZIELLES INSTAGRAM',
    igBadge2: 'CHAT & INFOS 💬',
    igSubtitle: 'Chatte mit mir privat per DM und sieh meine Stories',
    igFollowBtn: 'FOLGEN',
    ofBadge1: '✨ 100% EXKLUSIV VIP',
    ofBadge2: 'PRIVATER CHAT & UPDATES 💬',
    ofTitle: 'Offizielles VIP-Profil 💙',
    ofSub: 'Direkter privater Chat, exklusive Sets & tägliche VIP-Updates ✨',
    ofEnterBtn: 'BEITRETEN',
    featuresDMs: 'Direkte DMs & privater Chat',
    featuresPosts: 'Tägliche exklusive Posts',
    sneakPeekTitle: 'Vorschau · Exklusive Galerie ✨',
    sneakPeekInside: 'Ansehen →',
    sneakPeekFooter: 'Tippe irgendwohin, um meine exklusive Galerie zu entdecken und mir zu schreiben auf',
    t1: 'Exklusiver Look ✨',
    t2: 'Behind the Scenes 📸',
    t3: 'Privater Chat 💬',
    whyTitle: 'Was dich drinnen erwartet…',
    whyPoint1: 'Direkter Chat: Erzähl mir von deinem Tag — lass uns privat chatten.',
    whyPoint2: 'VIP-Inhalte: Exklusive Videos und einzigartige Fotostrecken.',
    whyCta: 'Mein VIP-Profil entdecken ✨',
  },
  it: {
    onlineBadge: 'Online adesso · Inviami un DM 💬',
    badgeTag: '🇨🇴 Creator Colombiana',
    storyP1: 'Creator colombiana che condivide fotografia esclusiva e contenuti VIP ✨',
    storyP2: 'Segui il mio nuovo Instagram per novità e messaggi 💬. Vuoi scoprire la mia galleria VIP privata? Visita il mio profilo VIP ✨',
    igBadge1: '✨ NUOVO INSTAGRAM UFFICIALE',
    igBadge2: 'CHAT & PIÙ INFO 💬',
    igSubtitle: 'Chatta con me in privato tramite DM e segui le mie storie',
    igFollowBtn: 'SEGUI',
    ofBadge1: '✨ 100% ESCLUSIVO VIP',
    ofBadge2: 'CHAT PRIVATA & NOVITÀ 💬',
    ofTitle: 'Profilo Ufficiale VIP 💙',
    ofSub: 'Chat privata diretta, set esclusivi e aggiornamenti quotidiani ✨',
    ofEnterBtn: 'ENTRA ORA',
    featuresDMs: 'DM diretti & chat privata',
    featuresPosts: 'Post esclusivi quotidiani',
    sneakPeekTitle: 'Anteprima · Galleria Esclusiva ✨',
    sneakPeekInside: 'Guarda →',
    sneakPeekFooter: 'Tocca ovunque per scoprire la mia galleria esclusiva e scrivermi su',
    t1: 'Look Esclusivo ✨',
    t2: 'Dietro le Quinte 📸',
    t3: 'Chat Privata 💬',
    whyTitle: 'Cosa troverai dentro…',
    whyPoint1: 'Chat diretta: Raccontami la tua giornata e parliamo in privato.',
    whyPoint2: 'Contenuti VIP: Video esclusivi e set fotografici unici.',
    whyCta: 'Scopri il Mio Profilo VIP ✨',
  },
  pt: {
    onlineBadge: 'Online agora · Me mande uma DM 💬',
    badgeTag: '🇨🇴 Criadora Colombiana',
    storyP1: 'Criadora colombiana compartilhando fotografia exclusiva e conteúdos VIP ✨',
    storyP2: 'Siga meu novo Instagram para conversar e receber novidades 💬. Quer explorar minha galeria VIP privada? Acesse meu perfil VIP ✨',
    igBadge1: '✨ NOVO INSTAGRAM OFICIAL',
    igBadge2: 'CHAT & MAIS INFOS 💬',
    igSubtitle: 'Converse comigo no privado por DM e acompanhe meus stories',
    igFollowBtn: 'SEGUIR',
    ofBadge1: '✨ 100% EXCLUSIVO VIP',
    ofBadge2: 'CHAT PRIVADO & NOVIDADES 💬',
    ofTitle: 'Perfil Oficial VIP 💙',
    ofSub: 'Chat privado direto, ensaios exclusivos e atualizações diárias ✨',
    ofEnterBtn: 'ENTRAR AGORA',
    featuresDMs: 'DMs diretas & chat privado',
    featuresPosts: 'Conteúdo exclusivo diário',
    sneakPeekTitle: 'Prévia · Galeria Exclusiva ✨',
    sneakPeekInside: 'Ver Dentro →',
    sneakPeekFooter: 'Toque em qualquer lugar para ver minha galeria exclusiva e me chamar no',
    t1: 'Look Exclusivo ✨',
    t2: 'Bastidores 📸',
    t3: 'Chat Privado 💬',
    whyTitle: 'O que você vai encontrar…',
    whyPoint1: 'Chat direto: Me conte sobre o seu dia e vamos conversar em privado.',
    whyPoint2: 'Conteúdos VIP: Vídeos exclusivos e ensaios fotográficos inéditos.',
    whyCta: 'Explorar Meu Perfil VIP ✨',
  },
};

export const UsaOnlyFansView: React.FC<UsaOnlyFansViewProps> = ({
  creator,
  visitorCountryCode,
  onOpenAdminLogin,
  onUnlockStore,
}) => {
  const [accessCodeInput, setAccessCodeInput] = React.useState('');
  const [isVerifyingCode, setIsVerifyingCode] = React.useState(false);
  const [codeError, setCodeError] = React.useState('');
  const [showCodeBox, setShowCodeBox] = React.useState(false);

  const lang: SupportedLanguage = React.useMemo(() => {
    try {
      return detectLanguage(visitorCountryCode);
    } catch {
      return 'en';
    }
  }, [visitorCountryCode]);

  const t = TEXTS[lang] || TEXTS.en;

  const handleVerifyAccessCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessCodeInput.trim()) return;
    setIsVerifyingCode(true);
    setCodeError('');
    try {
      const isValid = await (await import('../services/api')).api.checkColombiaCustomCode(accessCodeInput.trim());
      if (isValid) {
        if (onUnlockStore) onUnlockStore();
      } else {
        setCodeError('Access code invalid or expired');
      }
    } catch {
      setCodeError('Error verifying code');
    } finally {
      setIsVerifyingCode(false);
    }
  };

  const TEASER_CARDS = [
    {
      id: 't1',
      localSrc: '/previews/media_1789948815305.webp',
      fallbackSrc: 'https://i.postimg.cc/d7hgDzWd/Captura-de-pantalla-2026-09-23-231444.png',
      tag: t.t1,
    },
    {
      id: 't2',
      localSrc: '/previews/media_1789321394895.webp',
      fallbackSrc: 'https://i.postimg.cc/1fyFDyLN/0912-(4)-Cover.jpg',
      tag: t.t2,
    },
    {
      id: 't3',
      localSrc: '/previews/media_1788438475594.webp',
      fallbackSrc: 'https://i.postimg.cc/JzPmPmbk/Captura-de-pantalla-2026-09-13-201710.png',
      tag: t.t3,
    },
  ];

  return (
    <div className="min-h-screen bg-[#030712] text-zinc-100 font-sans pb-16 selection:bg-[#00AFF0] selection:text-white relative overflow-hidden">
      {/* Sutil resplandor de fondo muy suave y limpio */}
      <div className="fixed top-[-10%] left-[-10%] w-[400px] h-[400px] bg-[#00AFF0]/15 rounded-full blur-[140px] pointer-events-none" />
      <div className="fixed bottom-[-10%] right-[-10%] w-[400px] h-[400px] bg-pink-600/15 rounded-full blur-[140px] pointer-events-none" />

      {/* Cover Banner (Ajustado para no perder espacio arriba) */}
      <div className="relative h-36 sm:h-52 w-full overflow-hidden bg-slate-900">
        <img
          src={creator.banner || 'https://i.ibb.co/p6ZJW8Wk/live3d-c570916489c4d38dcd714bf281e9e460.jpg'}
          alt="Angeline"
          fetchPriority="high"
          loading="eager"
          decoding="async"
          onError={(e) => {
            if (e.currentTarget.src !== 'https://i.postimg.cc/xC9NFRvT/Captura-de-pantalla-2026-09-06-050057-(1).jpg') {
              e.currentTarget.onerror = null;
              e.currentTarget.src = 'https://i.ibb.co/p6ZJW8Wk/live3d-c570916489c4d38dcd714bf281e9e460.jpg';
            }
          }}
          className="w-full h-full object-cover opacity-75"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/20 via-slate-950/40 to-[#030712]" />

        {/* Live Online Badge */}
        <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20">
          <a
            href={ONLYFANS_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-emerald-400/40 text-emerald-300 text-[10px] sm:text-xs font-bold shadow-lg whitespace-nowrap hover:scale-105 transition-transform"
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
            </span>
            <span>{t.onlineBadge}</span>
          </a>
        </div>
      </div>

      {/* Main Container superpuesto pegado a la margen para aprovechar todo el espacio */}
      <div className="max-w-lg mx-auto px-3.5 sm:px-5 relative z-10 -mt-16 sm:-mt-20 space-y-3.5">
        
        {/* Profile Card Principal */}
        <div className="bg-slate-950/85 backdrop-blur-xl border border-white/10 rounded-3xl p-4 sm:p-5 text-center shadow-2xl space-y-3">
          
          {/* Avatar superpuesto */}
          <div className="relative mx-auto w-20 h-20 sm:w-24 sm:h-24 rounded-full p-1 bg-gradient-to-tr from-[#00AFF0] via-sky-400 to-pink-500 shadow-xl shadow-[#00AFF0]/25 -mt-12 sm:-mt-14 select-none">
            <img
              src={creator.avatar || 'https://i.ibb.co/KS16WTg/live3d-73fe0d151f1a2cdd658d4e9e2245f583-1.jpg'}
              alt="Angeline"
              draggable="false"
              fetchPriority="high"
              loading="eager"
              onError={(e) => {
                if (e.currentTarget.src !== 'https://i.postimg.cc/ZYGVK9h0/magnific-quita-el-tatuaje-dela-esp-Pi72JNz42C.png') {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = 'https://i.ibb.co/KS16WTg/live3d-73fe0d151f1a2cdd658d4e9e2245f583-1.jpg';
                }
              }}
              onContextMenu={(e) => e.preventDefault()}
              className="w-full h-full object-cover rounded-full border-2 border-[#030712] pointer-events-none select-none"
            />
            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 bg-[#00AFF0] text-white text-[9px] font-black uppercase px-2 py-0.5 rounded-full shadow-md whitespace-nowrap border border-white/30">
              {t.badgeTag}
            </span>
          </div>

          {/* Name & Handle */}
          <div>
            <div className="flex items-center justify-center gap-1.5 text-lg sm:text-2xl font-black text-white">
              <span>Angeline</span>
              <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-[#00AFF0] shrink-0 fill-[#00AFF0]/20" />
            </div>
            <p className="text-[11px] sm:text-xs font-semibold text-sky-400 mt-0.5">@angeline_le · Official OnlyFans</p>
          </div>

          {/* Seductive, Direct & Contextual Bio (Texto resumido y limpio) */}
          <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-3 sm:p-3.5 text-left space-y-1.5 text-xs sm:text-[13px] text-zinc-300 leading-snug font-normal">
            <p className="text-white font-medium">
              {t.storyP1}
            </p>
            <p className="text-pink-200/95 font-medium">
              {t.storyP2}
            </p>
          </div>

          {/* 🌟 BOTÓN 1: INSTAGRAM (@angelinecutet) — PARA CHAT & MÁS INFO */}
          <a
            id="instagram-chat-exclusive-hero"
            href={INSTAGRAM_CHAT_URL}
            target="_blank"
            rel="noreferrer"
            className="w-full block p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-purple-900/60 via-pink-900/60 to-rose-900/60 hover:from-purple-800/80 hover:via-pink-800/80 hover:to-rose-800/80 border-2 border-pink-400/80 shadow-[0_0_30px_rgba(236,72,153,0.35)] hover:shadow-[0_0_40px_rgba(236,72,153,0.55)] transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer text-left relative overflow-hidden group"
          >
            {/* Badges superiores */}
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 text-white text-[9px] sm:text-[10px] font-black uppercase tracking-wider shadow">
                <Flame className="w-3 h-3 text-amber-300 fill-amber-300" />
                <span>{t.igBadge1}</span>
              </span>
              <span className="text-[9px] sm:text-[10px] font-black text-emerald-300 uppercase tracking-wide bg-emerald-500/20 border border-emerald-400/40 px-2 py-0.5 rounded-full">
                {t.igBadge2}
              </span>
            </div>

            {/* Perfil Instagram */}
            <div className="flex items-center gap-3">
              <div className="relative shrink-0">
                <div className="w-13 h-13 sm:w-15 sm:h-15 rounded-full p-[2px] bg-gradient-to-tr from-amber-400 via-rose-500 to-purple-600 shadow-md">
                  <img
                    src={INSTAGRAM_AVATAR}
                    alt="Angeline Cute"
                    className="w-full h-full object-cover rounded-full border-2 border-black"
                  />
                </div>
                <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-emerald-500 border-2 border-black rounded-full" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-black text-sm sm:text-base text-white">@angelinecutet</span>
                  <Instagram className="w-4 h-4 text-pink-400 shrink-0" />
                </div>
                <p className="text-[10px] sm:text-[11px] text-pink-100/90 font-medium leading-tight mt-0.5">
                  {t.igSubtitle}
                </p>
              </div>

              {/* Botón Seguir */}
              <div className="shrink-0 pl-1">
                <span className="inline-flex items-center gap-1 px-3 sm:px-4 py-2 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 group-hover:from-pink-400 group-hover:to-rose-500 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-pink-500/30">
                  <span>{t.igFollowBtn}</span>
                  <ExternalLink className="w-3.5 h-3.5 text-white" />
                </span>
              </div>
            </div>
          </a>

          
          {/* ✈️ BOTÓN DESTACADO: TELEGRAM VIP & CHAT PRIVADO (@Angieguz69) */}
          <a
            id="telegram-chat-exclusive-hero"
            href="https://t.me/Angieguz69"
            target="_blank"
            rel="noreferrer"
            className="w-full block p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-sky-950/70 via-blue-950/70 to-indigo-950/70 hover:from-sky-900/80 hover:via-blue-900/80 hover:to-indigo-900/80 border-2 border-sky-400/80 shadow-[0_0_30px_rgba(14,165,233,0.35)] hover:shadow-[0_0_40px_rgba(14,165,233,0.55)] transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer text-left relative overflow-hidden group"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-sky-500 to-blue-600 text-white text-[9px] sm:text-[10px] font-black uppercase tracking-wider shadow">
                <Send className="w-3 h-3 text-white fill-white" />
                <span>🔥 NUEVO TELEGRAM OFICIAL</span>
              </span>
              <span className="text-[9px] sm:text-[10px] font-black text-amber-300 uppercase tracking-wide bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 rounded-full">
                💬 CHAT PRIVADO DIRECTO
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="relative shrink-0">
                <div className="w-13 h-13 sm:w-15 sm:h-15 rounded-full p-[2px] bg-gradient-to-tr from-sky-400 via-blue-500 to-indigo-600 shadow-md flex items-center justify-center bg-slate-900">
                  <div className="w-full h-full rounded-full bg-sky-500 flex items-center justify-center">
                    <Send className="w-6 h-6 text-white fill-white ml-0.5" />
                  </div>
                </div>
                <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-emerald-500 border-2 border-black rounded-full" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-black text-sm sm:text-base text-white">@Angieguz69</span>
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/30 text-sky-300 text-[10px] font-black uppercase">Official</span>
                </div>
                <p className="text-[10px] sm:text-[11px] text-sky-100/90 font-medium leading-tight mt-0.5">
                  Escríbeme en privado 1 a 1 para chatear y pedir contenido exclusivo 💋
                </p>
              </div>

              <div className="shrink-0 pl-1">
                <span className="inline-flex items-center gap-1 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-gradient-to-r from-sky-500 via-sky-600 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white text-[10px] sm:text-xs font-black uppercase tracking-wider shadow-lg shadow-sky-500/40 group-hover:scale-105 transition-transform">
                  <span>CHAT</span>
                  <ExternalLink className="w-3 h-3 stroke-[3]" />
                </span>
              </div>
            </div>
          </a>

          {/* 💙 BOTÓN 2: ONLYFANS (@angeline_le) — EXACTAMENTE DEL MISMO TAMAÑO Y ESTRUCTURA — PARA HABLAR RICO */}
          <a
            id="usa-onlyfans-primary-cta"
            href={ONLYFANS_URL}
            target="_blank"
            rel="noreferrer"
            className="w-full block p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-[#003859] via-[#005580] to-[#0077b3] hover:from-[#00446b] hover:via-[#006699] hover:to-[#0088cc] border-2 border-[#00AFF0] shadow-[0_0_35px_rgba(0,175,240,0.45)] hover:shadow-[0_0_45px_rgba(0,175,240,0.65)] transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer text-left relative overflow-hidden group"
          >
            {/* Badges superiores */}
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#00AFF0] to-sky-600 text-white text-[9px] sm:text-[10px] font-black uppercase tracking-wider shadow">
                <span>{t.ofBadge1}</span>
              </span>
              <span className="text-[9px] sm:text-[10px] font-black text-amber-300 uppercase tracking-wide bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 rounded-full">
                {t.ofBadge2}
              </span>
            </div>

            {/* Perfil OnlyFans con el mismo tamaño y layout que Instagram */}
            <div className="flex items-center gap-3">
              <div className="relative shrink-0">
                <div className="w-13 h-13 sm:w-15 sm:h-15 rounded-full p-[2px] bg-gradient-to-tr from-[#00AFF0] via-sky-300 to-white shadow-md flex items-center justify-center bg-white">
                  <svg viewBox="0 0 36 36" className="w-8 h-8 sm:w-9 sm:h-9" fill="none" aria-hidden="true">
                    <path
                      d="M18 7.5C12.2 7.5 7.5 12.2 7.5 18C7.5 23.8 12.2 28.5 18 28.5C23.8 28.5 28.5 23.8 28.5 18C28.5 12.2 23.8 7.5 18 7.5ZM18 14C20.21 14 22 15.79 22 18C22 19.68 20.96 21.11 19.5 21.7L20.5 25.5H15.5L16.5 21.7C15.04 21.11 14 19.68 14 18C14 15.79 15.79 14 18 14Z"
                      fill="#00AFF0"
                    />
                  </svg>
                </div>
                <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-emerald-500 border-2 border-black rounded-full" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-black text-sm sm:text-base text-white">{t.ofTitle}</span>
                </div>
                <p className="text-[10px] sm:text-[11px] text-sky-100/90 font-medium leading-tight mt-0.5">
                  {t.ofSub}
                </p>
              </div>

              {/* Botón Entrar */}
              <div className="shrink-0 pl-1">
                <span className="inline-flex items-center gap-1 px-3 sm:px-4 py-2 rounded-xl bg-gradient-to-r from-[#00AFF0] to-sky-500 group-hover:from-sky-400 group-hover:to-sky-500 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-[#00AFF0]/40">
                  <span>{t.ofEnterBtn}</span>
                  <ExternalLink className="w-3.5 h-3.5 text-white" />
                </span>
              </div>
            </div>
          </a>

          {/* Subfeatures */}
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-zinc-400 font-semibold pt-0.5">
            <span className="flex items-center gap-1 text-sky-300">
              <MessageCircle className="w-3.5 h-3.5 text-[#00AFF0]" /> {t.featuresDMs}
            </span>
            <span>•</span>
            <span className="flex items-center gap-1 text-pink-300">
              <Flame className="w-3.5 h-3.5 text-pink-400" /> {t.featuresPosts}
            </span>
          </div>
        </div>

        {/* Sneak Peek Curiosity Strip — Every tap leads directly to OnlyFans */}
        <a
          href={ONLYFANS_URL}
          target="_blank"
          rel="noreferrer"
          className="block bg-slate-950/85 backdrop-blur-xl border border-white/10 hover:border-[#00AFF0]/50 rounded-3xl p-4 sm:p-5 space-y-3 transition-all group cursor-pointer shadow-xl"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs sm:text-sm font-black text-white">
              <Eye className="w-4 h-4 text-[#00AFF0]" />
              <span>{t.sneakPeekTitle}</span>
            </div>
            <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-[#00AFF0]/20 border border-[#00AFF0]/40 text-sky-300">
              {t.sneakPeekInside}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {TEASER_CARDS.map((card) => (
              <div
                key={card.id}
                className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-zinc-900 border border-white/10"
              >
                <img
                  src={card.localSrc}
                  alt={card.tag}
                  loading="lazy"
                  onError={(e) => {
                    if (e.currentTarget.src !== card.fallbackSrc) {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = card.fallbackSrc;
                    }
                  }}
                  className="w-full h-full object-cover blur-[2px] opacity-90 group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent flex flex-col items-center justify-between p-2 text-center">
                  <span className="mt-auto mb-auto w-8 h-8 rounded-full bg-[#00AFF0]/85 border border-white/40 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                    <Lock className="w-3.5 h-3.5 text-white" />
                  </span>
                  <span className="text-[9px] sm:text-[10px] font-extrabold text-white leading-tight">
                    {card.tag}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <p className="text-center text-xs text-sky-200/90 font-semibold pt-0.5">
            {t.sneakPeekFooter} <strong className="text-white">OnlyFans (@angeline_le)</strong> 💙
          </p>
        </a>

        {/* Why Guys Stay Hooked Card */}
        <div className="bg-slate-950/85 backdrop-blur-xl border border-pink-500/20 rounded-3xl p-4 sm:p-5 space-y-3 text-left shadow-xl">
          <div className="flex items-center gap-2 text-sm font-black text-white">
            <Heart className="w-4 h-4 text-pink-400 fill-pink-400" />
            <span>{t.whyTitle}</span>
          </div>

          <ul className="space-y-2 text-xs sm:text-[13px] text-zinc-300 font-medium">
            <li className="flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-[#00AFF0] shrink-0 mt-0.5" />
              <span>{t.whyPoint1}</span>
            </li>
            <li className="flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-pink-400 shrink-0 mt-0.5" />
              <span>{t.whyPoint2}</span>
            </li>
          </ul>

          <a
            href={ONLYFANS_URL}
            target="_blank"
            rel="noreferrer"
            className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-pink-600 via-rose-500 to-[#00AFF0] hover:brightness-110 text-white font-black text-xs sm:text-sm uppercase tracking-wider shadow-lg flex items-center justify-center gap-2 transition-all hover:scale-[1.01] cursor-pointer"
          >
            <span>{t.whyCta}</span>
            <ExternalLink className="w-4 h-4 text-white shrink-0" />
          </a>
        </div>

        {/* VIP Access Code Entry */}
        <div className="pt-1 text-center">
          {!showCodeBox ? (
            <button
              type="button"
              onClick={() => setShowCodeBox(true)}
              className="text-[11px] font-semibold text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer bg-transparent border-0 py-1 px-3"
            >
              Have a VIP access code? Enter here
            </button>
          ) : (
            <form onSubmit={handleVerifyAccessCode} className="max-w-xs mx-auto space-y-2 p-3 rounded-2xl bg-white/[0.04] border border-white/10">
              <div className="text-xs text-zinc-400 font-medium text-left">
                VIP Store Access Code:
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={accessCodeInput}
                  onChange={(e) => setAccessCodeInput(e.target.value)}
                  placeholder="Enter code"
                  className="flex-1 bg-black/60 border border-white/20 rounded-xl px-3 py-1.5 text-xs text-white placeholder-zinc-500 outline-none focus:border-[#00AFF0]"
                />
                <button
                  type="submit"
                  disabled={isVerifyingCode}
                  className="px-3 py-1.5 rounded-xl bg-[#00AFF0] text-white text-xs font-bold hover:brightness-110 disabled:opacity-50 cursor-pointer"
                >
                  {isVerifyingCode ? '...' : 'Unlock'}
                </button>
              </div>
              {codeError && (
                <p className="text-[10px] text-rose-400 text-left">{codeError}</p>
              )}
            </form>
          )}
        </div>

        {/* Discreet Admin Login */}
        {onOpenAdminLogin && (
          <div className="pt-3 text-center">
            <button
              type="button"
              onClick={onOpenAdminLogin}
              className="text-[10px] text-zinc-600 hover:text-zinc-400 transition-colors cursor-pointer bg-transparent border-0 py-1 px-2 select-none"
            >
              © All rights reserved
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
