import { getBearerForApi } from './secureApi';

/**
 * Premium satış popup ve indirme kilidi.
 * true = yalnızca premium/admin indirebilir.
 */
export const PREMIUM_UPSELL_ENABLED = true;

/** Premium satış popup'ını aç (pasifken hiçbir şey yapmaz) */
export function openPremiumUpsell(onShowPremium?: () => void): void {
  if (PREMIUM_UPSELL_ENABLED && onShowPremium) onShowPremium();
}

/** Yönetici hesabı (role veya plan) */
export function isAdminUser(
  user: { role?: string; plan?: string } | null | undefined,
): boolean {
  if (!user) return false;
  return user.role === 'admin' || user.plan === 'admin';
}

/** İstemci: aktif premium veya admin */
export function isPremiumMember(
  user: { plan?: string; role?: string; expiresAt?: string | null } | null | undefined,
): boolean {
  if (!user) return false;
  if (user.role === 'admin' || user.plan === 'admin') return true;
  if (user.plan !== 'premium') return false;
  const ex = readMembershipExpiresAt(user);
  if (!ex) return false;
  return new Date(ex).getTime() > Date.now();
}

export function canDownloadFiles(
  user: { plan?: string; role?: string; expiresAt?: string | null } | null | undefined,
  accessToken: string | null | undefined,
): boolean {
  if (!getBearerForApi(accessToken)) return false;
  if (!PREMIUM_UPSELL_ENABLED) return true;
  return isPremiumMember(user);
}

type MembershipUserLike = {
  role?: string;
  plan?: string;
  expiresAt?: string | null;
  expires_at?: string | null;
  premiumExpiresAt?: string | null;
};

function readMembershipExpiresAt(user: MembershipUserLike): string | null {
  const raw = user.expiresAt ?? user.expires_at ?? user.premiumExpiresAt;
  return typeof raw === 'string' && raw.trim() ? raw.trim() : null;
}

type MembershipLabelFn = (key: string, params?: Record<string, string | number>) => string;

/** Üst çubukta üye adının yanında gösterilecek kalan süre metni */
export function formatMembershipRemainingLabel(
  user: MembershipUserLike | null | undefined,
  t?: MembershipLabelFn,
): string | null {
  const tr = t ?? ((key: string, params?: Record<string, string | number>) => {
    const fallback: Record<string, string> = {
      'membership.unlimited': 'Sınırsız',
      'membership.expired': 'süresi doldu',
      'membership.expiresToday': 'bugün bitiyor',
      'membership.oneDayLeft': '1 gün kaldı',
      'membership.daysLeft': '{days} gün kaldı',
    };
    let text = fallback[key] ?? key;
    if (params) {
      for (const [k, v] of Object.entries(params)) text = text.replaceAll(`{${k}}`, String(v));
    }
    return text;
  });
  if (!user) return null;
  const role = String(user.role ?? '').toLowerCase();
  const plan = String(user.plan ?? '').toLowerCase();
  const isAdmin = role === 'admin' || plan === 'admin';
  const ex = readMembershipExpiresAt(user);
  if (!ex) {
    if (isAdmin) return tr('membership.unlimited');
    return null;
  }
  const days = Math.ceil((new Date(ex).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (days < 0) return tr('membership.expired');
  if (days === 0) return tr('membership.expiresToday');
  if (days === 1) return tr('membership.oneDayLeft');
  return tr('membership.daysLeft', { days });
}
