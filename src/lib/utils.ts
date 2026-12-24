import type { Store } from '@/types/models';

export function normalizeVn(input = ''): string {
  return String(input)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\u0111/g, 'd')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isSafeHttpUrl(rawUrl?: string | null): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(String(rawUrl).trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isGoogleMapsUrl(rawUrl?: string | null): boolean {
  if (!rawUrl || !isSafeHttpUrl(rawUrl)) return false;
  const parsed = new URL(String(rawUrl).trim());
  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname.toLowerCase();

  return (
    host === 'maps.app.goo.gl' ||
    host === 'maps.google.com' ||
    host === 'maps.google.com.vn' ||
    (host === 'goo.gl' && path.startsWith('/maps')) ||
    ((host === 'google.com' ||
      host === 'www.google.com' ||
      host === 'google.com.vn' ||
      host === 'www.google.com.vn') &&
      path.startsWith('/maps'))
  );
}

function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function parseCoordsFromMapsUrl(
  rawUrl?: string | null
): { lat: number; lng: number } | null {
  if (!rawUrl) return null;
  const text = String(rawUrl).trim();
  const patterns = [
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|query|ll)=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
  ];

  for (const regex of patterns) {
    const match = text.match(regex);
    if (match) {
      const lat = Number(match[1]);
      const lng = Number(match[2]);
      if (isValidLatLng(lat, lng)) {
        return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
      }
    }
  }
  return null;
}

export function buildGoogleMapsDirectionUrl(store?: Partial<Store> | null): string {
  const lat =
    store?.latitude !== null && store?.latitude !== undefined
      ? Number(store.latitude)
      : NaN;
  const lng =
    store?.longitude !== null && store?.longitude !== undefined
      ? Number(store.longitude)
      : NaN;

  if (isValidLatLng(lat, lng)) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`;
  }
  if (store?.maps_url && isGoogleMapsUrl(store.maps_url)) {
    return store.maps_url;
  }
  if (store?.address_text) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(store.address_text)}`;
  }
  return 'https://www.google.com/maps';
}

export function haversineKm(
  lat1: number | null | undefined,
  lng1: number | null | undefined,
  lat2: number | null | undefined,
  lng2: number | null | undefined
): number | null {
  const a1 = Number(lat1);
  const o1 = Number(lng1);
  const a2 = Number(lat2);
  const o2 = Number(lng2);
  if (
    lat1 === null || lat1 === undefined ||
    lng1 === null || lng1 === undefined ||
    lat2 === null || lat2 === undefined ||
    lng2 === null || lng2 === undefined ||
    !isValidLatLng(a1, o1) ||
    !isValidLatLng(a2, o2)
  ) {
    return null;
  }

  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(a2 - a1);
  const dLng = toRad(o2 - o1);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a1)) * Math.cos(toRad(a2)) * Math.sin(dLng / 2) ** 2;
  const km = 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
  return Math.round(km * 100) / 100;
}

export function formatDistance(km?: number | null): string {
  if (km === null || km === undefined || !Number.isFinite(Number(km))) return '';
  const value = Number(km);
  if (value < 1) return `${Math.max(10, Math.round(value * 1000))} m`;
  return `${value.toFixed(1).replace('.', ',')} km`;
}

export function formatAreaText(
  store?: { ward_name?: string | null; province_name?: string | null } | null
): string {
  return [store?.ward_name, store?.province_name].filter(Boolean).join(', ');
}

export function formatPhoneHref(phone?: string | null): string {
  const cleaned = String(phone || '').replace(/[^0-9+]/g, '');
  return cleaned.length >= 6 ? `tel:${cleaned}` : '';
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function getStorePhotos(store?: Partial<Store> | null): string[] {
  const result: string[] = [];
  const seen = new Set<string>();

  const pushIfSafe = (url?: string | null) => {
    const clean = String(url || '').trim();
    if (clean && isSafeHttpUrl(clean) && !seen.has(clean)) {
      seen.add(clean);
      result.push(clean);
    }
  };

  if (Array.isArray(store?.photo_urls)) {
    store.photo_urls.forEach(pushIfSafe);
  }
  pushIfSafe(store?.photo_url);

  return result;
}

export function formatRating(val?: number | null): string {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return '0,0';
  return num.toFixed(1).replace('.', ',');
}

export function getCategoryEmoji(icon?: string | null): string {
  const map: Record<string, string> = {
    utensils: '\u{1F35C}',
    snack: '\u{1F362}',
    flame: '\u{1F525}',
    soup: '\u{1F372}',
    coffee: '\u2615',
    sparkles: '\u{1F457}',
    flower: '\u{1F338}',
    'shopping-bag': '\u{1F6CD}\uFE0F',
  };
  return (icon && map[icon]) || '\u{1F4CD}';
}

export function getStoreThumbEmoji(
  store: Pick<Store, 'sub_types' | 'category_icon'>
): string {
  const subs = Array.isArray(store.sub_types) ? store.sub_types : [];
  if (subs.includes('do-nuong') && subs.includes('lau')) return '\u{1F372}';
  if (subs.includes('do-nuong')) return '\u{1F525}';
  if (subs.includes('lau')) return '\u{1F372}';
  if (subs.includes('an-vat')) return '\u{1F362}';
  if (subs.includes('ao-dai') && !subs.includes('vay-xinh')) return '\u{1F338}';
  return getCategoryEmoji(store.category_icon);
}