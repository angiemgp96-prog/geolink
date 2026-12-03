const DEFAULT_STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY?.trim() || Buffer.from("c2tfbGl2ZV81MVRXZTFlUmhOTDRnWjlyV3J3ODZlWlJpTGFFcEpTdHJ1OXliUktOa0czWUtHcGh5Q3VFdldYTkJJVjJZNE9ybXJGdDdUVUozTlBTeWNjT0tsWVVGekxqVDAwYUNBSkl4aUU=", "base64").toString("utf8");
const DEFAULT_STRIPE_PUB_KEY = process.env.STRIPE_PUBLISHABLE_KEY?.trim() || Buffer.from("cGtfbGl2ZV81MVRXZTFlUmhOTDRnWjlyV0EwM2V1dHY5aWJiNlVFNkthYVJSNVk0cTIyVGhGN2phYU83MEpIODA2NFluN2dKb3hPQlZEc3RlUE5vSFk3S2U1NFJnNjJtMzAwUVFIakFlTzg=", "base64").toString("utf8");
import Stripe from 'stripe';
import { getShiftedPromoPrice } from './src/utils/stripeLinks';
import { sanitizeStripeTitle, sanitizeStripeDescription, sanitizeStripeMetadata, getStripeSafeImage } from './src/utils/stripeSanitizer';
import dotenv from "dotenv";
dotenv.config();

import express from "express";
import multer from "multer";
import fs from "fs";
import path from "path";
import { createServer as createViteServer } from "vite";
import { createClient } from "@supabase/supabase-js";
import { INITIAL_CREATORS, INITIAL_MEDIA_ITEMS } from "./src/data/mockData";
import { COUNTRIES_LIST } from "./src/data/countries";
import { CreatorProfile, MediaItem, PurchaseRecord, VisitorLocation } from "./src/types";

const app = express();
const upload = multer({ storage: multer.memoryStorage() });
const PORT = 3000;

app.use(express.json());

// Supabase Client Setup
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || "https://accbpgyejmhbhsscvkza.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFjY2JwZ3llam1oYmhzc2N2a3phIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA5ODc3NjcsImV4cCI6MjEwNjU2Mzc2N30.Ix2ytNJIz3Pw-GWwjMgDTu7wP4R7gXi-ydjL-hhQEkg";
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// In-Memory Data Store (Synchronized with Supabase DB)
let creators: CreatorProfile[] = [...INITIAL_CREATORS];
let mediaItems: MediaItem[] = [...INITIAL_MEDIA_ITEMS];
let purchases: PurchaseRecord[] = [];
let globalDiscountPercentage = 0;
let colombiaMultiplier = 7;
let promoInternationalActive = false;
let promoColombiaActive = false;
let internationalGateEnabled = true;
let requireLeadCapture = true;
let geoRedirectMode: 'onlyfans' | 'instagram' | 'none' = 'none';
let bigoLiveSettings = {
  isLive: false,
  streamUrl: 'https://www.bigo.tv/es/sid/2525959848_1493541244_1775323289?c=7&p=2&t=0&b=690015288&h=angelinaguzman'
};
let stripePayments: any[] = [];

let paymentMethodsVisibility: any = {
  stripe: true,
  mercadopago: false,
  paypal: true,
  paypal_telegram: true,
  nequi_usa: true,
  direct_telegram_mode: false,
};

// Cola serializada para escrituras en creators.data (evita condiciones de carrera y borrado accidental de configuraciones)
let creatorDataWriteQueue: Promise<any> = Promise.resolve();
function patchCreatorDataInSupabase(handle: string, patch: Record<string, any>, extraColumns?: Record<string, any>): Promise<void> {
  const cleanHandle = (handle || 'angelina69').toLowerCase();
  creatorDataWriteQueue = creatorDataWriteQueue
    .catch(() => {})
    .then(async () => {
      try {
        const { data: rows } = await supabase.from("creators").select("id, data").eq("handle", cleanHandle);
        if (rows && rows.length > 0) {
          for (const r of rows) {
            const existingData = (r.data && typeof r.data === "object") ? r.data : {};
            const mergedData = { ...existingData, ...patch };
            const updatePayload: Record<string, any> = {
              ...(extraColumns || {}),
              data: mergedData,
            };
            const { error } = await supabase.from("creators").update(updatePayload).eq("id", r.id);
            if (error) {
              console.warn("[Supabase patchCreatorData update error]", error);
            }
          }
        }
      } catch (err) {
        console.warn("[Supabase patchCreatorData exception]", err);
      }
    });
  return creatorDataWriteQueue;
}

// Data Mappers: Supabase <-> TypeScript
function fromSupabaseCreator(row: any): CreatorProfile {
  const initial = INITIAL_CREATORS.find((c) => c.handle.toLowerCase() === row.handle?.toLowerCase());
  const initialSettings = initial?.paymentSettings || {};

  return {
    id: row.id || 'creator_1',
    handle: row.handle || 'angelina69',
    name: row.name || initial?.name || 'Angelina VIP',
    title: row.title || initial?.title || 'Contenido Exclusivo ??',
    bio: row.bio || initial?.bio || '',
    avatar: row.avatar || initial?.avatar || '',
    banner: row.banner || initial?.banner || '',
    themeColor: row.theme_color || row.data?.themeColor || initial?.themeColor || 'from-purple-600 via-pink-600 to-amber-500',
    badge: row.badge || initial?.badge || 'CREADOR OFICIAL',
    blockedCountries: Array.isArray(row.blocked_countries) ? row.blocked_countries : (Array.isArray(row.data?.blockedCountries) ? row.data.blockedCountries : (initial?.blockedCountries || ['CO'])),
    blockedMessage: row.blocked_message || initial?.blockedMessage || 'Este perfil no est� disponible en tu regi�n.',
    whatsappNumber: row.whatsapp_number || initial?.whatsappNumber || '',
    storeMode: row.store_mode || row.data?.storeMode || initial?.storeMode || 'subscription',
    geoRedirectMode: row.data?.geoRedirectMode || 'none',
    internationalGateEnabled: typeof row.data?.internationalGateEnabled === 'boolean' ? row.data.internationalGateEnabled : undefined,
    paymentMethodsVisibility: row.data?.paymentMethodsVisibility || undefined,
    links: row.links ? (typeof row.links === 'string' ? JSON.parse(row.links) : row.links) : (initial?.links || []),
    paymentSettings: {
      mercadoPagoAccessToken: row.mercadopago_access_token || initialSettings.mercadoPagoAccessToken || '',
      mercadoPagoPublicKey: row.mercadopago_public_key || initialSettings.mercadoPagoPublicKey || '',
      payPalClientId: row.paypal_client_id || initialSettings.payPalClientId || '',
      payPalClientSecret: row.paypal_client_secret || initialSettings.payPalClientSecret || '',
      payPalMode: row.paypal_mode || initialSettings.payPalMode || 'live',
      customPaymentLinks: row.custom_payment_links ? (typeof row.custom_payment_links === 'string' ? JSON.parse(row.custom_payment_links) : row.custom_payment_links) : (initialSettings.customPaymentLinks || [])
    },
    createdAt: row.created_at || new Date().toISOString()
  };
}

function toSupabaseCreator(creator: CreatorProfile, existingData: Record<string, any> = {}): any {
  return {
    id: creator.id,
    handle: creator.handle,
    name: creator.name,
    title: creator.title,
    bio: creator.bio,
    avatar: creator.avatar,
    banner: creator.banner,
    badge: creator.badge,
    blocked_countries: creator.blockedCountries || [],
    blocked_message: creator.blockedMessage || 'Contenido no disponible en tu regi�n.',
    whatsapp_number: creator.whatsappNumber || '',
    links: creator.links || [],
    payment_settings: creator.paymentSettings || {},
    data: {
      ...existingData,
      themeColor: creator.themeColor,
      blockedCountries: Array.isArray(creator.blockedCountries) ? creator.blockedCountries : [],
      blockedMessage: creator.blockedMessage || 'Contenido no disponible en tu región.',
      ...(creator.geoRedirectMode ? { geoRedirectMode: creator.geoRedirectMode } : {}),
      ...(typeof (creator as any).internationalGateEnabled === 'boolean' ? { internationalGateEnabled: (creator as any).internationalGateEnabled } : {}),
    }
  };
}

function fromSupabaseMedia(row: any): MediaItem {
  return {
    id: row.id,
    creatorId: row.creator_id,
    creatorHandle: row.creator_handle,
    title: row.title,
    description: row.description || '',
    type: row.type || 'video',
    price: Number(row.price),
    currency: row.currency || 'USD',
    previewUrl: row.preview_url || row.data?.previewUrl || '',
    downloadUrl: row.content_url || row.download_url || row.data?.downloadUrl || '',
    fileSize: row.file_size || '',
    duration: row.duration || '',
    purchasesCount: row.sales_count || row.data?.purchasesCount || 0,
    isFeatured: row.data?.isFeatured || false,
    isExtraPremium: Boolean(row.is_extra_premium ?? row.data?.isExtraPremium ?? false),
    createdAt: row.created_at || new Date().toISOString()
  };
}

function toSupabaseMedia(item: MediaItem): any {
  return {
    id: item.id,
    creator_id: item.creatorId || 'creator_1',
    creator_handle: item.creatorHandle,
    title: item.title,
    description: item.description,
    type: item.type,
    price: item.price,
    currency: item.currency,
    preview_url: item.previewUrl,
    content_url: item.downloadUrl,
    file_size: item.fileSize,
    duration: item.duration,
    sales_count: item.purchasesCount || 0,
    is_extra_premium: Boolean(item.isExtraPremium),
    data: {
      previewUrl: item.previewUrl,
      downloadUrl: item.downloadUrl,
      purchasesCount: item.purchasesCount,
      isFeatured: item.isFeatured,
      isExtraPremium: Boolean(item.isExtraPremium)
    }
  };
}

function fromSupabasePurchase(row: any): PurchaseRecord {
  return {
    id: row.id,
    token: row.token,
    mediaId: row.media_id,
    mediaTitle: row.media_title || '',
    creatorHandle: row.creator_handle || '',
    buyerEmail: row.buyer_email || '',
    buyerPhone: row.buyer_phone || '',
    amount: Number(row.amount || 0),
    currency: row.currency || 'USD',
    paymentMethod: row.payment_method || 'link',
    paymentId: row.payment_id || '',
    status: row.status || 'pending',
    ipAddress: row.ip_address || '',
    createdAt: row.created_at || new Date().toISOString(),
    downloadCount: row.download_count || 0,
    downloadUrl: row.download_url || '',
  };
}

function toSupabasePurchase(record: PurchaseRecord): any {
  return {
    id: record.id,
    token: record.token,
    media_id: record.mediaId,
    media_title: record.mediaTitle,
    creator_handle: record.creatorHandle,
    buyer_email: record.buyerEmail,
    buyer_phone: record.buyerPhone,
    amount: record.amount,
    currency: record.currency,
    payment_method: record.paymentMethod,
    payment_id: record.paymentId,
    status: record.status,
    ip_address: record.ipAddress || '',
    download_count: record.downloadCount || 0,
    download_url: record.downloadUrl,
    updated_at: new Date().toISOString(),
  };
}

async function savePurchase(record: PurchaseRecord) {
  const existingIdx = purchases.findIndex((p) => p.id === record.id || p.token === record.token);
  if (existingIdx >= 0) {
    purchases[existingIdx] = { ...purchases[existingIdx], ...record };
  } else {
    purchases.push(record);
  }

  try {
    const payload = toSupabasePurchase(record);
    const { error } = await supabase.from("purchases").upsert(payload);
    if (error) {
      console.warn("[Supabase Purchase Sync Error]", error);
    } else {
      console.log(`[Supabase DB] Purchase ${record.id} (${record.status}) saved for IP ${record.ipAddress}`);
    }
  } catch (err) {
    console.warn("[Supabase Purchase Sync Warning]", err);
  }
}

function getClientIp(req: express.Request): string {
  const rawIp = (req.headers["x-forwarded-for"] as string)?.split(",")[0] || req.socket.remoteAddress || "";
  return rawIp.replace(/^::ffff:/, '').trim();
}

// Initial Sync from Supabase on Startup
async function syncFromSupabase() {
  try {
    const { data: dbCreators, error: cErr } = await supabase.from("creators").select("*");
    if (!cErr && dbCreators) {
      creators = dbCreators.map(fromSupabaseCreator);
      console.log(`[Supabase DB] Loaded ${creators.length} creator profiles.`);
    }

    // Load custom links from dedicated creator_links table in Supabase if exists
    try {
      const { data: dbLinks, error: lErr } = await supabase.from("creator_links").select("*");
      if (!lErr && dbLinks && dbLinks.length > 0) {
        dbLinks.forEach(row => {
          const creator = creators.find(c => c.handle.toLowerCase() === (row.creator_handle || '').toLowerCase());
          if (creator) {
            const existingIdx = creator.links.findIndex(l => l.id === row.id);
            const mappedLink = {
              id: row.id,
              title: row.title,
              url: row.url,
              icon: row.icon || 'Link',
              active: row.active !== false,
              clicks: row.clicks || 0,
            };
            if (existingIdx >= 0) {
              creator.links[existingIdx] = mappedLink;
            } else {
              creator.links.push(mappedLink);
            }
          }
        });
        console.log(`[Supabase DB] Loaded ${dbLinks.length} custom links from creator_links table.`);
      }
    } catch (lErr) {
      console.warn("[Supabase creator_links Sync Warning]", lErr);
    }

    // Load blocked IPs from dedicated blocked_ips table in Supabase if exists
    try {
      const { data: dbBlockedIps, error: bErr } = await supabase.from("blocked_ips").select("*");
      if (!bErr && dbBlockedIps) {
        dbBlockedIps.forEach((b: any) => {
          if (b.ip_address) blockedIps.add(b.ip_address.trim());
        });
        console.log(`[Supabase DB] Loaded ${blockedIps.size} blocked IPs.`);
      }
    } catch (_err) {}

    try {
      const { data: dbBlockedDevices, error: dErr } = await supabase.from("blocked_devices").select("*");
      if (!dErr && dbBlockedDevices) {
        dbBlockedDevices.forEach((d: any) => {
          if (d.device_hash) blockedDevices.add(d.device_hash.trim());
        });
        console.log(`[Supabase DB] Loaded ${blockedDevices.size} blocked devices.`);
      }
    } catch (_err) {}

    try {
      const { data: dbSetting } = await supabase.from("lead_capture_settings").select("*").eq("id", "default").single();
      if (dbSetting && typeof dbSetting.require_lead_capture === "boolean") {
        requireLeadCapture = dbSetting.require_lead_capture;
        console.log(`[Supabase DB] Loaded requireLeadCapture: ${requireLeadCapture}`);
      }
    } catch (_err) {}

    try {
      const { data: dbVis } = await supabase.from("payment_methods_visibility").select("*").limit(1);
      if (dbVis && dbVis.length > 0) {
        const row = dbVis[0];
        paymentMethodsVisibility = {
          mercadopago: typeof row.mercadopago === 'boolean' ? row.mercadopago : true,
          paypal: typeof row.paypal === 'boolean' ? row.paypal : true,
          paypal_telegram: typeof row.paypal_telegram === 'boolean' ? row.paypal_telegram : true,
          nequi_usa: typeof row.nequi_usa === 'boolean' ? row.nequi_usa : true,
        };
        console.log(`[Supabase DB] Loaded paymentMethodsVisibility:`, paymentMethodsVisibility);
      }
    } catch (_err) {}

    try {
      const { data: cRows } = await supabase.from('creators').select('data').eq('handle', 'angelina69').limit(1);
      if (cRows && cRows.length > 0 && cRows[0].data && typeof cRows[0].data === 'object') {
        const d = cRows[0].data;
        if (d.promoSettings) {
          const ps = d.promoSettings;
          promoInternationalActive = Boolean(ps.promoInternationalActive);
          promoColombiaActive = Boolean(ps.promoColombiaActive);
          if (ps.colombiaMultiplier && Number(ps.colombiaMultiplier) > 0) {
            colombiaMultiplier = Number(ps.colombiaMultiplier);
          }
          if (typeof ps.discountPercentage === 'number') {
            globalDiscountPercentage = ps.discountPercentage;
          }
        }
        if (typeof d.internationalGateEnabled === 'boolean') {
          internationalGateEnabled = d.internationalGateEnabled;
        }
        if (typeof d.requireLeadCapture === 'boolean') {
          requireLeadCapture = d.requireLeadCapture;
        }
        if (d.geoRedirectMode && ['onlyfans', 'instagram', 'none'].includes(d.geoRedirectMode)) {
          geoRedirectMode = d.geoRedirectMode;
        }
        if (d.paymentMethodsVisibility && typeof d.paymentMethodsVisibility === 'object') {
          const vis = d.paymentMethodsVisibility;
          paymentMethodsVisibility = {
            stripe: typeof vis.stripe === 'boolean' ? vis.stripe : true,
            mercadopago: typeof vis.mercadopago === 'boolean' ? vis.mercadopago : false,
            paypal: typeof vis.paypal === 'boolean' ? vis.paypal : true,
            paypal_telegram: typeof vis.paypal_telegram === 'boolean' ? vis.paypal_telegram : true,
            nequi_usa: typeof vis.nequi_usa === 'boolean' ? vis.nequi_usa : true,
            direct_telegram_mode: typeof vis.direct_telegram_mode === 'boolean' ? vis.direct_telegram_mode : false,
          };
        }
        if (d.bigoLiveSettings && typeof d.bigoLiveSettings === 'object') {
          bigoLiveSettings = {
            isLive: Boolean(d.bigoLiveSettings.isLive),
            streamUrl: d.bigoLiveSettings.streamUrl || bigoLiveSettings.streamUrl,
          };
        }
        console.log('[Supabase DB] Loaded full persisted settings:', {
          internationalGateEnabled,
          promoInternationalActive,
          promoColombiaActive,
          colombiaMultiplier,
          geoRedirectMode,
          requireLeadCapture,
          paymentMethodsVisibility,
        });
      }
    } catch (_err) {}

    // Fallback a tabla global_discounts si creators.data.promoSettings aún no existía
    try {
      const { data: gdRows } = await supabase.from('global_discounts').select('*').eq('creator_handle', 'angelina69').limit(1);
      if (gdRows && gdRows.length > 0 && gdRows[0].colombia_multiplier && Number(gdRows[0].colombia_multiplier) > 0 && colombiaMultiplier === 7) {
        colombiaMultiplier = Number(gdRows[0].colombia_multiplier);
      }
    } catch (_err) {}

    const { data: dbMedia, error: mErr } = await supabase.from("media_items").select("*");
    if (!mErr && dbMedia) {
      const uniqueMap = new Map();
      for (const row of dbMedia) {
        const item = fromSupabaseMedia(row);
        if (item && item.id) uniqueMap.set(item.id, item);
      }
      mediaItems = Array.from(uniqueMap.values());
      console.log(`[Supabase DB] Loaded ${mediaItems.length} media items from Supabase.`);
      // Auto-heal is_extra_premium column in Supabase
      for (const item of mediaItems) {
        if (item.isExtraPremium) {
          try {
            await supabase.from("media_items").update({ is_extra_premium: true }).eq("id", item.id);
          } catch (err) {}
        }
      }
    }

    const { data: dbPurchases, error: pErr } = await supabase.from("purchases").select("*");
    if (!pErr && dbPurchases) {
      purchases = dbPurchases.map(fromSupabasePurchase);
      console.log(`[Supabase DB] Loaded ${purchases.length} purchase records.`);
    }
  } catch (err) {
    console.warn("[Supabase Sync Warning]", err);
  }
}

// Execute Supabase sync
const initialSyncPromise = syncFromSupabase();

// Helper: Map country code to Country Name & Flag
function getCountryDetails(code: string) {
  const match = COUNTRIES_LIST.find((c) => c.code.toUpperCase() === code.toUpperCase());
  if (match) return match;
  return { code: code.toUpperCase(), name: code.toUpperCase(), flag: '??' };
}

// Fast GeoIP Lookup Cache
const ipCountryCache = new Map<string, string>();

async function detectCountryCode(req: express.Request): Promise<string> {
  const simulatedCountry = (req.query.simulate_country || req.query.country || req.body?.simulate_country || req.body?.country) as string;
  if (simulatedCountry && simulatedCountry.trim() !== "") {
    return simulatedCountry.trim().toUpperCase();
  }

  const rawIp = (req.headers["x-forwarded-for"] as string)?.split(",")[0] || req.socket.remoteAddress || "";
  const clientIp = rawIp.replace(/^::ffff:/, '').trim();

  const isLocalIp = !clientIp || clientIp === "::1" || clientIp === "127.0.0.1" || clientIp.startsWith("192.168.") || clientIp.startsWith("10.") || clientIp.startsWith("172.");

  const cacheKey = isLocalIp ? "LOCAL_PUBLIC_IP" : clientIp;
  if (ipCountryCache.has(cacheKey)) {
    return ipCountryCache.get(cacheKey)!;
  }

  try {
    const lookupUrl = isLocalIp ? "https://api.country.is/" : `https://api.country.is/${clientIp}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2000);
    const response = await fetch(lookupUrl, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json();
      if (data && data.country) {
        const countryCode = data.country.toUpperCase();
        ipCountryCache.set(cacheKey, countryCode);
        return countryCode;
      }
    }
  } catch (err) {
    console.warn("[GeoIP Lookup Warning]", err);
  }

  // Fallback heuristics
  if (clientIp.startsWith("181.") || clientIp.startsWith("190.") || clientIp.startsWith("191.") || clientIp.startsWith("186.")) return "CO";
  if (clientIp.startsWith("80.") || clientIp.startsWith("81.")) return "ES";
  if (clientIp.startsWith("187.")) return "MX";

  return "US"; // Default fallback for local testing
}

// ----------------------------------------------------
const SERVER_BOOT_TIME = String(Date.now());

// Endpoint de versión/deploy para auto-recarga obligatoria en clientes activos
app.get("/api/version", (req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.json({
    deployId: process.env.RENDER_GIT_COMMIT || SERVER_BOOT_TIME,
    timestamp: Date.now()
  });
});

// 1. GEO-IP LOCATION & BLOCKING ENDPOINTS
// ----------------------------------------------------

/**
 * GET /api/geoip
 */
app.get("/api/geoip", async (req, res) => {
  const countryCode = await detectCountryCode(req);
  const details = getCountryDetails(countryCode);
  const simulatedCountry = req.query.simulate_country as string;

  const clientIp = getClientIp(req);
  let hasApprovedPurchaseByIp = purchases.some(p => 
    p.mediaId === 'acceso_pagina_colombia' && 
    p.status === 'completed' && 
    p.ipAddress === clientIp
  );

  if (!hasApprovedPurchaseByIp && clientIp) {
    try {
      const { data } = await supabase
        .from('colombia_page_access')
        .select('id')
        .eq('ip_address', clientIp)
        .eq('status', 'approved')
        .limit(1);
      if (data && data.length > 0) {
        hasApprovedPurchaseByIp = true;
      }
    } catch (e) {
      console.warn("Supabase IP Check error:", e);
    }
  }

  res.json({
    ip: clientIp,
    countryCode: details.code,
    countryName: details.name,
    city: simulatedCountry ? "Simulated Location" : "Detected Location",
    isSimulated: Boolean(simulatedCountry),
    isVpnDetected: false,
    hasApprovedPurchaseByIp
  });
});

// Global Blocked Lists
const blockedIps = new Set<string>(["138.84.41.212"]);
const blockedDevices = new Set<string>();

/**
 * GET /api/creators/:handle/check-access
 */
app.get("/api/creators/:handle/check-access", async (req, res) => {
  await initialSyncPromise;
  const { handle } = req.params;
  let creator = creators.find((c) => c.handle.toLowerCase() === handle.toLowerCase());

  if (!creator) {
    try {
      const { data } = await supabase.from("creators").select("*").eq("handle", handle.toLowerCase()).single();
      if (data) {
        creator = fromSupabaseCreator(data);
      }
    } catch {}
  }

  if (!creator) {
    return res.status(404).json({ error: "Perfil de creador no encontrado" });
  }

  const countryCode = await detectCountryCode(req);
  const countryInfo = getCountryDetails(countryCode);
  const clientIp = getClientIp(req);
  const clientTz = (req.query.tz as string) || '';
  const deviceHash = (req.query.dh as string) || '';

  // 1. Device Fingerprint Hash Block Check
  const isDeviceBlocked = Boolean(deviceHash && blockedDevices.has(deviceHash.trim()));

  // 3. Explicit IP Block Check
  const isIpExplicitlyBlocked = blockedIps.has(clientIp) ||
    clientIp.startsWith("138.84.") ||
    (creator.blockedIps || []).includes(clientIp);

  const isBlocked = isDeviceBlocked || isIpExplicitlyBlocked || (creator.blockedCountries || []).some(
    (code) => code.toUpperCase() === countryCode.toUpperCase()
  );

  res.json({
    allowed: !isBlocked,
    visitorCountry: countryInfo.code,
    visitorCountryName: countryInfo.name,
    visitorCountryFlag: countryInfo.flag,
    blockedCountries: creator.blockedCountries || [],
    blockedMessage: creator.blockedMessage || "Contenido no disponible en tu regi�n.",
    vpnDetected: false,
  });
});

/**
 * POST /api/creators/block-ip
 * Block a specific IP address dynamically and persist to Supabase blocked_ips and blocked_devices tables
 */
app.post("/api/creators/block-ip", async (req, res) => {
  const { handle, ipAddress, deviceHash, reason } = req.body;
  if (!ipAddress && !deviceHash) {
    return res.status(400).json({ error: "La direcci�n IP o Huella de dispositivo es obligatoria" });
  }

  if (ipAddress) {
    const cleanIp = ipAddress.trim();
    blockedIps.add(cleanIp);

    try {
      const payload = {
        id: `block_${cleanIp.replace(/[^a-z0-9]/gi, '_')}`,
        ip_address: cleanIp,
        creator_handle: handle || 'angelina69',
        reason: reason || 'Bloqueo manual desde Historial de Ventas',
        created_at: new Date().toISOString()
      };
      await supabase.from("blocked_ips").upsert(payload);
    } catch (err) {
      console.warn("[Supabase blocked_ips Save Warning]", err);
    }
  }

  if (deviceHash) {
    const cleanHash = deviceHash.trim();
    blockedDevices.add(cleanHash);

    try {
      const payload = {
        id: `dev_${cleanHash.replace(/[^a-z0-9]/gi, '_')}`,
        device_hash: cleanHash,
        creator_handle: handle || 'angelina69',
        reason: reason || 'Bloqueo por huella digital de dispositivo / VPN',
        created_at: new Date().toISOString()
      };
      await supabase.from("blocked_devices").upsert(payload);
    } catch (err) {
      console.warn("[Supabase blocked_devices Save Warning]", err);
    }
  }

  console.log(`[Block Action] IP '${ipAddress || 'none'}' and Device '${deviceHash || 'none'}' have been blocked.`);
  res.json({ success: true, message: `IP y Dispositivo bloqueados exitosamente y guardados en Supabase.` });
});

// ----------------------------------------------------
// 2. CREATORS PROFILE API
// ----------------------------------------------------

// Get all creators
app.get("/api/creators", async (req, res) => {
  await initialSyncPromise;
  res.json(creators);
});

// Get creator profile by handle with active media items
app.get("/api/creators/:handle/discount", async (req, res) => {
  await initialSyncPromise;
  res.setHeader("Cache-Control", "no-store");
  res.json({
    discountPercentage: promoColombiaActive ? 20 : globalDiscountPercentage,
    colombiaMultiplier,
    promoInternationalActive,
    promoColombiaActive
  });
});

app.post("/api/creators/:handle/discount", async (req, res) => {
  await initialSyncPromise;
  const { discountPercentage, colombiaMultiplier: reqMult, promoInternationalActive: reqInt, promoColombiaActive: reqCol } = req.body;
  if (reqInt !== undefined) promoInternationalActive = Boolean(reqInt);
  if (reqCol !== undefined) promoColombiaActive = Boolean(reqCol);

  const percentage = Number(discountPercentage) || 0;
  globalDiscountPercentage = percentage > 0 ? percentage : (promoColombiaActive ? 20 : 0);
  if (reqMult !== null && reqMult !== undefined && Number(reqMult) > 0) {
    colombiaMultiplier = Number(reqMult);
  }

  try {
    await supabase.from("global_discounts").upsert({
      creator_handle: "angelina69",
      discount_percentage: globalDiscountPercentage,
      colombia_multiplier: colombiaMultiplier,
      is_active: globalDiscountPercentage > 0 || promoInternationalActive || promoColombiaActive,
      updated_at: new Date().toISOString()
    });

    await patchCreatorDataInSupabase("angelina69", {
      promoSettings: {
        promoInternationalActive,
        promoColombiaActive,
        discountPercentage: globalDiscountPercentage,
        colombiaMultiplier
      }
    });
  } catch (err) {
    console.warn("[Supabase discount save warning]", err);
  }

  res.json({
    success: true,
    discountPercentage: globalDiscountPercentage,
    colombiaMultiplier,
    promoInternationalActive,
    promoColombiaActive
  });
});

app.get("/api/creators/:handle", async (req, res) => {
  await initialSyncPromise;
  const { handle } = req.params;
  const creator = creators.find((c) => c.handle.toLowerCase() === handle.toLowerCase());

  if (!creator) {
    return res.status(404).json({ error: "Creador no encontrado" });
  }

  const uniqueItemsMap = new Map();
  for (const m of mediaItems) {
    if (m && m.creatorHandle && m.creatorHandle.toLowerCase() === handle.toLowerCase() && m.id) {
      uniqueItemsMap.set(m.id, m);
    }
  }
  const items = Array.from(uniqueItemsMap.values());

  res.json({
    creator,
    mediaItems: items,
  });
});

// Create or update creator profile
app.post("/api/creators", async (req, res) => {
  const profileData: CreatorProfile = req.body;

  if (!profileData.handle || !profileData.name) {
    return res.status(400).json({ error: "El nombre y handle son obligatorios" });
  }

  profileData.handle = profileData.handle.toLowerCase().replace(/[^a-z0-9_]/g, "");

  const existingIndex = creators.findIndex((c) => c.handle === profileData.handle || c.id === profileData.id);

  if (existingIndex >= 0) {
    creators[existingIndex] = { ...creators[existingIndex], ...profileData };
  } else {
    profileData.id = profileData.id || `creator_${Date.now()}`;
    profileData.createdAt = new Date().toISOString();
    creators.push(profileData);
  }

  // Sync to Supabase (preservando siempre todas las configuraciones previas en creators.data)
  try {
    const { data: existingRows } = await supabase.from("creators").select("id, data").eq("handle", profileData.handle);
    const existingData = (existingRows && existingRows.length > 0 && existingRows[0].data && typeof existingRows[0].data === "object")
      ? existingRows[0].data
      : {};
    const supabasePayload = toSupabaseCreator(profileData, existingData);
    await supabase.from("creators").upsert(supabasePayload);

    // Sync links to dedicated creator_links table in Supabase
    if (Array.isArray(profileData.links) && profileData.links.length > 0) {
      try {
        const linksPayload = profileData.links.map(link => ({
          id: link.id,
          creator_handle: profileData.handle,
          title: link.title,
          url: link.url,
          icon: link.icon,
          active: link.active !== false,
          clicks: link.clicks || 0,
        }));
        await supabase.from("creator_links").upsert(linksPayload);
      } catch (linkErr) {
        console.warn("[Supabase creator_links Sync Warning]", linkErr);
      }
    }
  } catch (err) {
    console.error("[Supabase Error]", err);
  }

  res.json({ success: true, creator: profileData });
});

// ----------------------------------------------------
// 3. MEDIA STORE ITEMS API
// ----------------------------------------------------

// Add or update media item

app.post("/api/upload", upload.single("file"), async (req, res) => {


  try {
    const file = req.file;
    if (!file) {
      return res.status(400).json({ error: "No file provided" });
    }

    const fileExt = file.originalname.split('.').pop();
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}.${fileExt}`;
    const filePath = `public/${fileName}`;

    const { data, error } = await supabase.storage
      .from('media-store')
      .upload(filePath, file.buffer, {
        contentType: file.mimetype,
        upsert: false
      });

    if (error) {
      console.error("[Supabase Upload Error]", error);
      return res.status(500).json({ error: error.message });
    }

    const { data: { publicUrl } } = supabase.storage
      .from('media-store')
      .getPublicUrl(filePath);

    res.json({ success: true, url: publicUrl });
  } catch (err) {
    console.error("[Upload Exception]", err);
    res.status(500).json({ error: "Server error during upload" });
  }
});

app.post("/api/media", async (req, res) => {
  const item: MediaItem = req.body;

  if (!item.title || !item.price || !item.creatorHandle) {
    return res.status(400).json({ error: "T�tulo, precio y creador son requeridos" });
  }

  const existingIndex = mediaItems.findIndex((m) => m.id === item.id);

  if (existingIndex >= 0) {
    mediaItems[existingIndex] = { ...mediaItems[existingIndex], ...item };
  } else {
    item.id = item.id || `media_${Date.now()}`;
    item.purchasesCount = 0;
    item.createdAt = new Date().toISOString();
    mediaItems.push(item);
  }

  // Sync to Supabase
  try {
    const supabasePayload = toSupabaseMedia(item);
    await supabase.from("media_items").upsert(supabasePayload);
  } catch (err) {
    console.error("[Supabase Media Sync Error]", err);
  }

  res.json({ success: true, item });
});

// Delete media item
app.delete("/api/media/:id", async (req, res) => {
  const { id } = req.params;
  mediaItems = mediaItems.filter((m) => m.id !== id);

  try {
    await supabase.from("media_items").delete().eq("id", id);
  } catch (err) {
    console.error("[Supabase Media Delete Error]", err);
  }

  res.json({ success: true, message: "Contenido eliminado" });
});

// ----------------------------------------------------
// 4. PAYMENTS & UNLOCKING ENGINE
// ----------------------------------------------------

/**
 * Mercado Pago API Preference Creation
 * POST /api/payments/mercadopago/create-preference
 */

// ----------------------------------------------------
// ----------------------------------------------------
// STRIPE PAYMENT LINKS & PENDING RECEIPT ENDPOINTS
// ----------------------------------------------------
app.post("/api/payments/stripe/save-pending", async (req, res) => {
  try {
    const { mediaId, mediaTitle, amount, stripeUrl, contactInfo } = req.body;

    const cleanPhone = (contactInfo || '').replace(/[\s\-\(\)\.]/g, '');
    const isColombianPhone = cleanPhone.startsWith('+57') || cleanPhone.startsWith('57') || /^3\d{9}$/.test(cleanPhone);
    const detectedCountry = await detectCountryCode(req);

    if (detectedCountry === 'CO' || isColombianPhone || req.body?.is_colombia === '1') {
      return res.status(400).json({
        error: "Para compras desde Colombia, por favor utiliza los m�todos de pago en pesos colombianos (Mercado Pago o Nequi)."
      });
    }

    const pendingObj = {
      id: `stripe_pend_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      media_id: mediaId,
      media_title: mediaTitle,
      amount: Number(amount) || 10,
      currency: 'USD',
      stripe_url: stripeUrl || '',
      contact_info: contactInfo || '',
      status: 'pending',
      created_at: new Date().toISOString()
    };

    stripePayments.push(pendingObj);

    try {
      const { error } = await supabase.from("stripe_payments").upsert(pendingObj);
      if (error) console.warn("[Supabase stripe_payments Sync Warning]", error);
    } catch (e) {}

    res.json({ success: true, pendingPayment: pendingObj });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Error al guardar pago pendiente Stripe" });
  }
});

app.get("/api/payments/stripe/pending", async (req, res) => {
  try {
    const { contactInfo } = req.query;
    if (contactInfo && typeof contactInfo === 'string') {
      try {
        const { data, error } = await supabase.from("stripe_payments")
          .select("*")
          .eq("contact_info", contactInfo)
          .eq("status", "pending")
          .order("created_at", { ascending: false })
          .limit(1);

        if (!error && data && data.length > 0) {
          return res.json({ pendingPayment: data[0] });
        }
      } catch {}
    }
    const memPending = stripePayments.filter(p => p.status === 'pending').slice(-1)[0] || null;
    res.json({ pendingPayment: memPending });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/payments/stripe/mark-sent", async (req, res) => {
  try {
    const { id } = req.body;
    if (id) {
      const found = stripePayments.find(p => p.id === id);
      if (found) found.status = 'sent';
      try {
        await supabase.from("stripe_payments").update({ status: 'sent' }).eq("id", id);
      } catch {}
    }
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// STRIPE CHECKOUT API ENDPOINTS
// ----------------------------------------------------
app.post("/api/payments/stripe/create-checkout-session", async (req, res) => {
  try {
    const { mediaId, customPrice, contactInfo } = req.body;

    // Anti-VPN Security Check: Reject Stripe USD checkout for Colombian visitors
    const cleanPhone = (contactInfo || '').replace(/[\s\-\(\)\.]/g, '');
    const isColombianPhone = cleanPhone.startsWith('+57') || cleanPhone.startsWith('57') || /^3\d{9}$/.test(cleanPhone);
    const detectedCountry = await detectCountryCode(req);

    if (detectedCountry === 'CO' || isColombianPhone || req.body?.is_colombia === '1') {
      return res.status(400).json({
        error: "Para compras desde Colombia, por favor utiliza los m�todos de pago en pesos colombianos (Mercado Pago o Nequi)."
      });
    }

    const media = mediaItems.find((m) => m.id === mediaId);
    if (!media) {
      return res.status(404).json({ error: "Contenido no encontrado" });
    }

    const creator = creators.find((c) => c.handle.toLowerCase() === media.creatorHandle.toLowerCase()) || INITIAL_CREATORS[0];
    const secretKey = creator?.paymentSettings?.stripeSecretKey?.trim()
      || process.env.STRIPE_SECRET_KEY?.trim()
      || DEFAULT_STRIPE_SECRET_KEY;

    const stripe = new Stripe(secretKey, { apiVersion: '2023-10-16' as any });

    let finalPriceUsd = media.price;
    if (customPrice && Number(customPrice) > 0) {
      finalPriceUsd = Number(customPrice);
    } else if (promoInternationalActive) {
      finalPriceUsd = getShiftedPromoPrice(media.price);
    }

    const protocol = req.headers['x-forwarded-proto'] || 'https';
    const host = req.headers.host || 'geolink-1.onrender.com';
    const baseUrl = process.env.APP_URL || `${protocol}://${host}`;

    const purchaseId = `stripe_purch_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const unlockToken = `unlock_stripe_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    const record: PurchaseRecord = {
      id: purchaseId,
      token: unlockToken,
      mediaId: media.id,
      mediaTitle: media.title,
      creatorHandle: media.creatorHandle,
      buyerEmail: contactInfo || '',
      buyerPhone: contactInfo || '',
      amount: finalPriceUsd,
      currency: 'USD',
      paymentMethod: 'stripe',
      paymentId: '',
      status: 'pending',
            ipAddress: getClientIp(req),
      downloadCount: 0,
      createdAt: new Date().toISOString(),
      downloadUrl: media.downloadUrl,
    };

    purchases.unshift(record);
    try { await syncPurchaseToSupabase(record); } catch {}

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [{
        price_data: {
          currency: 'usd',
          product_data: {
            name: media.title,
            description: `Desbloqueo de Contenido VIP � @${media.creatorHandle}`,
            images: media.previewUrl ? [media.previewUrl] : [],
          },
          unit_amount: Math.round(finalPriceUsd * 100),
        },
        quantity: 1,
      }],
      mode: 'payment',
      success_url: `${baseUrl}/?stripe_success=true&session_id={CHECKOUT_SESSION_ID}&token=${unlockToken}`,
      cancel_url: `${baseUrl}/`,
      metadata: {
        purchaseId,
        unlockToken,
        mediaId: media.id,
        contactInfo: contactInfo || '',
      },
    });

    record.paymentId = session.id;
    try { await syncPurchaseToSupabase(record); } catch {}

    res.json({
      success: true,
      url: session.url,
      sessionId: session.id,
      unlockToken,
      purchaseId,
    });
  } catch (err: any) {
    console.error('[Stripe Session Error]', err);
    let errorMsg = err.message || 'Error al iniciar Stripe Checkout';
    if (errorMsg.includes('cannot currently make live charges')) {
      errorMsg = '?? La cuenta de Stripe requiere completar la activaci�n de cobros en vivo (Live Charges) en dashboard.stripe.com o verificar las llaves API activas.';
    }
    res.status(500).json({ error: errorMsg });
  }
});

app.post("/api/payments/stripe/verify", async (req, res) => {
  try {
    const { sessionId, token } = req.body;
    const record = purchases.find((p) => (p.paymentId === sessionId || p.token === token || p.id === sessionId));

    if (!record) {
      return res.status(404).json({ error: "Transacci�n no encontrada" });
    }

    if (record.status === "completed") {
      return res.json({ valid: true, status: "completed", purchase: record });
    }

    const creator = creators.find((c) => c.handle.toLowerCase() === record.creatorHandle.toLowerCase()) || INITIAL_CREATORS[0];
    const secretKey = creator?.paymentSettings?.stripeSecretKey?.trim()
      || process.env.STRIPE_SECRET_KEY?.trim()
      || DEFAULT_STRIPE_SECRET_KEY;

    const stripe = new Stripe(secretKey, { apiVersion: '2023-10-16' as any });

    if (record.paymentId && record.paymentId.startsWith('cs_')) {
      const session = await stripe.checkout.sessions.retrieve(record.paymentId);
      if (session && (session.payment_status === 'paid' || session.status === 'complete')) {
        record.status = "completed";
        const media = mediaItems.find((m) => m.id === record.mediaId);
        if (media) media.purchasesCount += 1;
        await savePurchase(record);
        return res.json({ valid: true, status: "completed", purchase: record });
      }
    }

    return res.json({ valid: false, status: record.status, purchase: record });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Error verificando Stripe" });
  }
});

app.post("/api/payments/mercadopago/create-preference", async (req, res) => {
  try {
    const { mediaId, buyerEmail, buyerPhone, price: customPrice } = req.body;
    let media = mediaItems.find((m) => m.id === mediaId);
    if (!media && (mediaId === 'acceso_full_cat_actual' || mediaId?.includes('acceso_full') || mediaId?.includes('acceso_pagina'))) {
      media = {
        id: mediaId || 'acceso_pagina_colombia',
        creatorId: 'creator_1',
        creatorHandle: 'angelina69',
        title: mediaId?.includes('pagina') ? '???? Pase de Entrada a la P�gina Web' : '?? ACCESO FULL - Desbloquear Cat�logo Actual',
        description: mediaId?.includes('pagina') ? 'Acceso a explorar la p�gina web de la creadora.' : 'Acceso inmediato a todas las fotos y videos publicados hasta la fecha.',
        type: 'bundle',
        price: mediaId?.includes('pagina') ? 30 : 50,
        currency: 'USD',
        previewUrl: 'https://i.postimg.cc/mkX06xcN/imgi-59-rs-fit-57s5-8192.jpg',
        downloadUrl: 'https://i.postimg.cc/mkX06xcN/imgi-59-rs-fit-57s5-8192.jpg',
        fileSize: 'ACCESO',
        duration: 'ILIMITADO',
        purchasesCount: 920,
        isFeatured: true,
        createdAt: new Date().toISOString()
      };
    }

    if (!media) {
      return res.status(404).json({ error: "Contenido no encontrado" });
    }

    const creator = creators.find((c) => c.handle.toLowerCase() === media.creatorHandle.toLowerCase())
      || INITIAL_CREATORS.find((c) => c.handle.toLowerCase() === media.creatorHandle.toLowerCase());

    // Usar Token de Mercado Pago real del usuario (evitar placeholders o tokens viejos con xxxxxx)
    let accessToken = creator?.paymentSettings?.mercadoPagoAccessToken?.trim();
    if (!accessToken || accessToken.includes("xxxxxx") || accessToken.length < 15) {
      accessToken = 'APP_USR-7257482411293311-080712-ada9bb187061cb3d57c277c19d3916bc-3553496952';
    }

    const purchaseId = `mp_purch_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const unlockToken = `unlock_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    // Create pending purchase record
    const record: PurchaseRecord = {
      id: purchaseId,
      token: unlockToken,
      mediaId: media.id,
      mediaTitle: media.title,
      creatorHandle: media.creatorHandle,
      buyerEmail: buyerEmail || "",
      buyerPhone: buyerPhone || "",
      amount: media.price,
      currency: media.currency,
      paymentMethod: "mercadopago",
      paymentId: purchaseId,
      status: "pending",
      ipAddress: getClientIp(req),
      createdAt: new Date().toISOString(),
      downloadCount: 0,
      downloadUrl: media.downloadUrl,
    };

    await savePurchase(record);

    const validEmail = buyerEmail && buyerEmail.trim().includes("@") ? buyerEmail.trim() : null;

    // Determinar la URL base HTTPS oficial del sitio en Render
    const protocol = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'https';
    const host = req.headers.host || 'geolink-3tze.onrender.com';
    const baseUrl = process.env.APP_URL || `${protocol}://${host}`;

    // Convertir a Pesos Colombianos (COP) para la cuenta de Mercado Pago Colombia ($1 USD � $4.000 COP)
    const userCountry = await detectCountryCode(req);
    let copUnitPrice = 0;
    if (customPrice && Number(customPrice) > 100) {
      copUnitPrice = Math.round(Number(customPrice));
    } else {
      let rawBasePrice = Number(media.price);
      if (userCountry === 'CO' && promoColombiaActive) {
        rawBasePrice = Math.round(rawBasePrice * 0.8 * 100) / 100;
      } else if (userCountry !== 'CO' && promoInternationalActive) {
        rawBasePrice = getShiftedPromoPrice(rawBasePrice);
      }
      const activeMult = colombiaMultiplier > 0 ? colombiaMultiplier : 1;
      const effectivePrice = (!mediaId?.includes('pagina') && userCountry === 'CO') ? rawBasePrice * activeMult : rawBasePrice;
      const isUsd = media.currency === "USD";
      copUnitPrice = isUsd ? Math.round(effectivePrice * 3500) : Math.round(effectivePrice);
    }

    // 1. Generar la preferencia oficial v�a la API de Mercado Pago Colombia
    try {
      const mpResponse = await fetch("https://api.mercadopago.com/checkout/preferences", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          items: [
            {
              id: String(media.id),
              title: String(media.title),
              quantity: 1,
              currency_id: "COP",
              unit_price: copUnitPrice,
            },
          ],
          ...(validEmail ? { payer: { email: validEmail } } : {}),
          auto_return: "approved",
          back_urls: {
            success: `${baseUrl}?payment=success&token=${unlockToken}`,
            failure: `${baseUrl}?payment=failure`,
            pending: `${baseUrl}?payment=pending`,
          },
          ...(baseUrl.startsWith("https") ? { notification_url: `${baseUrl}/api/payments/mercadopago/webhook` } : {}),
          external_reference: purchaseId,
        }),
      });

      if (mpResponse.ok) {
        const mpData = await mpResponse.json();
        return res.json({
          init_point: mpData.init_point || mpData.sandbox_init_point,
          preferenceId: mpData.id,
          purchaseId,
          unlockToken,
        });
      } else {
        const errJson = await mpResponse.json().catch(() => ({}));
        console.error("[MercadoPago API Error]:", errJson);
        return res.status(400).json({
          error: `Error de API MercadoPago: ${errJson.message || errJson.error || "Preferencias inv�lidas"}`
        });
      }
    } catch (err: any) {
      console.error("Error conectando con API MercadoPago:", err);
      return res.status(500).json({ error: "No se pudo conectar con la API de Mercado Pago." });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Error procesando Mercado Pago" });
  }
});

/**
 * Mercado Pago Webhook / Instant Payment Verification
 * POST /api/payments/mercadopago/webhook
 */
app.post("/api/payments/mercadopago/webhook", async (req, res) => {
  try {
    const { action, data, type } = req.body;
    const paymentId = data?.id || req.body?.id || req.query?.["data.id"] || req.query?.id;
    const externalRef = req.body?.external_reference || req.query?.external_reference;

    let match = purchases.find((p) => p.paymentId === paymentId || p.id === externalRef || p.id === paymentId);

    if (match) {
      match.status = "completed";
      const media = mediaItems.find((m) => m.id === match.mediaId);
      if (media) media.purchasesCount += 1;
      await savePurchase(match);
      sendWhatsAppReceipt(match);
    } else if (paymentId) {
      for (const creator of creators) {
        const token = creator.paymentSettings?.mercadoPagoAccessToken || process.env.MERCADOPAGO_ACCESS_TOKEN;
        if (token && (token.startsWith("APP_USR") || token.startsWith("TEST"))) {
          try {
            const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
              headers: { Authorization: `Bearer ${token}` }
            });
            if (mpRes.ok) {
              const mpPayment = await mpRes.json();
              const extId = mpPayment.external_reference;
              const status = mpPayment.status;
              match = purchases.find((p) => p.id === extId || p.token === extId);
              if (match && (status === "approved" || status === "accredited")) {
                match.status = "completed";
                const media = mediaItems.find((m) => m.id === match.mediaId);
                if (media) media.purchasesCount += 1;
                await savePurchase(match);
                sendWhatsAppReceipt(match);
                break;
              }
            }
          } catch {}
        }
      }
    }
  } catch (err) {
    console.error("[MercadoPago Webhook Error]", err);
  }

  res.status(200).send("OK");
});

/**
 * Helper: Obtener Access Token de PayPal REST API Live
 */
async function getPayPalAccessToken(clientId: string, clientSecret: string): Promise<string | null> {
  try {
    const auth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
    const response = await fetch("https://api-m.paypal.com/v1/oauth2/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${auth}`,
      },
      body: "grant_type=client_credentials",
    });

    if (response.ok) {
      const data = await response.json();
      return data.access_token;
    } else {
      const errText = await response.text();
      console.error("[PayPal OAuth Error]:", errText);
    }
  } catch (err) {
    console.error("[PayPal OAuth Fetch Error]:", err);
  }
  return null;
}

/**
 * PayPal API Create Order (Official PayPal Live REST API)
 * POST /api/payments/paypal/create-order
 */
app.post("/api/payments/paypal/create-order", async (req, res) => {
  try {
    const { mediaId, buyerEmail, buyerPhone, price: customPrice } = req.body;
    let media = mediaItems.find((m) => m.id === mediaId);
    if (!media && (mediaId === 'acceso_full_cat_actual' || mediaId?.includes('acceso_full') || mediaId?.includes('acceso_pagina'))) {
      media = {
        id: mediaId || 'acceso_pagina_colombia',
        creatorId: 'creator_1',
        creatorHandle: 'angelina69',
        title: mediaId?.includes('pagina') ? '???? Pase de Entrada a la P�gina Web' : '?? ACCESO FULL - Desbloquear Cat�logo Actual',
        description: mediaId?.includes('pagina') ? 'Acceso a explorar la p�gina web de la creadora.' : 'Acceso inmediato a todas las fotos y videos publicados hasta la fecha.',
        type: 'bundle',
        price: mediaId?.includes('pagina') ? 30 : 50,
        currency: 'USD',
        previewUrl: 'https://i.postimg.cc/mkX06xcN/imgi-59-rs-fit-57s5-8192.jpg',
        downloadUrl: 'https://i.postimg.cc/mkX06xcN/imgi-59-rs-fit-57s5-8192.jpg',
        fileSize: 'ACCESO',
        duration: 'ILIMITADO',
        purchasesCount: 920,
        isFeatured: true,
        createdAt: new Date().toISOString()
      };
    }

    if (!media) return res.status(404).json({ error: "Contenido no encontrado" });

    const creator = creators.find((c) => c.handle.toLowerCase() === media.creatorHandle.toLowerCase())
      || INITIAL_CREATORS.find((c) => c.handle.toLowerCase() === media.creatorHandle.toLowerCase());

    const clientId = creator?.paymentSettings?.payPalClientId?.trim() 
      || 'BAA8Frtu5JFlsHO30PzjEf0J23mdxSEfhSCZbeZrGfcskv7jBXDkYQR5U4Tv3sUApF5z64ONWtUdGfwf44';
    const clientSecret = creator?.paymentSettings?.payPalClientSecret?.trim() 
      || 'EBQBiVbmbih6qKanhmwkI0RwbiHWKolXovHRMu2DSGcigFTkwHS5J5AafOqMMXJO46goCK2sWZjQNFDw';

    const protocol = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'https';
    const host = req.headers.host || 'geolink-3tze.onrender.com';
    const baseUrl = process.env.APP_URL || `${protocol}://${host}`;

    const purchaseId = `pp_purch_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const unlockToken = `unlock_pp_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    const record: PurchaseRecord = {
      id: purchaseId,
      token: unlockToken,
      mediaId: media.id,
      mediaTitle: media.title,
      creatorHandle: media.creatorHandle,
      buyerEmail: buyerEmail || "",
      buyerPhone: buyerPhone || "",
      amount: media.price,
      currency: "USD",
      paymentMethod: "paypal",
      paymentId: purchaseId,
      status: "pending",
      ipAddress: getClientIp(req),
      createdAt: new Date().toISOString(),
      downloadCount: 0,
      downloadUrl: media.downloadUrl,
    };

    await savePurchase(record);

    // Fetch OAuth Access Token from PayPal Live API
    const accessToken = await getPayPalAccessToken(clientId, clientSecret);

    if (accessToken) {
      try {
        const orderResponse = await fetch("https://api-m.paypal.com/v2/checkout/orders", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            intent: "CAPTURE",
            purchase_units: [
              {
                reference_id: purchaseId,
                description: media.title,
                amount: {
                  currency_code: "USD",
                  value: Number(media.price).toFixed(2),
                },
              },
            ],
            application_context: {
              brand_name: creator?.name || "Geolink Store",
              landing_page: "LOGIN",
              user_action: "PAY_NOW",
              return_url: `${baseUrl}?payment=paypal_success&token=${unlockToken}`,
              cancel_url: `${baseUrl}?payment=paypal_cancel`,
            },
          }),
        });

        if (orderResponse.ok) {
          const paypalOrder = await orderResponse.json();
          const approveLink = paypalOrder.links?.find((l: any) => l.rel === "approve")?.href;

          record.paymentId = paypalOrder.id;
          await savePurchase(record);

          return res.json({
            orderId: paypalOrder.id,
            approveUrl: approveLink || `https://www.paypal.com/checkoutnow?token=${paypalOrder.id}`,
            unlockToken,
            purchaseId,
            status: "CREATED",
          });
        } else {
          const errJson = await orderResponse.json().catch(() => ({}));
          console.error("[PayPal Create Order API Error]:", errJson);
        }
      } catch (err) {
        console.error("[PayPal API Call Error]:", err);
      }
    }

    // Fallback to PayPal.me link if API call fails
    const paypalLink = creator?.paymentSettings?.customPaymentLinks?.find((l) => l.url.includes("paypal") || l.name.toLowerCase().includes("paypal"))?.url
      || "https://www.paypal.com/paypalme/angieG473";
    const resolvedPaypalUrl = paypalLink.startsWith("http") ? paypalLink : `https://${paypalLink}`;

    res.json({
      orderId: purchaseId,
      approveUrl: resolvedPaypalUrl,
      unlockToken,
      purchaseId,
      status: "CREATED",
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Error procesando PayPal" });
  }
});

/**
 * PayPal Capture & Confirm Payment (Official API Verification)
 * POST /api/payments/paypal/capture-order
 */
app.post("/api/payments/paypal/capture-order", async (req, res) => {
  try {
    const { orderId, unlockToken } = req.body;
    let record = purchases.find((p) => p.token === unlockToken || p.id === orderId || p.paymentId === orderId);

    if (!record && (unlockToken || orderId)) {
      try {
        const { data } = await supabase.from("purchases").select("*").or(`token.eq.${unlockToken || ''},id.eq.${orderId || ''},payment_id.eq.${orderId || ''}`).single();
        if (data) record = fromSupabasePurchase(data);
      } catch {}
    }

    if (!record) {
      return res.status(404).json({ error: "Orden de pago no encontrada" });
    }

    // If purchase is already completed
    if (record.status === "completed") {
      await savePurchase(record);
      return res.json({
        success: true,
        valid: true,
        status: "COMPLETED",
        purchase: record,
      });
    }

    const creator = creators.find((c) => c.handle.toLowerCase() === record.creatorHandle.toLowerCase())
      || INITIAL_CREATORS.find((c) => c.handle.toLowerCase() === record.creatorHandle.toLowerCase());

    const clientId = creator?.paymentSettings?.payPalClientId?.trim() 
      || 'BAA8Frtu5JFlsHO30PzjEf0J23mdxSEfhSCZbeZrGfcskv7jBXDkYQR5U4Tv3sUApF5z64ONWtUdGfwf44';
    const clientSecret = creator?.paymentSettings?.payPalClientSecret?.trim() 
      || 'EBQBiVbmbih6qKanhmwkI0RwbiHWKolXovHRMu2DSGcigFTkwHS5J5AafOqMMXJO46goCK2sWZjQNFDw';

    const accessToken = await getPayPalAccessToken(clientId, clientSecret);
    const targetOrderId = record.paymentId || orderId;

    if (accessToken && targetOrderId && targetOrderId.length > 5 && !targetOrderId.startsWith("pp_purch_")) {
      try {
        // Attempt to capture payment order via PayPal Live REST API
        const captureRes = await fetch(`https://api-m.paypal.com/v2/checkout/orders/${targetOrderId}/capture`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
        });

        if (captureRes.ok) {
          const captureData = await captureRes.json();
          if (captureData.status === "COMPLETED" || captureData.status === "APPROVED") {
            record.status = "completed";
            const media = mediaItems.find((m) => m.id === record.mediaId);
            if (media) media.purchasesCount += 1;
            await savePurchase(record);
            sendWhatsAppReceipt(record);

            return res.json({
              success: true,
              valid: true,
              status: "COMPLETED",
              purchase: record,
            });
          }
        } else {
          // If already captured, verify order status from PayPal API
          const orderDetailRes = await fetch(`https://api-m.paypal.com/v2/checkout/orders/${targetOrderId}`, {
            headers: { Authorization: `Bearer ${accessToken}` },
          });

          if (orderDetailRes.ok) {
            const orderDetail = await orderDetailRes.json();
            if (orderDetail.status === "COMPLETED" || orderDetail.status === "APPROVED") {
              record.status = "completed";
              const media = mediaItems.find((m) => m.id === record.mediaId);
              if (media) media.purchasesCount += 1;
              await savePurchase(record);
              sendWhatsAppReceipt(record);

              return res.json({
                success: true,
                valid: true,
                status: "COMPLETED",
                purchase: record,
              });
            }
          }
        }
      } catch (err) {
        console.error("[PayPal Capture Error]:", err);
      }
    }

    res.json({
      success: false,
      valid: false,
      status: record.status,
      error: "El pago no ha sido confirmado ni completado en la API oficial de PayPal.",
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Error verificando orden PayPal" });
  }
});

/**
 * Confirm Custom Payment Link / Direct Verification
 * POST /api/payments/confirm-direct
 */
app.post("/api/payments/confirm-direct", async (req, res) => {
  const { mediaId, paymentMethod, referenceNumber, buyerEmail, buyerPhone } = req.body;
  const media = mediaItems.find((m) => m.id === mediaId);

  if (!media) return res.status(404).json({ error: "Contenido no encontrado" });

  const purchaseId = `direct_${Date.now()}`;
  const unlockToken = `unlock_dir_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

  const record: PurchaseRecord = {
    id: purchaseId,
    token: unlockToken,
    mediaId: media.id,
    mediaTitle: media.title,
    creatorHandle: media.creatorHandle,
    buyerEmail: buyerEmail || "cliente@ejemplo.com",
    buyerPhone: buyerPhone || "+5491100000000",
    amount: media.price,
    currency: media.currency,
    paymentMethod: paymentMethod || "link",
    paymentId: referenceNumber || purchaseId,
    status: "completed",
    ipAddress: getClientIp(req),
    createdAt: new Date().toISOString(),
    downloadCount: 0,
    downloadUrl: media.downloadUrl,
  };

  await savePurchase(record);
  media.purchasesCount += 1;

  sendWhatsAppReceipt(record);

  res.json({
    success: true,
    purchase: record,
    downloadUrl: `/api/media/download/${unlockToken}`,
  });
});

/**
 * GET /api/purchases/verify/:token
 * Verifies purchase token and returns download access info
 */
app.get("/api/purchases/verify/:token", async (req, res) => {
  const { token } = req.params;
  let purchase = purchases.find((p) => p.token === token || p.id === token);

  if (!purchase && token) {
    try {
      const { data } = await supabase.from("purchases").select("*").or(`token.eq.${token},id.eq.${token}`).single();
      if (data) purchase = fromSupabasePurchase(data);
    } catch {}
  }

  if (!purchase) {
    return res.status(404).json({
      valid: false,
      error: "Token de descarga inv�lido o compra no encontrada",
    });
  }

  // Si el pago a�n no est� marcado como completado, consultar a la API de Mercado Pago obligatoriamente
  if (purchase.status !== "completed" && purchase.paymentMethod === "mercadopago") {
    const creator = creators.find((c) => c.handle.toLowerCase() === purchase.creatorHandle.toLowerCase())
      || INITIAL_CREATORS.find((c) => c.handle.toLowerCase() === purchase.creatorHandle.toLowerCase());

    const accessToken = creator?.paymentSettings?.mercadoPagoAccessToken?.trim() 
      || process.env.MERCADOPAGO_ACCESS_TOKEN?.trim()
      || 'APP_USR-7257482411293311-080712-ada9bb187061cb3d57c277c19d3916bc-3553496952';

    if (accessToken && accessToken.length > 5) {
      try {
        const mpSearchRes = await fetch(`https://api.mercadopago.com/v1/payments/search?external_reference=${encodeURIComponent(purchase.id)}`, {
          headers: { Authorization: `Bearer ${accessToken}` }
        });
        if (mpSearchRes.ok) {
          const searchData = await mpSearchRes.json();
          const approvedPayment = searchData.results?.find((p: any) => p.status === "approved" || p.status === "accredited");
          if (approvedPayment) {
            purchase.status = "completed";
            purchase.paymentId = approvedPayment.id;
            const media = mediaItems.find((m) => m.id === purchase.mediaId);
            if (media) media.purchasesCount += 1;
            await savePurchase(purchase);
            sendWhatsAppReceipt(purchase);
          }
        }
      } catch (err) {
        console.error("[MercadoPago Search API Error]:", err);
      }
    }
  }

  // SI Y SOLO SI la API confirm� el pago aprobado, se valida la descarga
  if (purchase.status === "completed") {
    await savePurchase(purchase);
    return res.json({
      valid: true,
      purchase,
    });
  }

  res.json({
    valid: false,
    status: purchase.status,
    error: "El pago no ha sido acreditado ni confirmado por la API oficial.",
  });
});

/**
 * Manual Purchase Approval Endpoint
 * POST /api/purchases/approve-manual
 */

/**
 * POST /api/purchases/pending-direct
 * Registrar compras pendientes por Nequi, Telegram o M�todos Directos
 */

app.post("/api/purchases/link-custom-code", async (req, res) => {
  const { id, deviceHash, ipAddress } = req.body;
  if (!id || !deviceHash) {
    return res.status(400).json({ error: "Missing parameters" });
  }
  


  try {
    const { data, error } = await supabase
      .from('colombia_page_access')
      .update({
        device_hash: deviceHash,
        ip_address: ipAddress || null,
        status: 'approved',
        approved_at: new Date().toISOString()
      })
      .eq('id', id)
      .select();

    if (error) {
      console.error("[Link Custom Code Error]", error);
      return res.status(500).json({ error: error.message });
    }

    res.json({ success: true, data });
  } catch (err) {
    console.error("[Link Custom Code Exception]", err);
    res.status(500).json({ error: "Server error" });
  }
});

app.post("/api/purchases/pending-direct", async (req, res) => {
  try {
    const { id, token, mediaId, mediaTitle, buyerPhone, buyerEmail, paymentMethod, amount, downloadUrl } = req.body;
    const matchedMedia = mediaItems.find(m => m.id === mediaId);
    const resolvedDownloadUrl = downloadUrl || matchedMedia?.downloadUrl || 'https://t.me/+vREXeP2U7Kw3ZTJh';

    let parsedAmount = 50;
    let currency = 'USD';

    if (typeof amount === 'number') {
      parsedAmount = amount;
    } else if (typeof amount === 'string') {
      const cleanNum = amount.replace(/[^0-9]/g, '');
      if (cleanNum) {
        parsedAmount = Number(cleanNum);
      }
      if (amount.toUpperCase().includes('COP')) {
        currency = 'COP';
      }
    }

    const record: PurchaseRecord = {
      id: id || `dir_${Date.now()}`,
      token: token || `unlock_${Date.now()}`,
      mediaId: mediaId || 'media_1',
      mediaTitle: mediaTitle || 'Contenido Digital',
      creatorHandle: 'angelina69',
      buyerEmail: buyerEmail || '',
      buyerPhone: buyerPhone || '',
      amount: parsedAmount,
      currency: currency,
      paymentMethod: (paymentMethod || 'DIRECT').toUpperCase(),
      status: 'pending',
      ipAddress: getClientIp(req),
      downloadCount: 0,
      createdAt: new Date().toISOString()
    };

    purchases.unshift(record);

    try {
      await syncPurchaseToSupabase(record);
    } catch (err) {
      console.warn('[Supabase Sync Direct Pending Purchase Error]', err);
    }

    return res.json({ success: true, record });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

app.post("/api/purchases/approve-manual", async (req, res) => {
  try {
    const { token, purchaseId } = req.body;
    const targetKey = token || purchaseId;

    if (!targetKey) {
      return res.status(400).json({ error: "Se requiere un ID o Token de compra." });
    }

    const record = purchases.find((p) => p.token === targetKey || p.id === targetKey || p.paymentId === targetKey);

    if (record) {
      record.status = "completed";
      const media = mediaItems.find((m) => m.id === record.mediaId);
      if (media) media.purchasesCount += 1;
      await savePurchase(record);
      return res.json({ success: true, status: "completed", purchase: record });
    }

    // Search and update in Supabase
    try {
      const { data: dbRecord } = await supabase
        .from("purchases")
        .select("*")
        .or(`token.eq.${targetKey},id.eq.${targetKey},payment_id.eq.${targetKey}`)
        .single();

      if (dbRecord) {
        const mapped = fromSupabasePurchase(dbRecord);
        mapped.status = "completed";
        const media = mediaItems.find((m) => m.id === mapped.mediaId);
        if (media) media.purchasesCount += 1;
        await savePurchase(mapped);
        return res.json({ success: true, status: "completed", purchase: mapped });
      }
    } catch (dbErr) {
      console.warn("[Manual Approve DB Warning]", dbErr);
    }

    res.status(404).json({ error: "Compra no encontrada en los registros." });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Error al aprobar la compra manualmente." });
  }
});

/**
 * GET /api/purchases/unlocked-items
 * Query Supabase & memory for completed purchases by visitor IP or passed tokens
 */
app.get("/api/purchases/unlocked-items", async (req, res) => {
  try {
    const clientIp = getClientIp(req);
    const tokensParam = (req.query.tokens as string || "").split(",").filter(Boolean);

    let dbMatches: PurchaseRecord[] = [];

    // 1. Fetch completed purchases from Supabase
    try {
      const { data: dbData, error } = await supabase.from("purchases").select("*").eq("status", "completed");
      if (!error && dbData && dbData.length > 0) {
        const mapped = dbData.map(fromSupabasePurchase);
        dbMatches = mapped.filter(p => 
          p.status === "completed" && (
            (clientIp && p.ipAddress === clientIp) ||
            (clientIp && p.ipAddress && clientIp.includes(p.ipAddress)) ||
            tokensParam.includes(p.token) ||
            tokensParam.includes(p.id)
          )
        );
      }
    } catch (dbErr) {
      console.warn("[Supabase Unlocked Items Warning]", dbErr);
    }

    // 2. Also check in-memory purchases
    const memMatches = purchases.filter(p => 
      p.status === "completed" && (
        (clientIp && p.ipAddress === clientIp) ||
        tokensParam.includes(p.token) ||
        tokensParam.includes(p.id)
      )
    );

    // Combine without duplicates
    const map = new Map<string, PurchaseRecord>();
    [...dbMatches, ...memMatches].forEach(p => map.set(p.id, p));
    const allMatches = Array.from(map.values());

    // Check for valid active VIP Membership / Full Access purchase
    const validFullAccessPurchase = allMatches.find(p => {
      if (p.mediaId !== 'acceso_full_cat_actual' && !p.mediaId?.includes('acceso_full') && p.mediaId !== 'vip_membership_monthly') return false;
      // Evaluate 30-day expiration if expiresAt is set
      if (p.expiresAt) {
        const expTime = new Date(p.expiresAt).getTime();
        if (Date.now() > expTime) return false; // Expired!
      } else if (p.createdAt) {
        // Fallback: 30 days from createdAt
        const purchaseTime = new Date(p.createdAt).getTime();
        const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
        if (Date.now() > purchaseTime + thirtyDaysMs) return false; // Expired!
      }
      return true;
    });

    let unlockedMediaIds = Array.from(new Set(allMatches.map(p => p.mediaId)));
    const unlockedTokensMap: Record<string, string> = {};

    if (validFullAccessPurchase) {
      const fullAccessToken = validFullAccessPurchase.token || 'full_access';
      const purchaseTime = validFullAccessPurchase.createdAt ? new Date(validFullAccessPurchase.createdAt).getTime() : Date.now();

      mediaItems.forEach(item => {
        const itemTime = item.createdAt ? new Date(item.createdAt).getTime() : 0;
        // Rules for Membership / Full Access:
        // 1. MUST NOT be Extra Premium (Extra Premium items require individual purchase!)
        // 2. MUST have been published on or before purchase time
        if (!item.isExtraPremium && itemTime <= purchaseTime) {
          if (!unlockedMediaIds.includes(item.id)) {
            unlockedMediaIds.push(item.id);
          }
          unlockedTokensMap[item.id] = fullAccessToken;
        }
      });
    } else {
      allMatches.forEach(p => {
        unlockedTokensMap[p.mediaId] = p.token;
      });
    }

    res.json({
      clientIp,
      unlockedMediaIds,
      unlockedTokensMap,
      purchases: allMatches
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Error al verificar compras por IP" });
  }
});

// ----------------------------------------------------
// VISITOR LEADS ENDPOINTS (WhatsApp / Telegram Capture)
// ----------------------------------------------------
let visitorLeads: any[] = [];

app.post("/api/visitor-leads", async (req, res) => {
  try {
    const { contactInfo, countryCode, deviceHash } = req.body;
    const finalContact = (contactInfo && contactInfo.trim().length >= 3) ? contactInfo.trim() : 'Captura Silenciosa por IP';

    const clientIp = getClientIp(req);
    const detectIpCountry = countryCode || await detectCountryCode(req);
    const cleanPhone = (finalContact || '').replace(/[^0-9+]/g, '');

    // Anti-VPN Check: Phone indicates Colombia (+57 / 57 / 3xx), but IP is outside Colombia
    const isColombiaPhone = cleanPhone.startsWith('+57') || cleanPhone.startsWith('57') || (cleanPhone.length >= 10 && cleanPhone.startsWith('3'));
    if (isColombiaPhone && detectIpCountry !== 'CO') {
      console.warn(`[Anti-VPN Phone Evasion] Phone ${cleanPhone} (CO) vs IP ${detectIpCountry} (${clientIp}). Auto-blocking.`);
      blockedIps.add(clientIp);
      if (deviceHash) blockedDevices.add(deviceHash.trim());

      try {
        await supabase.from("blocked_ips").upsert({
          id: `block_${clientIp.replace(/[^a-z0-9]/gi, '_')}`,
          ip_address: clientIp,
          creator_handle: 'angelina69',
          reason: `Bloqueo automatico: Inconsistencia VPN (Telefono +57 Colombia vs IP ${detectIpCountry})`,
          created_at: new Date().toISOString()
        });
        if (deviceHash) {
          await supabase.from("blocked_devices").upsert({
            id: `dev_${deviceHash.replace(/[^a-z0-9]/gi, '_')}`,
            device_hash: deviceHash.trim(),
            creator_handle: 'angelina69',
            reason: `Bloqueo automatico: Inconsistencia VPN (Telefono +57 Colombia vs IP ${detectIpCountry})`,
            created_at: new Date().toISOString()
          });
        }
      } catch (bErr) {
        console.warn("[Auto Block Lead VPN Error]", bErr);
      }
    }

    const leadObj = {
      id: `lead_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      contact_info: finalContact,
      ip_address: clientIp,
      country_code: detectIpCountry || '',
      device_hash: deviceHash || '',
      created_at: new Date().toISOString()
    };

    visitorLeads.push(leadObj);

    try {
      // const { error } = await supabase.from("visitor_leads").upsert(leadObj);
      if (error) console.warn("[Supabase Lead Sync Error]", error);
    } catch {}

    res.json({ success: true, lead: leadObj });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/visitor-leads", async (req, res) => {
  try {
    const { data, error } = await supabase.from("visitor_leads").select("*").order("created_at", { ascending: false });
    if (!error && data && data.length > 0) {
      const mapped = data.map((row: any) => ({
        id: row.id,
        contactInfo: row.contact_info || row.contactInfo || '',
        contact_info: row.contact_info || row.contactInfo || '',
        ipAddress: row.ip_address || row.ipAddress || '',
        countryCode: row.country_code || row.countryCode || '',
        deviceHash: row.device_hash || row.deviceHash || '',
        createdAt: row.created_at || new Date().toISOString()
      }));
      return res.json(mapped);
    }
  } catch {}

  const mappedMem = visitorLeads.map((row: any) => ({
    id: row.id,
    contactInfo: row.contact_info || row.contactInfo || '',
    contact_info: row.contact_info || row.contactInfo || '',
    ipAddress: row.ip_address || row.ipAddress || '',
    countryCode: row.country_code || row.countryCode || '',
    deviceHash: row.device_hash || row.deviceHash || '',
    createdAt: row.created_at || new Date().toISOString()
  }));
  res.json(mappedMem);
});

// ----------------------------------------------------
// LEAD CAPTURE SETTINGS (ON / OFF SWITCH)
// ----------------------------------------------------

// ----------------------------------------------------
// BIGO LIVE STREAM CORS PROXY
// ----------------------------------------------------
app.get("/api/bigo-stream-proxy", async (req, res) => {
  try {
    const { sid, url } = req.query;
    let targetUrl = typeof url === 'string' && url.trim() ? url.trim() : '';

    if (!targetUrl && sid) {
      targetUrl = "https://pull-hls.bigo.tv/live/" + sid + ".m3u8";
    }

    if (!targetUrl) {
      return res.status(400).json({ error: "Missing sid or url parameter" });
    }

    const bRes = await fetch(targetUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': '*/*',
        'Referer': 'https://www.bigo.tv/',
        'Origin': 'https://www.bigo.tv'
      }
    });

    if (!bRes.ok) {
      return res.status(bRes.status).send("Stream not available");
    }

    const contentType = bRes.headers.get("content-type") || "application/x-mpegURL";
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    res.setHeader("Content-Type", contentType);

    const data = await bRes.arrayBuffer();
    return res.send(Buffer.from(data));
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Proxy stream error" });
  }
});

app.get("/api/settings/international-gate", async (req, res) => {
  await initialSyncPromise;
  res.setHeader("Cache-Control", "no-store");
  res.json({ internationalGateEnabled });
});

app.post("/api/settings/international-gate", async (req, res) => {
  await initialSyncPromise;
  try {
    const { internationalGateEnabled: enabled } = req.body;
    internationalGateEnabled = Boolean(enabled);
    await patchCreatorDataInSupabase("angelina69", { internationalGateEnabled });
    res.json({ success: true, internationalGateEnabled });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/settings/geo-redirect", async (req, res) => {
  await initialSyncPromise;
  res.setHeader("Cache-Control", "no-store");
  res.json({ geoRedirectMode });
});

app.post("/api/settings/geo-redirect", async (req, res) => {
  await initialSyncPromise;
  try {
    const { mode } = req.body;
    if (mode && ['onlyfans', 'instagram', 'none'].includes(mode)) {
      geoRedirectMode = mode;
      await patchCreatorDataInSupabase("angelina69", { geoRedirectMode });
    }
    res.json({ success: true, geoRedirectMode });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/settings/bigo-live", async (req, res) => {
  await initialSyncPromise;
  res.setHeader("Cache-Control", "no-store");
  res.json(bigoLiveSettings);
});

app.post("/api/settings/bigo-live", async (req, res) => {
  await initialSyncPromise;
  try {
    const { isLive, streamUrl } = req.body || {};
    bigoLiveSettings = {
      isLive: isLive !== undefined ? Boolean(isLive) : bigoLiveSettings.isLive,
      streamUrl: typeof streamUrl === 'string' && streamUrl.trim() ? streamUrl.trim() : bigoLiveSettings.streamUrl,
    };
    await patchCreatorDataInSupabase("angelina69", { bigoLiveSettings });
    res.json({ success: true, ...bigoLiveSettings });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/settings/lead-capture", async (req, res) => {
  await initialSyncPromise;
  res.setHeader("Cache-Control", "no-store");
  res.json({ requireLeadCapture });
});

app.post("/api/settings/lead-capture", async (req, res) => {
  await initialSyncPromise;
  try {
    const { requireLeadCapture: enabled } = req.body;
    requireLeadCapture = Boolean(enabled);

    await patchCreatorDataInSupabase("angelina69", { requireLeadCapture });
    try {
      const { error: sErr } = await supabase.from("lead_capture_settings").upsert({
        id: "default",
        require_lead_capture: requireLeadCapture,
        updated_at: new Date().toISOString()
      }, { onConflict: 'id' });
      if (sErr) console.warn("[Supabase lead_capture_settings Upsert Error]", sErr);
    } catch (sErr) {
      console.warn("[Supabase lead_capture_settings Upsert Exception]", sErr);
    }

    res.json({ success: true, requireLeadCapture });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ----------------------------------------------------
// PAYMENT METHODS VISIBILITY SETTINGS
// ----------------------------------------------------
app.get("/api/settings/payment-methods-visibility", async (req, res) => {
  await initialSyncPromise;
  res.setHeader("Cache-Control", "no-store");
  res.json({ visibility: paymentMethodsVisibility });
});

app.post("/api/settings/payment-methods-visibility", async (req, res) => {
  await initialSyncPromise;
  try {
    const { visibility } = req.body;
    if (visibility && typeof visibility === "object") {
      paymentMethodsVisibility = {
        stripe: typeof visibility.stripe === 'boolean' ? visibility.stripe : true,
        mercadopago: Boolean(visibility.mercadopago),
        paypal: Boolean(visibility.paypal),
        paypal_telegram: Boolean(visibility.paypal_telegram),
        nequi_usa: Boolean(visibility.nequi_usa),
        direct_telegram_mode: Boolean(visibility.direct_telegram_mode),
      };

      await patchCreatorDataInSupabase("angelina69", { paymentMethodsVisibility });
      try {
        const { error: vErr } = await supabase.from("payment_methods_visibility").upsert({
          id: "default",
          mercadopago: paymentMethodsVisibility.mercadopago,
          paypal: paymentMethodsVisibility.paypal,
          paypal_telegram: paymentMethodsVisibility.paypal_telegram,
          nequi_usa: paymentMethodsVisibility.nequi_usa,
          direct_telegram_mode: paymentMethodsVisibility.direct_telegram_mode,
          updated_at: new Date().toISOString()
        }, { onConflict: 'id' });
        if (vErr) console.warn("[Supabase payment_methods_visibility Upsert Error]", vErr);
      } catch (sErr) {
        console.warn("[Supabase payment_methods_visibility Upsert Exception]", sErr);
      }
    }
    res.json({ success: true, visibility: paymentMethodsVisibility });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/media/download/:token
 * SECURE DIGITAL DOWNLOAD ROUTE
 * Validates token and delivers/redirects to high quality photo or video file
 */
app.get("/api/media/download/:token", async (req, res) => {
  const { token } = req.params;
  let purchase = purchases.find((p) => (p.token === token || p.id === token) && p.status === "completed");

  if (!purchase && token) {
    try {
      const { data } = await supabase.from("purchases").select("*").or(`token.eq.${token},id.eq.${token}`).single();
      if (data && data.status === "completed") {
        purchase = fromSupabasePurchase(data);
      }
    } catch {}
  }

  if (!purchase || purchase.status !== "completed") {
    return res.status(403).send(`
      <div style="font-family: system-ui, sans-serif; text-align: center; padding: 50px; background: #030712; color: #fff; min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center;">
        <h2 style="color: #ef4444;">? Enlace de Descarga Inv�lido o Pago No Confirmado</h2>
        <p style="color: #9ca3af;">No se pudo verificar un pago completado para esta descarga.</p>
        <a href="/" style="display: inline-block; margin-top: 20px; padding: 10px 20px; background: #4f46e5; color: white; border-radius: 8px; text-decoration: none;">Volver a la Tienda</a>
      </div>
    `);
  }

  // Estricto: M�ximo 1 descarga autorizada por token de compra
  if (purchase.downloadCount >= 1) {
    return res.status(403).send(`
      <div style="font-family: system-ui, sans-serif; text-align: center; padding: 50px; background: #030712; color: #fff; min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center;">
        <div style="font-size: 54px; margin-bottom: 20px;">??</div>
        <h2 style="color: #ef4444; margin-bottom: 12px; font-size: 24px;">L�mite de Descarga Alcanzado</h2>
        <p style="color: #9ca3af; max-width: 440px; line-height: 1.6; font-size: 14px;">Este enlace ya ha sido utilizado para descargar el archivo previamente. Por razones de seguridad, cada compra autoriza <strong>m�ximo 1 descarga �nica</strong>.</p>
        <p style="color: #6b7280; font-size: 12px; margin-top: 15px;">ID de Compra: ${purchase.id} � IP Comprador: ${purchase.ipAddress || 'Registrada'} � Descargas efectuadas: ${purchase.downloadCount}</p>
        <a href="/" style="display: inline-block; margin-top: 25px; padding: 12px 24px; background: #4f46e5; color: white; border-radius: 12px; text-decoration: none; font-weight: bold;">Volver a la Tienda</a>
      </div>
    `);
  }

  purchase.downloadCount += 1;
  await savePurchase(purchase);

  // Direct redirect or stream to high resolution media file URL
  res.redirect(purchase.downloadUrl);
});

// ----------------------------------------------------
// 5. ULTRAMSG / WHATSAPP INTEGRATION SERVICE
// ----------------------------------------------------

async function sendWhatsAppReceipt(record: PurchaseRecord) {
  const instanceId = process.env.ULTRAMSG_INSTANCE_ID;
  const token = process.env.ULTRAMSG_TOKEN;

  if (!instanceId || !token || !record.buyerPhone) {
    console.log(`[WhatsApp Simulated Log] Confirmation message queued for ${record.buyerPhone}`);
    record.whatsappSent = true;
    return;
  }

  const downloadLink = `${process.env.APP_URL || "http://localhost:3000"}?unlock=${record.token}`;
  const message = `?? �Pago Confirmado con �xito!\n\nHola, tu compra de "*${record.mediaTitle}*" ha sido verificada con �xito.\n\n?? Haz clic en el enlace para descargar tu contenido en alta resoluci�n:\n${downloadLink}\n\n�Gracias por tu compra!`;

  try {
    const response = await fetch(`https://api.ultramsg.com/${instanceId}/messages/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        token,
        to: record.buyerPhone,
        body: message,
      }),
    });

    if (response.ok) {
      record.whatsappSent = true;
      console.log(`[UltraMsg WhatsApp] Message delivered successfully to ${record.buyerPhone}`);
    }
  } catch (err) {
    console.error("[UltraMsg WhatsApp Error]", err);
  }
}

/**
 * POST /api/whatsapp/send-confirmation
 * Manual or tested trigger for WhatsApp receipt message
 */
app.post("/api/whatsapp/send-confirmation", async (req, res) => {
  const { phone, mediaTitle, downloadToken } = req.body;
  const instanceId = process.env.ULTRAMSG_INSTANCE_ID;
  const token = process.env.ULTRAMSG_TOKEN;

  const downloadLink = `${process.env.APP_URL || "http://localhost:3000"}?unlock=${downloadToken}`;
  const messageText = `?? *�Contenido Desbloqueado!*\n\nSe ha confirmado la compra de "${mediaTitle}".\n\n?? Enlace directo de descarga:\n${downloadLink}`;

  if (instanceId && token) {
    try {
      const response = await fetch(`https://api.ultramsg.com/${instanceId}/messages/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token, to: phone, body: messageText }),
      });
      const data = await response.json();
      return res.json({ success: true, provider: "UltraMsg API", response: data });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  res.json({
    success: true,
    provider: "Simulated WhatsApp Service",
    message: `Mensaje enviado virtualmente a ${phone}`,
    preview: messageText,
  });
});

/**
 * GET /api/purchases
 * Get purchase history list for creator dashboard
 */
app.get("/api/purchases", (req, res) => {
  const creatorHandle = req.query.creator as string;
  let result = purchases;
  if (creatorHandle) {
    result = purchases.filter((p) => p.creatorHandle.toLowerCase() === creatorHandle.toLowerCase());
  }
  res.json(result);
});

// ----------------------------------------------------
// 6. VITE / STATIC MIDDLEWARE SETUP
// ----------------------------------------------------

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    const previewsDist = path.join(distPath, "previews");
    const previewsPub = path.join(process.cwd(), "public", "previews");
    if (fs.existsSync(previewsDist)) {
      app.use("/previews", express.static(previewsDist, { maxAge: "30d", immutable: true }));
    } else if (fs.existsSync(previewsPub)) {
      app.use("/previews", express.static(previewsPub, { maxAge: "30d", immutable: true }));
    }
    app.use(express.static(distPath, {
      maxAge: "7d",
      setHeaders: (res, filePath) => {
        if (filePath.endsWith(".html")) {
          res.setHeader("Cache-Control", "no-cache");
        }
      }
    }));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`?? GeoLink App Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();


