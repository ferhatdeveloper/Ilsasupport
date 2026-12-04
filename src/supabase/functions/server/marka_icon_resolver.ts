/**
 * kategoriler.resim boşsa eski MySQL /img/marka yollarını (brand_marka_paths.json)
 * üzerinden kategori adı / slug ile eşleştirir.
 */

const pathsUrl = new URL('./brand_marka_paths.json', import.meta.url);

export type BrandMarkaPaths = {
  bySlug: Record<string, string>;
  byName: Record<string, string>;
};

let brandPathsCache: BrandMarkaPaths | null = null;

export async function getBrandMarkaPaths(): Promise<BrandMarkaPaths> {
  if (brandPathsCache) return brandPathsCache;
  const text = await Deno.readTextFile(pathsUrl);
  brandPathsCache = JSON.parse(text) as BrandMarkaPaths;
  return brandPathsCache;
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
 * noimage yer tutucusu boş döner ki isim/slug eşlemesi çalışsın.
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

/**
 * Veritabanından gelen resim.
 * Dolu ve güvenli yollar durur (`/img/marka`, `/img/kategori`, `/marka/...`, göreli dosya adı).
 * `/img/noimage.png` boş sayılır. Harici görsel URL’si olduğu gibi kalır.
 */
export function normalizeStoredResim(resim: string | null | undefined): string {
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
  // Eski kayıtlar bazen /img öneki olmadan /marka altında duruyor.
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
