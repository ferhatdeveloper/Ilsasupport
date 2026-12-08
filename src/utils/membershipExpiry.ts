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

/**
 * Üyelik bitiş uyarısı ile aynı pencere (SubscriptionExpiryToasts).
 * Bitişine bu kadar takvim günü veya daha az kaldıysa «bitmeye yakın».
 */
export const MEMBERSHIP_EXPIRING_WITHIN_DAYS = 14;

export type MembershipExpiryFilter = 'expired' | 'expiring';

function isAdminOrUnlimitedMembership(user: MembershipUserLike): boolean {
  const role = String(user.role ?? '').toLowerCase();
  const plan = String(user.plan ?? '').toLowerCase();
  if (role === 'admin' || plan === 'admin') return true;
  const ex = readMembershipExpiresAt(user);
  if (!ex) return true;
  return Number.isNaN(new Date(ex).getTime());
}

/** Yerel takvim günü — üyelik bitiş uyarısı ile aynı hesap. */
export function membershipCalendarDaysLeft(expiresAt: string, now = new Date()): number | null {
  const exp = new Date(expiresAt);
  if (Number.isNaN(exp.getTime())) return null;
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const end = new Date(exp);
  end.setHours(0, 0, 0, 0);
  return Math.ceil((end.getTime() - today.getTime()) / 86400000);
}

/**
 * Üyeliği bitmiş veya bitişine az kalmış kayıt.
 * Admin, sınırsız ve bitiş tarihi olmayanlar eşleşmez.
 * «Biten»: bitiş anı geçmiş. «Yakın»: henüz bitmemiş ve takvim günü eşiğin içinde.
 */
export function matchesMembershipExpiryFilter(
  user: MembershipUserLike | null | undefined,
  filter: MembershipExpiryFilter,
  now = new Date(),
): boolean {
  if (!user || isAdminOrUnlimitedMembership(user)) return false;
  const ex = readMembershipExpiresAt(user);
  if (!ex) return false;
  const endMs = new Date(ex).getTime();
  if (Number.isNaN(endMs)) return false;
  const passed = endMs <= now.getTime();
  if (filter === 'expired') return passed;
  if (passed) return false;
  const daysLeft = membershipCalendarDaysLeft(ex, now);
  if (daysLeft == null) return false;
  return daysLeft >= 0 && daysLeft <= MEMBERSHIP_EXPIRING_WITHIN_DAYS;
}
