/** Tarayıcı: /brand_marka_paths.json + sunucudaki marka_icon_resolver ile aynı mantık */

export type BrandMarkaPaths = {
  bySlug: Record<string, string>;
  byName: Record<string, string>;
};

let pathsCache: BrandMarkaPaths | null = null;
let inflight: Promise<BrandMarkaPaths | null> | null = null;

export async function fetchBrandMarkaPaths(): Promise<BrandMarkaPaths | null> {
  if (pathsCache) return pathsCache;
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const res = await fetch('/brand_marka_paths.json');
      if (!res.ok) return null;
      pathsCache = (await res.json()) as BrandMarkaPaths;
      return pathsCache;
    } catch {
      return null;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

function markaNameKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLocaleUpperCase('tr-TR');
}

/** Eski kayıtlarda “görsel yok” anlamına gelen dosya. Diskte de yok; logo sayılmamalı. */
function isNoImagePlaceholder(value: string): boolean {
  const path = value.split(/[?#]/)[0].trim();
  const name = path.split('/').pop()?.toLowerCase() || '';
  return (
    name === 'noimage.png' ||
    name === 'no-image.png' ||
    name === 'noimage.jpg' ||
    name === 'noimage.jpeg' ||
    name === 'noimage.webp' ||
    name === 'noimage.gif'
  );
}

/**
 * Güvenli site içi görsel: `/img/` ile başlar, `..` içermez.
 * `/img/marka`, `/img/kategori`, `/img/paket`, `/img/slayt` aynı kuraldan geçer.
 */
function acceptSiteImgPath(path: string): string {
  if (!path.startsWith('/img/')) return '';
  if (path.includes('..') || path.includes('\\') || path.includes('\0')) return '';
  if (isNoImagePlaceholder(path)) return '';
  return path;
}

function asSiteImgPath(pathname: string): string {
  const path = pathname.startsWith('/') ? pathname : `/${pathname}`;
  if (path.includes('..') || path.includes('\\')) return '';
  if (path.startsWith('/img/')) return acceptSiteImgPath(path);
  const idx = path.indexOf('/img/');
  if (idx < 0) return '';
  return acceptSiteImgPath(path.slice(idx));
}

function isDirectImageUrl(url: URL): boolean {
  if (url.username || url.password) return false;
  if (url.pathname.includes('..') || url.pathname.includes('\\')) return false;
  return /\.(png|jpe?g|gif|webp|svg)$/i.test(url.pathname);
}

function normalizeStoredResim(resim: string | null | undefined): string {
  if (resim == null) return '';
  const t = String(resim).trim();
  if (!t || isNoImagePlaceholder(t)) return '';

  if (/^https?:\/\//i.test(t)) {
    try {
      const url = new URL(t);
      if (isNoImagePlaceholder(url.pathname)) return '';
      const sitePath = asSiteImgPath(url.pathname);
      if (sitePath) return sitePath;
      if (isDirectImageUrl(url)) return t;
      return '';
    } catch {
      return '';
    }
  }

  if (t.includes('..') || t.includes('\\') || t.includes('\0')) return '';
  if (t.startsWith('/img/')) return acceptSiteImgPath(t);
  if (t.startsWith('img/')) return acceptSiteImgPath(`/${t}`);
  if (t.startsWith('/marka/')) return acceptSiteImgPath(`/img${t}`);
  if (t.startsWith('marka/')) return acceptSiteImgPath(`/img/${t}`);
  if (!t.includes('/') && /\.(png|jpe?g|gif|webp|svg)$/i.test(t)) {
    return acceptSiteImgPath(`/img/marka/${t}`);
  }
  return '';
}

function computeSlugForMap(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');
}

export function resolveMarkaIconWithPaths(
  kategori_adi: string,
  resim: string | null | undefined,
  paths: BrandMarkaPaths,
): string {
  const fromDb = normalizeStoredResim(resim);
  if (fromDb) return fromDb;

  const name = kategori_adi || '';
  const nameKey = markaNameKey(name);
  if (paths.byName[nameKey]) return paths.byName[nameKey];

  const slug = computeSlugForMap(name);
  if (slug && paths.bySlug[slug]) return paths.bySlug[slug];

  const asciiKey = name.trim().replace(/\s+/g, ' ').toUpperCase();
  if (paths.byName[asciiKey]) return paths.byName[asciiKey];

  return '';
}

/** API'den gelen icon alanı resim yolu değilse isimden /img/marka yolu üret */
export function resolveBrandIconForGrid(
  name: string,
  iconFromApi: string | null | undefined,
  paths: BrandMarkaPaths | null,
): string {
  const icon = String(iconFromApi ?? '').trim();
  if (looksLikeMarkaImageSrc(icon)) return icon;
  if (!paths) return isNoImagePlaceholder(icon) ? '' : icon;
  const resolved = resolveMarkaIconWithPaths(name, null, paths);
  if (resolved) return resolved;
  return isNoImagePlaceholder(icon) ? '' : icon;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function resolveFromKnownBrandInText(text: string, paths: BrandMarkaPaths): string {
  const normalized = text.trim().replace(/\s+/g, ' ');
  if (!normalized) return '';

  const keys = Object.keys(paths.byName).sort((a, b) => b.length - a.length);
  for (const key of keys) {
    const pattern = new RegExp(`(^|\\s)${escapeRegExp(key)}(\\s|$)`, 'i');
    if (pattern.test(normalized)) {
      return paths.byName[key];
    }
  }

  return '';
}

/** Dizin/kategori isimlerinden marka logosunu daha agresif çözer. */
export function resolveDirectoryIconForGrid(
  directoryName: string,
  iconFromApi: string | null | undefined,
  paths: BrandMarkaPaths | null,
  contextBrandName?: string | null,
): string {
  const icon = String(iconFromApi ?? '').trim();
  const placeholder = isNoImagePlaceholder(icon);
  if (looksLikeMarkaImageSrc(icon)) return icon;
  if (!paths) return placeholder ? '' : icon;

  // Yer tutucu, klasörün kendi logosunu kesmesin. Emoji ikonda üst marka önceliği aynı kalır.
  if (placeholder) {
    const own = resolveMarkaIconWithPaths(directoryName, null, paths);
    if (own) return own;
    const fromOwnText = resolveFromKnownBrandInText(directoryName, paths);
    if (fromOwnText) return fromOwnText;
  }

  if (contextBrandName) {
    const fromContext = resolveMarkaIconWithPaths(contextBrandName, null, paths);
    if (fromContext) return fromContext;
  }

  const direct = resolveMarkaIconWithPaths(directoryName, null, paths);
  if (direct) return direct;

  const fromText = resolveFromKnownBrandInText(directoryName, paths);
  if (fromText) return fromText;

  return placeholder ? '' : icon;
}

function looksLikeMarkaImageSrc(s: string): boolean {
  if (!s || typeof s !== 'string') return false;
  const t = s.trim();
  if (!t || isNoImagePlaceholder(t)) return false;
  if (/^https?:\/\//i.test(t) || t.startsWith('//')) return true;
  if (!t.startsWith('/')) return false;
  if (/\/img\//i.test(t)) return true;
  return /\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(t);
}
