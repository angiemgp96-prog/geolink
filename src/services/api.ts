import { createClient } from '@supabase/supabase-js';
import { CreatorProfile, MediaItem, PurchaseRecord, VisitorLocation, VisitorLead, PaymentMethodsVisibility } from '../types';
import { getStripePaymentUrl } from '../utils/stripeLinks';
import { sanitizeStripeTitle, sanitizeStripeDescription, sanitizeStripeMetadata, getStripeSafeImage } from '../utils/stripeSanitizer';

const SUPABASE_URL = (import.meta as any).env?.VITE_SUPABASE_URL || 'https://accbpgyejmhbhsscvkza.supabase.co';
const SUPABASE_ANON_KEY = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFjY2JwZ3llam1oYmhzc2N2a3phIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA5ODc3NjcsImV4cCI6MjEwNjU2Mzc2N30.Ix2ytNJIz3Pw-GWwjMgDTu7wP4R7gXi-ydjL-hhQEkg';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
export const isSupabaseConfigured = () => Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

// Cola serializada en frontend para evitar que dos escrituras simultáneas en creators.data se pisen entre sí
let supabaseCreatorPatchQueue: Promise<any> = Promise.resolve();
function patchCreatorDataInSupabaseClient(
  handle: string,
  patch: Record<string, any>,
  extraColumns?: Record<string, any>
): Promise<void> {
  if (!isSupabaseConfigured()) return Promise.resolve();
  const cleanHandle = (handle || 'angelina69').toLowerCase();
  supabaseCreatorPatchQueue = supabaseCreatorPatchQueue
    .catch(() => {})
    .then(async () => {
      try {
        const { data: rows } = await supabase.from('creators').select('id, data').eq('handle', cleanHandle);
        if (rows && rows.length > 0) {
          for (const r of rows) {
            const existingData = (r.data && typeof r.data === 'object') ? r.data : {};
            const mergedData = { ...existingData, ...patch };
            await supabase.from('creators').update({
              ...(extraColumns || {}),
              data: mergedData,
            }).eq('id', r.id);
          }
        }
      } catch (err) {
        console.warn('Supabase patchCreatorDataClient warning:', err);
      }
    });
  return supabaseCreatorPatchQueue;
}

export function getDeviceFingerprints(): string[] {
  try {
    if (typeof window === 'undefined') return ['dev_fallback'];
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const lang = navigator.language || '';
    const ua = navigator.userAgent || '';
    const cd = screen.colorDepth || 24;
    
    // Hash A: Current orientation
    const rawFpA = [ua, screen.width, screen.height, cd, lang, tz].join('|');
    let hashA = 0;
    for (let i = 0; i < rawFpA.length; i++) { hashA = (hashA << 5) - hashA + rawFpA.charCodeAt(i); hashA |= 0; }
    
    // Hash B: Swapped orientation (robust against rotating phone)
    const rawFpB = [ua, screen.height, screen.width, cd, lang, tz].join('|');
    let hashB = 0;
    for (let i = 0; i < rawFpB.length; i++) { hashB = (hashB << 5) - hashB + rawFpB.charCodeAt(i); hashB |= 0; }
    
    return [`dev_${Math.abs(hashA).toString(36)}`, `dev_${Math.abs(hashB).toString(36)}`];
  } catch {
    return ['dev_fallback'];
  }
}

export function getDeviceFingerprint(): string {
  try {
    let deviceHash = localStorage.getItem('geolink_device_fingerprint') || '';
    if (!deviceHash) {
      deviceHash = getDeviceFingerprints()[0];
      localStorage.setItem('geolink_device_fingerprint', deviceHash);
    }
    return deviceHash;
  } catch {
    return 'dev_fallback';
  }
}

export const api = {
  // 1. Geo-IP Location & Access Check
  async getVisitorLocation(simulatedCountry?: string): Promise<VisitorLocation> {
    try {
      const params = new URLSearchParams();
      if (simulatedCountry) params.set('simulate_country', simulatedCountry);

      const url = `/api/geoip?${params.toString()}`;
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error('GeoIP fetch error');
      const data: VisitorLocation = await res.json();
      
      if (data.ip && typeof window !== 'undefined') {
        try { localStorage.setItem('geolink_last_ip', data.ip); } catch {}
      }

      return data;
    } catch {
      return {
        ip: '',
        countryCode: simulatedCountry ? simulatedCountry : 'US',
        countryName: simulatedCountry === 'CO' ? 'Colombia' : (simulatedCountry === 'ES' ? 'España' : (simulatedCountry === 'AR' ? 'Argentina' : 'Estados Unidos')),
        city: simulatedCountry ? 'Simulated Location' : 'Detected Location',
        isSimulated: Boolean(simulatedCountry)
      };
    }
  },

  async checkAccess(handle: string, countryCode?: string) {
    try {
      let deviceHash = '';
      try {
        deviceHash = localStorage.getItem('geolink_device_fingerprint') || '';
        if (!deviceHash && typeof window !== 'undefined') {
          const rawFp = [navigator.userAgent, screen.width, screen.height, screen.colorDepth].join('|');
          let hash = 0;
          for (let i = 0; i < rawFp.length; i++) {
            hash = (hash << 5) - hash + rawFp.charCodeAt(i);
            hash |= 0;
          }
          deviceHash = `dev_${Math.abs(hash).toString(36)}`;
          localStorage.setItem('geolink_device_fingerprint', deviceHash);
        }
      } catch {}

      const params = new URLSearchParams();
      if (countryCode) params.set('country', countryCode);
      if (deviceHash) params.set('dh', deviceHash);

      const url = `/api/creators/${encodeURIComponent(handle)}/check-access?${params.toString()}`;
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error('Access check error');
      const data = await res.json();
      return data;
    } catch {
      const cUpper = (countryCode || 'US').toUpperCase();
      return {
        allowed: true,
        visitorCountry: cUpper,
        visitorCountryName: cUpper === 'CO' ? 'Colombia' : cUpper === 'VE' ? 'Venezuela' : cUpper === 'BR' ? 'Brasil' : 'Internacional',
        visitorCountryFlag: cUpper === 'CO' ? '🇨🇴' : '🌍',
        blockedCountries: [],
        blockedMessage: 'Contenido disponible'
      };
    }
  },

  // 2. Creator Profiles
  async getCreators(): Promise<CreatorProfile[]> {
    let creators: CreatorProfile[] = [];
    try {
      const res = await fetch('/api/creators');
      if (res.ok) creators = await res.json();
    } catch (e) {
      console.warn('API fetch fallback:', e);
    }

    if (isSupabaseConfigured()) {
      try {
        const { data: rows } = await supabase
          .from('creators')
          .select('id, handle, name, title, bio, avatar, banner, badge, data');

        if (rows && rows.length > 0) {
          if (creators.length === 0) {
            creators = rows.map((r: any) => ({
              ...(r.data || {}),
              id: r.id || r.data?.id || '1',
              handle: r.handle || r.data?.handle || 'angelina69',
              name: r.name || r.data?.name || 'Angelina Guzman',
              title: r.title || r.data?.title || 'Model & Digital Content Creator',
              bio: r.bio || r.data?.bio || '',
              avatar: r.avatar || r.data?.avatar || '',
              banner: r.banner || r.data?.banner || '',
              badge: r.badge || r.data?.badge || 'VIP CREATOR',
            }));
          } else {
            creators = creators.map((c) => {
              const matchedRow = rows.find((r: any) => r.handle === c.handle || r.id === c.id);
              if (matchedRow) {
                return {
                  ...c,
                  avatar: matchedRow.avatar || c.avatar,
                  banner: matchedRow.banner || c.banner,
                  bio: matchedRow.bio || c.bio,
                  title: matchedRow.title || c.title,
                  name: matchedRow.name || c.name,
                  badge: matchedRow.badge || c.badge,
                };
              }
              return c;
            });
          }
        }
      } catch (err) {
        console.warn('Supabase getCreators merge warning:', err);
      }
    }

    return creators;
  },

  async getCreator(handle: string): Promise<{ creator: CreatorProfile; mediaItems: MediaItem[] }> {
    let creatorData: { creator: CreatorProfile; mediaItems: MediaItem[] } | null = null;
    try {
      const res = await fetch(`/api/creators/${encodeURIComponent(handle)}`);
      if (res.ok) {
        creatorData = await res.json();
      }
    } catch (e) {
      console.warn('API getCreator fetch error:', e);
    }

    if (isSupabaseConfigured()) {
      try {
        const { data: dbRows } = await supabase
          .from('creators')
          .select('avatar, banner, bio, title, name, badge, blocked_countries, blocked_message, whatsapp_number, links, data')
          .eq('handle', handle)
          .limit(1);

        if (dbRows && dbRows.length > 0) {
          const row = dbRows[0];
          if (!creatorData) {
            creatorData = {
              creator: (row.data as CreatorProfile) || {
                id: '1',
                handle: 'angelina69',
                name: 'Angelina Guzman',
                title: 'Model & Digital Content Creator',
                bio: 'Bienvenido a mi espacio exclusivo ✨',
                avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80',
                banner: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=800&q=80',
                badge: 'VIP CREATOR',
                blockedCountries: [],
                blockedMessage: '',
                whatsappNumber: '',
                links: [],
                paymentSettings: {}
              },
              mediaItems: []
            };
          }

          if (row.avatar) creatorData.creator.avatar = row.avatar;
          if (row.banner) creatorData.creator.banner = row.banner;
          if (row.bio !== undefined && row.bio !== null) creatorData.creator.bio = row.bio;
          if (row.title) creatorData.creator.title = row.title;
          if (row.name) creatorData.creator.name = row.name;
          if (row.badge) creatorData.creator.badge = row.badge;
          if (Array.isArray(row.blocked_countries)) {
            creatorData.creator.blockedCountries = row.blocked_countries;
          } else if (row.data && Array.isArray(row.data.blockedCountries)) {
            creatorData.creator.blockedCountries = row.data.blockedCountries;
          }
          if (row.blocked_message) creatorData.creator.blockedMessage = row.blocked_message;
          if (row.whatsapp_number !== undefined && row.whatsapp_number !== null) {
            creatorData.creator.whatsappNumber = row.whatsapp_number;
          }
          if (Array.isArray(row.links) && row.links.length > 0) {
            creatorData.creator.links = row.links;
          }
          if (row.data && row.data.geoRedirectMode) {
            creatorData.creator.geoRedirectMode = row.data.geoRedirectMode;
          }
        }
      } catch (err) {
        console.warn('Supabase getCreator override warning:', err);
      }
    }

    if (!creatorData) {
      throw new Error('Creator profile not found');
    }

    return creatorData;
  },

  async saveCreator(creator: CreatorProfile): Promise<CreatorProfile> {
    // Usar patch serializado para NUNCA sobrescribir promoSettings, internationalGateEnabled, geoRedirectMode, etc.
    if (isSupabaseConfigured()) {
      await patchCreatorDataInSupabaseClient(
        creator.handle || 'angelina69',
        {
          themeColor: creator.themeColor,
          blockedCountries: Array.isArray(creator.blockedCountries) ? creator.blockedCountries : [],
          blockedMessage: creator.blockedMessage || 'Contenido no disponible en tu región.',
        },
        {
          name: creator.name,
          title: creator.title,
          bio: creator.bio,
          avatar: creator.avatar,
          banner: creator.banner,
          badge: creator.badge,
          blocked_countries: Array.isArray(creator.blockedCountries) ? creator.blockedCountries : [],
          blocked_message: creator.blockedMessage || 'Contenido no disponible en tu región.',
          whatsapp_number: creator.whatsappNumber || '',
          links: creator.links || [],
          payment_settings: creator.paymentSettings || {},
        }
      );
    }

    const res = await fetch('/api/creators', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(creator)
    });
    const data = await res.json();
    return data.creator;
  },

  // 3. Media Items
  async saveMediaItem(item: MediaItem): Promise<MediaItem> {
    const itemToSave = {
      ...item,
      createdAt: item.createdAt || new Date().toISOString()
    };

    const res = await fetch('/api/media', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(itemToSave)
    });
    const data = await res.json();
    return data.item;
  },

  async deleteMediaItem(id: string): Promise<boolean> {
    const res = await fetch(`/api/media/${id}`, { method: 'DELETE' });
    return res.ok;
  },

  // 4. Payment Integrations
  async createMercadoPagoPreference(mediaId: string, buyerEmail: string, buyerPhone: string, price?: number) {
    const res = await fetch('/api/payments/mercadopago/create-preference', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mediaId, buyerEmail, buyerPhone, price })
    });
    return await res.json();
  },

  async createPayPalOrder(mediaId: string, buyerEmail?: string, buyerPhone?: string) {
    try {
      const res = await fetch('/api/payments/paypal/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mediaId, buyerEmail, buyerPhone })
      });
      const text = await res.text();
      try {
        return JSON.parse(text);
      } catch {
        return { error: 'El servidor está desplegando la última actualización de PayPal. Intenta de nuevo en 30 segundos.' };
      }
    } catch (err: any) {
      return { error: err.message || 'Error de conexión con el servidor.' };
    }
  },

  async capturePayPalOrder(orderId: string, unlockToken: string) {
    try {
      const res = await fetch('/api/payments/paypal/capture-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, unlockToken })
      });
      const text = await res.text();
      try {
        return JSON.parse(text);
      } catch {
        return { error: 'Error procesando la respuesta del servidor.' };
      }
    } catch (err: any) {
      return { error: err.message || 'Error de conexión con el servidor.' };
    }
  },

  async createStripeCheckoutSession(mediaId: string, customPrice?: number, contactInfo?: string, mediaTitle?: string, mediaType?: string) {
    const vis = await this.getPaymentMethodsVisibility().catch(() => null);
    if (vis && vis.stripe === false) {
      throw new Error('El método de pago Stripe se encuentra desactivado.');
    }

    const price = customPrice || 10;
    const stripeUrl = getStripePaymentUrl(price);
    const safeTitle = mediaTitle || 'Contenido Exclusivo VIP';

    const pendingData = {
      id: `stripe_pend_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      media_id: mediaId,
      media_title: safeTitle,
      amount: price,
      currency: 'USD',
      stripe_url: stripeUrl,
      contact_info: (contactInfo || '').trim(),
      status: 'pending',
      created_at: new Date().toISOString()
    };

    // Inserción en Supabase tabla stripe_payments
    if (isSupabaseConfigured()) {
      try {
        await supabase.from('stripe_payments').insert(pendingData);
      } catch (err) {
        console.warn('[Supabase stripe_payments Insert Warning]', err);
      }
    }

    // Backend sync
    try {
      await fetch('/api/payments/stripe/save-pending', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mediaId,
          mediaTitle: safeTitle,
          amount: price,
          stripeUrl,
          contactInfo: (contactInfo || '').trim()
        })
      });
    } catch {}

    return {
      url: stripeUrl,
      pendingPayment: pendingData
    };
  },

  async savePendingStripePayment(data: any) {
    if (isSupabaseConfigured()) {
      try {
        await supabase.from('stripe_payments').insert({
          id: data.id,
          media_id: data.mediaId,
          media_title: data.mediaTitle,
          amount: data.amount,
          currency: data.currency || 'USD',
          stripe_url: data.stripeUrl,
          contact_info: data.contactInfo || '',
          status: 'pending',
          created_at: data.createdAt || new Date().toISOString()
        });
      } catch (e) {}
    }
    try {
      const res = await fetch('/api/payments/stripe/save-pending', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      return await res.json();
    } catch {
      return { success: false };
    }
  },

  async getPendingStripePayment(contactInfo?: string) {
    if (isSupabaseConfigured() && contactInfo) {
      try {
        const { data } = await supabase.from('stripe_payments')
          .select('*')
          .eq('contact_info', contactInfo)
          .eq('status', 'pending')
          .order('created_at', { ascending: false })
          .limit(1);

        if (data && data.length > 0) {
          return { pendingPayment: data[0] };
        }
      } catch (e) {}
    }
    try {
      const res = await fetch(`/api/payments/stripe/pending${contactInfo ? '?contactInfo=' + encodeURIComponent(contactInfo) : ''}`);
      return await res.json();
    } catch {
      return { pendingPayment: null };
    }
  },

  async markStripePaymentSent(id: string) {
    if (isSupabaseConfigured() && id) {
      try {
        await supabase.from('stripe_payments').update({ status: 'sent' }).eq('id', id);
      } catch (e) {}
    }
    try {
      await fetch('/api/payments/stripe/mark-sent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
    } catch {}
    return { success: true };
  },

  async verifyStripeSession(sessionId: string, token: string) {
    try {
      const res = await fetch('/api/payments/stripe/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, token })
      });
      return await res.json();
    } catch (err: any) {
      return { error: err.message || 'Error verificando la sesión de Stripe.' };
    }
  },

  async confirmDirectPayment(mediaId: string, paymentMethod: string, referenceNumber: string, buyerEmail: string, buyerPhone: string) {
    const res = await fetch('/api/payments/confirm-direct', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mediaId, paymentMethod, referenceNumber, buyerEmail, buyerPhone })
    });
    return await res.json();
  },

  async verifyPurchase(token: string, autoApprove?: boolean) {
    const url = `/api/purchases/verify/${token}${autoApprove ? '?auto=true' : ''}`;
    const res = await fetch(url);
    return await res.json();
  },

  async approvePurchaseManual(tokenOrId: string) {
    const res = await fetch('/api/purchases/approve-manual', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: tokenOrId, purchaseId: tokenOrId })
    });
    return await res.json();
  },

  async blockIp(handle: string, ipAddress: string, deviceHash?: string) {
    if (isSupabaseConfigured()) {
      try {
        if (ipAddress) {
          const cleanIp = ipAddress.trim();
          await supabase.from('blocked_ips').upsert({
            id: `block_${cleanIp.replace(/[^a-z0-9]/gi, '_')}`,
            ip_address: cleanIp,
            creator_handle: handle || 'angelina69',
            reason: 'Bloqueo manual desde Historial de Ventas',
            created_at: new Date().toISOString()
          });
        }
        if (deviceHash) {
          const cleanHash = deviceHash.trim();
          await supabase.from('blocked_devices').upsert({
            id: `dev_${cleanHash.replace(/[^a-z0-9]/gi, '_')}`,
            device_hash: cleanHash,
            creator_handle: handle || 'angelina69',
            reason: 'Bloqueo por huella digital de dispositivo / VPN',
            created_at: new Date().toISOString()
          });
        }
      } catch (err) {
        console.warn('Supabase direct block error:', err);
      }
    }

    const res = await fetch('/api/creators/block-ip', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ handle, ipAddress, deviceHash })
    });
    return await res.json();
  },

  async getPurchases(creatorHandle?: string): Promise<PurchaseRecord[]> {
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase
          .from('purchases')
          .select('*')
          .order('created_at', { ascending: false });

        if (!error && data) {
          return data.map((row: any) => ({
            id: row.id,
            token: row.token,
            mediaId: row.media_id,
            mediaTitle: row.media_title || row.media_id,
            creatorHandle: row.creator_handle || 'angelina69',
            buyerEmail: row.buyer_email || '',
            buyerPhone: row.buyer_phone || '',
            paymentMethod: row.payment_method || 'NEQUI',
            amount: row.amount || 0,
            currency: row.currency || 'USD',
            status: row.status || 'completed',
            createdAt: row.created_at || new Date().toISOString()
          }));
        }
      } catch (err) {
        console.warn('Supabase fetch purchases warning:', err);
      }
    }

    const url = creatorHandle ? `/api/purchases?creator=${encodeURIComponent(creatorHandle)}` : '/api/purchases';
    const res = await fetch(url);
    if (res.ok) return await res.json();
    return [];
  },

  async sendWhatsAppConfirmation(phone: string, mediaTitle: string, downloadToken: string) {
    const res = await fetch('/api/whatsapp/send-confirmation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, mediaTitle, downloadToken })
    });
    return await res.json();
  },

    async saveVisitorLead(contactInfo: string, countryCode?: string) {
    const trimmedContact = (contactInfo || '').trim();
    if (!trimmedContact) return { success: false };

    let effectiveCountry = countryCode || 'US';

    let deviceHash = '';
    try {
      deviceHash = localStorage.getItem('geolink_device_fingerprint') || '';
    } catch {}

    // Almacenamiento en tabla visitor_leads suprimido para proteger la cuota de almacenamiento de Supabase
    // y evitar que la base de datos se sature.


    try {
      const res = await fetch('/api/visitor-leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contactInfo: trimmedContact, countryCode: effectiveCountry, deviceHash })
      });
      return await res.json();
    } catch {
      return { success: true };
    }
  },

    async getVisitorLeads(): Promise<VisitorLead[]> {
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    if (isSupabaseConfigured()) {
      try {
        await supabase.from('visitor_leads').delete().lt('created_at', oneDayAgo);

        const { data, error } = await supabase
          .from('visitor_leads')
          .select('*')
          .gte('created_at', oneDayAgo)
          .order('created_at', { ascending: false })
          .limit(50000);

        if (!error && data) {
          return data.map((row: any) => ({
            id: row.id,
            contactInfo: row.contact_info || '',
            countryCode: row.country_code || '',
            deviceHash: row.device_hash || '',
            createdAt: row.created_at || new Date().toISOString(),
            ip: row.ip_address || row.ip || '',
            vpnStatus: row.vpn_status || 'normal'
          }));
        }
      } catch (err) {
        console.warn('Supabase visitor_leads fetch error:', err);
      }
    }

    try {
      const res = await fetch('/api/visitor-leads');
      if (res.ok) return await res.json();
    } catch {}

    return [];
  },

  async getUnlockedItems(tokens?: string[]): Promise<{
    clientIp: string;
    unlockedMediaIds: string[];
    unlockedTokensMap: Record<string, string>;
    purchases: PurchaseRecord[];
  }> {
    try {
      const tokensParam = tokens && tokens.length > 0 ? `?tokens=${encodeURIComponent(tokens.join(','))}` : '';
      const res = await fetch(`/api/purchases/unlocked-items${tokensParam}`);
      if (res.ok) return await res.json();
    } catch (err) {
      console.warn('Error fetching unlocked items:', err);
    }
    return { clientIp: '', unlockedMediaIds: [], unlockedTokensMap: {}, purchases: [] };
  },

  async getLeadCaptureSetting(): Promise<boolean> {
    if (isSupabaseConfigured()) {
      try {
        const { data } = await supabase.from('creators').select('data').eq('handle', 'angelina69').limit(1);
        if (data && data.length > 0 && data[0].data && typeof data[0].data.requireLeadCapture === 'boolean') {
          return data[0].data.requireLeadCapture;
        }
      } catch {}
    }
    try {
      const res = await fetch('/api/settings/lead-capture', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        return typeof data.requireLeadCapture === 'boolean' ? data.requireLeadCapture : true;
      }
    } catch {}
    return true;
  },

  async updateLeadCaptureSetting(requireLeadCapture: boolean): Promise<boolean> {
    if (isSupabaseConfigured()) {
      await patchCreatorDataInSupabaseClient('angelina69', { requireLeadCapture });
      try {
        await supabase.from('lead_capture_settings').upsert({
          id: 'default',
          require_lead_capture: requireLeadCapture,
          updated_at: new Date().toISOString()
        }, { onConflict: 'id' });
      } catch (err) {
        console.warn('Supabase lead capture update warning:', err);
      }
    }

    try {
      const res = await fetch('/api/settings/lead-capture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requireLeadCapture })
      });
      if (res.ok) {
        const data = await res.json();
        return data.requireLeadCapture;
      }
    } catch {}
    return requireLeadCapture;
  },

  async getInternationalGateSetting(): Promise<boolean> {
    if (isSupabaseConfigured()) {
      try {
        const { data } = await supabase
          .from('creators')
          .select('data')
          .eq('handle', 'angelina69')
          .limit(1);
        if (data && data.length > 0 && data[0].data && typeof data[0].data.internationalGateEnabled === 'boolean') {
          const val = data[0].data.internationalGateEnabled;
          try {
            localStorage.setItem('geolink_international_gate_enabled', String(val));
          } catch {}
          return val;
        }
      } catch {}
    }

    try {
      const res = await fetch('/api/settings/international-gate', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.internationalGateEnabled === 'boolean') {
          return data.internationalGateEnabled;
        }
      }
    } catch {}

    try {
      const cached = localStorage.getItem('geolink_international_gate_enabled');
      if (cached === 'false') return false;
      if (cached === 'true') return true;
    } catch {}

    return true;
  },

  async updateInternationalGateSetting(enabled: boolean): Promise<boolean> {
    try {
      localStorage.setItem('geolink_international_gate_enabled', String(enabled));
    } catch {}

    if (isSupabaseConfigured()) {
      await patchCreatorDataInSupabaseClient('angelina69', { internationalGateEnabled: enabled });
    }

    try {
      const res = await fetch('/api/settings/international-gate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ internationalGateEnabled: enabled })
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.internationalGateEnabled === 'boolean') {
          return data.internationalGateEnabled;
        }
      }
    } catch {}

    return enabled;
  },

  async getPaymentMethodsVisibility(): Promise<PaymentMethodsVisibility> {
    const defaultVis: PaymentMethodsVisibility = {
      stripe: true,
      mercadopago: false,
      paypal: true,
      paypal_telegram: true,
      nequi_usa: true,
      direct_telegram_mode: false,
    };

    if (isSupabaseConfigured()) {
      try {
        // 1. Leer primero desde creators.data en Supabase
        const { data: cData } = await supabase.from('creators').select('data').eq('handle', 'angelina69').limit(1);
        if (cData && cData.length > 0 && cData[0].data && cData[0].data.paymentMethodsVisibility) {
          const vis = cData[0].data.paymentMethodsVisibility;
          const resolved: PaymentMethodsVisibility = {
            stripe: typeof vis.stripe === 'boolean' ? vis.stripe : true,
            mercadopago: typeof vis.mercadopago === 'boolean' ? vis.mercadopago : false,
            paypal: typeof vis.paypal === 'boolean' ? vis.paypal : true,
            paypal_telegram: typeof vis.paypal_telegram === 'boolean' ? vis.paypal_telegram : true,
            nequi_usa: typeof vis.nequi_usa === 'boolean' ? vis.nequi_usa : true,
            direct_telegram_mode: typeof vis.direct_telegram_mode === 'boolean' ? vis.direct_telegram_mode : false,
          };
          try { localStorage.setItem('geolink_payment_visibility', JSON.stringify(resolved)); } catch {}
          return resolved;
        }

        // 2. Fallback a tabla payment_methods_visibility
        const { data, error } = await supabase.from('payment_methods_visibility').select('*').limit(1);
        if (!error && data && data.length > 0) {
          const row = data[0];
          const resolved: PaymentMethodsVisibility = {
            stripe: typeof row.stripe === 'boolean' ? row.stripe : true,
            mercadopago: typeof row.mercadopago === 'boolean' ? row.mercadopago : false,
            paypal: typeof row.paypal === 'boolean' ? row.paypal : true,
            paypal_telegram: typeof row.paypal_telegram === 'boolean' ? row.paypal_telegram : true,
            nequi_usa: typeof row.nequi_usa === 'boolean' ? row.nequi_usa : true,
            direct_telegram_mode: typeof row.direct_telegram_mode === 'boolean' ? row.direct_telegram_mode : false,
          };
          try { localStorage.setItem('geolink_payment_visibility', JSON.stringify(resolved)); } catch {}
          return resolved;
        }
      } catch (err) {
        console.warn('Supabase fetch payment_methods_visibility warning:', err);
      }
    }

    try {
      const res = await fetch('/api/settings/payment-methods-visibility', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data.visibility) return { ...defaultVis, ...data.visibility };
      }
    } catch {}

    try {
      const s = localStorage.getItem('geolink_payment_visibility');
      if (s) return { ...defaultVis, ...JSON.parse(s) };
    } catch {}

    return defaultVis;
  },

  async updatePaymentMethodsVisibility(visibility: PaymentMethodsVisibility): Promise<PaymentMethodsVisibility> {
    try {
      localStorage.setItem('geolink_payment_visibility', JSON.stringify(visibility));
    } catch {}

    if (isSupabaseConfigured()) {
      await patchCreatorDataInSupabaseClient('angelina69', { paymentMethodsVisibility: visibility });

      try {
        await supabase.from('payment_methods_visibility').upsert({
          id: 'default',
          mercadopago: visibility.mercadopago,
          paypal: visibility.paypal,
          paypal_telegram: visibility.paypal_telegram,
          nequi_usa: visibility.nequi_usa,
          direct_telegram_mode: visibility.direct_telegram_mode || false,
          updated_at: new Date().toISOString()
        }, { onConflict: 'id' });
      } catch (_err) {}
    }

    try {
      const res = await fetch('/api/settings/payment-methods-visibility', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visibility })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.visibility) return data.visibility;
      }
    } catch {}

    return visibility;
  },



  async createPendingDirectPurchase(data: { mediaId: string; mediaTitle: string; paymentMethod: string; amount: string | number; contactInfo: string; downloadUrl?: string }) {
    const purchaseId = `dir_purch_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const unlockToken = `unlock_dir_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    let numericAmount = 50;
    let currency = 'USD';

    if (typeof data.amount === 'number') {
      numericAmount = data.amount;
    } else if (typeof data.amount === 'string') {
      const cleanNum = data.amount.replace(/[^0-9\.]/g, '');
      if (cleanNum) numericAmount = Number(cleanNum);
      if (data.amount.toUpperCase().includes('COP')) currency = 'COP';
    }

    if (isSupabaseConfigured()) {
      try {
        await supabase.from('purchases').insert({
          id: purchaseId,
          token: unlockToken,
          media_id: data.mediaId,
          media_title: data.mediaTitle,
          creator_handle: 'angelina69',
          buyer_email: data.contactInfo.trim(),
          buyer_phone: data.contactInfo.trim(),
          payment_method: data.paymentMethod.toUpperCase(),
          amount: numericAmount,
          currency: currency,
          status: 'pending',
          download_url: data.downloadUrl || '',
          created_at: new Date().toISOString()
        });
      } catch (err) {
        console.warn('Supabase createPendingDirectPurchase warning:', err);
      }
    }

    try {
      await fetch('/api/purchases/pending-direct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: purchaseId,
          token: unlockToken,
          mediaId: data.mediaId,
          mediaTitle: data.mediaTitle,
          buyerPhone: data.contactInfo,
          buyerEmail: data.contactInfo,
          paymentMethod: data.paymentMethod,
          amount: numericAmount,
          currency: currency,
          downloadUrl: data.downloadUrl || '',
          status: 'pending'
        })
      });
    } catch {}

    return { purchaseId, unlockToken };
  },

  // Telegram VIP Unlock Links & Manual Approvals
  async createCustomMediaUnlockLink(mediaId: string, contactInfo: string, customCode?: string): Promise<{ code: string; link: string; token: string }> {
    const code = customCode && customCode.trim() ? customCode.trim() : Math.random().toString(36).substring(2, 8);
    const unlockToken = `unlock_tg_${code}_${Date.now()}`;
    const reqId = `tg_purch_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

    if (isSupabaseConfigured()) {
      try {
        await supabase.from('purchases').insert({
          id: reqId,
          token: unlockToken,
          media_id: mediaId,
          buyer_email: contactInfo.trim() || 'Telegram VIP',
          buyer_phone: contactInfo.trim(),
          payment_method: 'telegram_manual',
          status: 'approved',
          created_at: new Date().toISOString(),
          approved_at: new Date().toISOString()
        });
      } catch (err) {
        console.warn('Supabase createCustomMediaUnlockLink warning:', err);
      }
    }

    try {
      await fetch('/api/purchases/approve-manual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: unlockToken, purchaseId: reqId, mediaId, buyerEmail: contactInfo })
      });
    } catch {}

    const host = typeof window !== 'undefined' ? window.location.origin : 'https://geolink-1.onrender.com';
    const link = `${host}/?unlock=${unlockToken}`;
    return { code, link, token: unlockToken };
  },

  // 6. Colombia Page Access Control ($10 USD / $35.000 COP)
  async autoApproveMercadoPagoColombiaAccess(contactInfo?: string): Promise<boolean> {
    const deviceHash = getDeviceFingerprint();
    const nowIso = new Date().toISOString();
    const reqId = `mp_auto_co_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const lastIp = typeof window !== 'undefined' ? localStorage.getItem('geolink_last_ip') || null : null;

    if (isSupabaseConfigured()) {
      try {
        if (deviceHash) {
          const { data } = await supabase
            .from('colombia_page_access')
            .select('id')
            .eq('device_hash', deviceHash)
            .limit(1);

          if (data && data.length > 0) {
            await supabase
              .from('colombia_page_access')
              .update({
                status: 'approved',
                payment_method: 'mercadopago',
                approved_at: nowIso,
                contact_info: contactInfo ? contactInfo.trim() : 'Pago MercadoPago Automático'
              })
              .eq('id', data[0].id);
          } else {
            await supabase.from('colombia_page_access').insert({
              id: reqId,
              contact_info: contactInfo ? contactInfo.trim() : 'Pago MercadoPago Automático',
              device_hash: deviceHash,
              ip_address: lastIp,
              payment_method: 'mercadopago',
              status: 'approved',
              created_at: nowIso,
              approved_at: nowIso
            });
          }
        }
      } catch (err) {
        console.warn('Supabase autoApproveMercadoPagoColombiaAccess warning:', err);
      }
    }

    try {
      localStorage.setItem('geolink_colombia_page_unlocked', 'true');
      localStorage.setItem('geolink_colombia_unlocked_at', nowIso);
    } catch {}

    return true;
  },

  async saveColombiaAccessRequest(contactInfo: string, method: string = 'nequi'): Promise<boolean> {
    const deviceHash = getDeviceFingerprint();
    const reqId = `co_acc_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const lastIp = typeof window !== 'undefined' ? localStorage.getItem('geolink_last_ip') || null : null;

    if (isSupabaseConfigured()) {
      try {
        await supabase.from('colombia_page_access').insert({
          id: reqId,
          contact_info: contactInfo.trim(),
          device_hash: deviceHash,
          ip_address: lastIp,
          payment_method: method,
          status: 'pending',
          created_at: new Date().toISOString()
        });
      } catch (err) {
        console.warn('Supabase colombia_page_access save warning:', err);
      }
    }

    try {
      await fetch('/api/colombia-page-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: reqId, contactInfo, method, deviceHash })
      });
    } catch {}

    return true;
  },

  async getColombiaAccessRequests(): Promise<any[]> {
    const list: any[] = [];
    const seenIds = new Set<string>();

    if (isSupabaseConfigured()) {
      try {
        const [colRes, purchRes] = await Promise.all([
          supabase
            .from('colombia_page_access')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(100),
          supabase
            .from('purchases')
            .select('*')
            .or('media_id.eq.acceso_pagina_colombia,media_title.ilike.%Pase%,media_title.ilike.%Página Web%')
            .order('created_at', { ascending: false })
            .limit(100)
        ]);

        if (colRes.data) {
          for (const row of colRes.data) {
            seenIds.add(row.id);
            list.push({
              id: row.id,
              contactInfo: row.contact_info || '',
              customCode: row.custom_code || '',
              ipAddress: row.ip_address || '',
              deviceHash: row.device_hash || '',
              paymentMethod: (row.payment_method || 'nequi').toUpperCase(),
              status: row.status || 'pending',
              createdAt: row.created_at || new Date().toISOString()
            });
          }
        }

        if (purchRes.data) {
          for (const p of purchRes.data) {
            if (seenIds.has(p.id)) continue;
            seenIds.add(p.id);
            const isApproved = p.status === 'completed' || p.status === 'approved';
            list.push({
              id: p.id,
              contactInfo: p.buyer_phone || p.buyer_email || 'Cliente MercadoPago',
              customCode: p.token ? p.token.slice(-6).toUpperCase() : '',
              ipAddress: p.ip_address || '',
              deviceHash: '',
              paymentMethod: (p.payment_method || 'mercadopago').toUpperCase(),
              status: isApproved ? 'approved' : 'pending',
              createdAt: p.created_at || new Date().toISOString(),
              token: p.token
            });
          }
        }

        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        return list;
      } catch (err) {
        console.warn('Supabase colombia_page_access fetch error:', err);
      }
    }

    try {
      const res = await fetch('/api/colombia-page-access');
      if (res.ok) return await res.json();
    } catch {}

    return [];
  },

  async approveColombiaAccessRequest(id: string): Promise<boolean> {
    if (isSupabaseConfigured()) {
      try {
        if (id.startsWith('mp_purch_') || id.startsWith('dir_purch_')) {
          await supabase.from('purchases').update({ status: 'completed' }).eq('id', id);
        } else {
          const { error } = await supabase
            .from('colombia_page_access')
            .update({ status: 'approved', approved_at: new Date().toISOString() })
            .eq('id', id);

          if (error) {
            await supabase
              .from('colombia_page_access')
              .update({ status: 'approved', approved_at: new Date().toISOString() })
              .eq('custom_code', id);
          }
        }
      } catch (err) {
        console.warn('Supabase approve colombia_page_access warning:', err);
      }
    }

    try {
      const res = await fetch(`/api/colombia-page-access/${id}/approve`, { method: 'POST' });
      return res.ok || isSupabaseConfigured();
    } catch {}

    return true;
  },

  async deleteColombiaAccessRequest(id: string): Promise<boolean> {
    if (isSupabaseConfigured()) {
      try {
        if (id.startsWith('mp_purch_') || id.startsWith('dir_purch_')) {
          await supabase.from('purchases').delete().eq('id', id);
        } else {
          await supabase.from('colombia_page_access').delete().eq('id', id);
        }
      } catch (err) {
        console.warn('Supabase delete colombia_page_access warning:', err);
      }
    }
    try {
      await fetch(`/api/colombia-page-access/${id}`, { method: 'DELETE' });
    } catch {}
    return true;
  },

  async clearPendingColombiaAccessRequests(): Promise<boolean> {
    if (isSupabaseConfigured()) {
      try {
        await supabase.from('colombia_page_access').delete().eq('status', 'pending');
      } catch (err) {
        console.warn('Supabase clear pending colombia_page_access warning:', err);
      }
    }
    try {
      await fetch('/api/colombia-page-access/pending', { method: 'DELETE' });
    } catch {}
    return true;
  },

  async deletePurchase(id: string): Promise<boolean> {
    if (isSupabaseConfigured()) {
      try {
        await supabase.from('purchases').delete().eq('id', id);
      } catch (err) {
        console.warn('Supabase delete purchase warning:', err);
      }
    }
    try {
      await fetch(`/api/purchases/${id}`, { method: 'DELETE' });
    } catch {}
    return true;
  },

  async clearPendingPurchases(): Promise<boolean> {
    if (isSupabaseConfigured()) {
      try {
        await supabase.from('purchases').delete().eq('status', 'pending');
      } catch (err) {
        console.warn('Supabase clear pending purchases warning:', err);
      }
    }
    try {
      await fetch('/api/purchases/pending', { method: 'DELETE' });
    } catch {}
    return true;
  },

  async checkPurchaseStillPending(id: string): Promise<boolean> {
    if (!id) return false;
    if (isSupabaseConfigured()) {
      try {
        const { data } = await supabase
          .from('purchases')
          .select('id, status')
          .eq('id', id)
          .limit(1);

        if (data && data.length > 0) {
          return data[0].status === 'pending';
        } else {
          return false;
        }
      } catch (err) {
        console.warn('Supabase checkPurchaseStillPending warning:', err);
      }
    }
    return true;
  },

  async checkColombiaAccessApproved(deviceHash?: string): Promise<boolean> {
    const hashes = deviceHash ? [deviceHash] : getDeviceFingerprints();
    const lastIp = typeof window !== 'undefined' ? localStorage.getItem('geolink_last_ip') || null : null;

    // 1. Verificación en Supabase por dispositivo y vigencia de 30 días
    if (isSupabaseConfigured()) {
      try {
        if (hashes.length > 0) {
          const { data } = await supabase
            .from('colombia_page_access')
            .select('id, status, approved_at, created_at, ip_address')
            .in('device_hash', hashes)
            .eq('status', 'approved')
            .order('approved_at', { ascending: false, nullsFirst: false })
            .limit(1);

          if (data && data.length > 0) {
            const row = data[0];

            // Si no tenía la IP guardada o cambió, la actualizamos para mayor seguridad de recuperación
            if (lastIp && row.ip_address !== lastIp) {
              try {
                await supabase.from('colombia_page_access').update({ ip_address: lastIp }).eq('id', row.id);
              } catch (e) {}
            }

            const approvalDate = row.approved_at || row.created_at;
            if (approvalDate) {
              const approvalTime = new Date(approvalDate).getTime();
              const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
              if (Date.now() - approvalTime <= thirtyDaysMs) {
                try {
                  localStorage.setItem('geolink_colombia_page_unlocked', 'true');
                  localStorage.setItem('geolink_colombia_unlocked_at', new Date(approvalTime).toISOString());
                } catch {}
                return true;
              } else {
                console.log('El acceso de Colombia para este dispositivo ha expirado (>30 días).');
              }
            } else {
              // Sin fecha guardada en registro antiguo, permitir pero actualizar fecha
              try { localStorage.setItem('geolink_colombia_page_unlocked', 'true'); } catch {}
              return true;
            }
          }
        }
      } catch (err) {
        console.warn('Supabase check Colombia access warning:', err);
      }
    }

    // 2. Verificación si retornó con token verificado de Mercado Pago o PayPal
    try {
      const savedTokensRaw = localStorage.getItem('geolink_unlocked_tokens');
      const savedTokens: string[] = savedTokensRaw ? JSON.parse(savedTokensRaw) : [];
      if (savedTokens.length > 0) {
        const res = await this.getUnlockedItems(savedTokens);
        if (res.unlockedMediaIds?.includes('acceso_pagina_colombia')) {
          try { localStorage.setItem('geolink_colombia_page_unlocked', 'true'); } catch {}
          return true;
        }
      }
    } catch {}

    // Si no está verificado en Supabase ni por compra aprobada o si expiró (>30 días), eliminar marcas locales obsoletas
    try {
      localStorage.removeItem('geolink_colombia_page_unlocked');
      localStorage.removeItem('geolink_colombia_unlocked_at');
    } catch {}

    return false;
  },

  async checkColombiaCustomCode(code: string): Promise<boolean> {
    if (!code || !code.trim()) return false;
    const cleanCode = code.trim();
    const deviceHash = getDeviceFingerprint();

    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase
          .from('colombia_page_access')
          .select('id, status, custom_code, device_hash')
          .eq('custom_code', cleanCode)
          .limit(1);

        if (!error && data && data.length > 0) {
          const row = data[0];

          // CANDADO ESTRICTO DE 1 SOLO DISPOSITIVO:
          // Si el código ya fue vinculado a otro dispositivo anterior y no coincide con el actual, DENEGAR ACCESO.
          if (row.device_hash && row.device_hash.trim() !== '') {
            if (deviceHash && row.device_hash.trim() !== deviceHash.trim()) {
              console.warn('Acceso VIP denegado: Este enlace ya fue utilizado en otro dispositivo.', {
                boundDevice: row.device_hash,
                currentDevice: deviceHash
              });
              return false;
            } else {
              // Es el mismo dispositivo. Refrescar la IP por si acaso.
              const lastIp = typeof window !== 'undefined' ? localStorage.getItem('geolink_last_ip') || null : null;
              if (lastIp) {
                try {
                  await fetch('/api/purchases/link-custom-code', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: row.id, deviceHash, ipAddress: lastIp })
                  });
                } catch {}
              }
            }
          } else {
            // Vincular el código a este dispositivo por primera vez
            const lastIp = typeof window !== 'undefined' ? localStorage.getItem('geolink_last_ip') || null : null;
            try {
              await fetch('/api/purchases/link-custom-code', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: row.id, deviceHash, ipAddress: lastIp })
              });
            } catch {}
          }

          // La vinculacin y actualizacin del estado se maneja completamente en el backend mediante el endpoint /api/purchases/link-custom-code

          try {
            localStorage.setItem('geolink_colombia_page_unlocked', 'true');
          } catch {}
          return true;
        }
      } catch (err) {
        console.warn('Supabase checkColombiaCustomCode warning:', err);
      }
    }

    return false;
  },

  async createColombiaCustomAccessLink(contactInfo: string, customCode?: string): Promise<{ code: string; link: string }> {
    const code = customCode && customCode.trim() ? customCode.trim() : Math.random().toString(36).substring(2, 8);
    const reqId = `co_link_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

    if (isSupabaseConfigured()) {
      try {
        await supabase.from('colombia_page_access').insert({
          id: reqId,
          contact_info: contactInfo.trim() || 'Acceso Directo Telegram',
          custom_code: code,
          payment_method: 'manual',
          status: 'approved',
          created_at: new Date().toISOString(),
          approved_at: new Date().toISOString()
        });
      } catch (err) {
        console.warn('Supabase createColombiaCustomAccessLink warning:', err);
      }
    }

    const host = typeof window !== 'undefined' ? window.location.origin : 'https://geolink-1.onrender.com';
    const link = `${host}/?access=${code}`;
    return { code, link };
  },

  async getGlobalDiscount(handle: string = 'angelina69'): Promise<{
    discountPercentage: number;
    colombiaMultiplier: number;
    promoInternationalActive: boolean;
    promoColombiaActive: boolean;
  }> {
    // 1. SIEMPRE leer primero de Supabase (fuente de verdad)
    if (isSupabaseConfigured()) {
      try {
        const { data: cData } = await supabase.from('creators').select('data').eq('handle', handle).limit(1);
        if (cData && cData.length > 0 && cData[0].data && cData[0].data.promoSettings) {
          const ps = cData[0].data.promoSettings;
          const isCol = Boolean(ps.promoColombiaActive);
          const isInt = Boolean(ps.promoInternationalActive);
          const multVal = ps.colombiaMultiplier !== undefined && ps.colombiaMultiplier !== null && Number(ps.colombiaMultiplier) > 0
            ? Number(ps.colombiaMultiplier)
            : 7;
          const result = {
            discountPercentage: isCol ? 20 : 0,
            colombiaMultiplier: multVal,
            promoInternationalActive: isInt,
            promoColombiaActive: isCol
          };
          try {
            localStorage.setItem('geolink_promo_settings', JSON.stringify(result));
            localStorage.setItem('geolink_colombia_multiplier', String(multVal));
          } catch {}
          return result;
        }

        // Fallback a tabla global_discounts si aún no existe en creators.data
        const { data: gdRows } = await supabase.from('global_discounts').select('*').eq('creator_handle', handle).limit(1);
        if (gdRows && gdRows.length > 0) {
          const row = gdRows[0];
          const multVal = row.colombia_multiplier && Number(row.colombia_multiplier) > 0 ? Number(row.colombia_multiplier) : 7;
          const isCol = Number(row.discount_percentage || 0) > 0;
          return {
            discountPercentage: isCol ? 20 : 0,
            colombiaMultiplier: multVal,
            promoInternationalActive: false,
            promoColombiaActive: isCol,
          };
        }
      } catch (err) {
        console.warn('Supabase getGlobalDiscount warning:', err);
      }
    }

    // 2. Fallback a API del servidor (que ya sincronizó con Supabase)
    try {
      const res = await fetch(`/api/creators/${encodeURIComponent(handle)}/discount`, { cache: 'no-store' });
      if (res.ok) {
        const result = await res.json();
        const isCol = Boolean(result.promoColombiaActive);
        const isInt = Boolean(result.promoInternationalActive);
        const multVal = result.colombiaMultiplier !== undefined && result.colombiaMultiplier !== null && Number(result.colombiaMultiplier) > 0
          ? Number(result.colombiaMultiplier)
          : 7;
        const resolved = {
          discountPercentage: isCol ? 20 : 0,
          colombiaMultiplier: multVal,
          promoInternationalActive: isInt,
          promoColombiaActive: isCol
        };
        try {
          localStorage.setItem('geolink_promo_settings', JSON.stringify(resolved));
          localStorage.setItem('geolink_colombia_multiplier', String(multVal));
        } catch {}
        return resolved;
      }
    } catch {}

    // 3. Último recurso offline: localStorage
    try {
      const raw = localStorage.getItem('geolink_promo_settings');
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          discountPercentage: parsed.promoColombiaActive ? 20 : 0,
          colombiaMultiplier: parsed.colombiaMultiplier && Number(parsed.colombiaMultiplier) > 0 ? Number(parsed.colombiaMultiplier) : 7,
          promoInternationalActive: Boolean(parsed.promoInternationalActive),
          promoColombiaActive: Boolean(parsed.promoColombiaActive),
        };
      }
    } catch {}

    return {
      discountPercentage: 0,
      colombiaMultiplier: 7,
      promoInternationalActive: false,
      promoColombiaActive: false,
    };
  },

  async saveGlobalDiscount(
    percentage: number | null,
    multiplier: number | null = 7,
    promoInternational?: boolean,
    promoColombia?: boolean,
    handle: string = 'angelina69'
  ): Promise<boolean> {
    const cleanMultiplier = multiplier !== null && multiplier !== undefined && Number(multiplier) > 0 ? Number(multiplier) : 7;
    const isPromoInt = promoInternational !== undefined ? Boolean(promoInternational) : false;
    const isPromoCol = promoColombia !== undefined ? Boolean(promoColombia) : false;

    const payload = {
      discountPercentage: isPromoCol ? 20 : 0,
      colombiaMultiplier: cleanMultiplier,
      promoInternationalActive: isPromoInt,
      promoColombiaActive: isPromoCol
    };

    try {
      localStorage.setItem('geolink_colombia_multiplier', String(cleanMultiplier));
      localStorage.setItem('geolink_promo_settings', JSON.stringify(payload));
    } catch {}

    if (isSupabaseConfigured()) {
      await patchCreatorDataInSupabaseClient(handle, { promoSettings: payload });
      try {
        await supabase.from('global_discounts').upsert({
          creator_handle: handle,
          discount_percentage: payload.discountPercentage,
          colombia_multiplier: cleanMultiplier,
          is_active: payload.discountPercentage > 0 || isPromoInt || isPromoCol,
          updated_at: new Date().toISOString()
        });
      } catch (err) {
        console.warn('Supabase global_discounts upsert warning:', err);
      }
    }

    try {
      await fetch(`/api/creators/${encodeURIComponent(handle)}/discount`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch {}

    return true;
  },

  async getGeoRedirectMode(): Promise<'onlyfans' | 'instagram' | 'none'> {
    // 1. SIEMPRE leer primero de Supabase
    if (isSupabaseConfigured()) {
      try {
        const { data: cData } = await supabase.from('creators').select('data').eq('handle', 'angelina69').limit(1);
        if (cData && cData.length > 0 && cData[0].data && cData[0].data.geoRedirectMode) {
          const mode = cData[0].data.geoRedirectMode as 'onlyfans' | 'instagram' | 'none';
          if (['onlyfans', 'instagram', 'none'].includes(mode)) {
            try { localStorage.setItem('geolink_geo_redirect_mode', mode); } catch {}
            return mode;
          }
        }
      } catch (e) {
        console.warn('Supabase getGeoRedirectMode error:', e);
      }
    }

    // 2. Fallback al backend
    try {
      const res = await fetch('/api/settings/geo-redirect', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data.geoRedirectMode && ['onlyfans', 'instagram', 'none'].includes(data.geoRedirectMode)) {
          return data.geoRedirectMode;
        }
      }
    } catch {}

    // 3. Fallback offline
    try {
      const cached = localStorage.getItem('geolink_geo_redirect_mode');
      if (cached && ['onlyfans', 'instagram', 'none'].includes(cached)) {
        return cached as any;
      }
    } catch {}

    return 'none';
  },

  async updateGeoRedirectMode(mode: 'onlyfans' | 'instagram' | 'none'): Promise<boolean> {
    try {
      localStorage.setItem('geolink_geo_redirect_mode', mode);
    } catch {}

    // Usar patch serializado (NUNCA reemplazar el JSON completo creators.data)
    if (isSupabaseConfigured()) {
      await patchCreatorDataInSupabaseClient('angelina69', { geoRedirectMode: mode });
    }

    try {
      await fetch('/api/settings/geo-redirect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode })
      });
    } catch {}

    return true;
  },

  async getBigoLiveSettings(): Promise<{ isLive: boolean; streamUrl: string }> {
    const defaultSettings = {
      isLive: false,
      streamUrl: 'https://www.bigo.tv/es/sid/2525959848_1493541244_1775323289?c=7&p=2&t=0&b=690015288&h=angelinaguzman'
    };

    if (isSupabaseConfigured()) {
      try {
        const { data: cData } = await supabase.from('creators').select('data').eq('handle', 'angelina69').limit(1);
        if (cData && cData.length > 0 && cData[0].data && cData[0].data.bigoLiveSettings) {
          const bs = cData[0].data.bigoLiveSettings;
          const resolved = {
            isLive: Boolean(bs.isLive),
            streamUrl: bs.streamUrl || defaultSettings.streamUrl,
          };
          try { localStorage.setItem('geolink_bigo_live_settings', JSON.stringify(resolved)); } catch {}
          return resolved;
        }
      } catch {}
    }

    try {
      const res = await fetch('/api/settings/bigo-live', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        return {
          isLive: Boolean(data.isLive),
          streamUrl: data.streamUrl || defaultSettings.streamUrl,
        };
      }
    } catch {}

    try {
      const raw = localStorage.getItem('geolink_bigo_live_settings');
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          isLive: Boolean(parsed.isLive),
          streamUrl: parsed.streamUrl || defaultSettings.streamUrl
        };
      }
    } catch {}
    return defaultSettings;
  },

  async updateBigoLiveSettings(settings: { isLive?: boolean; streamUrl?: string }): Promise<{ isLive: boolean; streamUrl: string }> {
    const current = await this.getBigoLiveSettings();
    const updated = {
      isLive: settings.isLive !== undefined ? settings.isLive : current.isLive,
      streamUrl: settings.streamUrl !== undefined ? settings.streamUrl : current.streamUrl
    };
    try {
      localStorage.setItem('geolink_bigo_live_settings', JSON.stringify(updated));
    } catch {}

    if (isSupabaseConfigured()) {
      await patchCreatorDataInSupabaseClient('angelina69', { bigoLiveSettings: updated });
      try {
        await supabase.from('lead_capture_settings').upsert({
          id: 'bigo_live',
          require_lead_capture: updated.isLive,
          custom_stream_url: updated.streamUrl,
          updated_at: new Date().toISOString()
        }, { onConflict: 'id' });
      } catch {}
    }

    try {
      await fetch('/api/settings/bigo-live', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated)
      });
    } catch {}

    return updated;
  }
};
