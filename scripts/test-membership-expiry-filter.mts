/**
 * node --experimental-strip-types scripts/test-membership-expiry-filter.mts
 */
import {
  MEMBERSHIP_EXPIRING_WITHIN_DAYS,
  matchesMembershipExpiryFilter,
} from '../src/utils/membershipExpiry.ts';

const now = new Date('2026-06-15T12:00:00Z');

function at(days: number, hours = 0): string {
  return new Date(now.getTime() + (days * 24 + hours) * 3600000).toISOString();
}

type Row = {
  label: string;
  user: { role?: string; plan?: string; expiresAt?: string | null };
  expired: boolean;
  expiring: boolean;
};

const rows: Row[] = [
  { label: 'premium dün', user: { plan: 'premium', role: 'user', expiresAt: at(-1) }, expired: true, expiring: false },
  { label: 'premium 1 saat önce', user: { plan: 'premium', role: 'user', expiresAt: at(0, -1) }, expired: true, expiring: false },
  { label: 'premium 2 saat sonra', user: { plan: 'premium', role: 'user', expiresAt: at(0, 2) }, expired: false, expiring: true },
  { label: 'premium 3 gün', user: { plan: 'premium', role: 'user', expiresAt: at(3) }, expired: false, expiring: true },
  { label: 'premium tam eşik', user: { plan: 'free', role: 'user', expiresAt: at(MEMBERSHIP_EXPIRING_WITHIN_DAYS) }, expired: false, expiring: true },
  { label: 'premium eşik+1', user: { plan: 'premium', role: 'user', expiresAt: at(MEMBERSHIP_EXPIRING_WITHIN_DAYS + 1) }, expired: false, expiring: false },
  { label: 'premium süre yok', user: { plan: 'premium', role: 'user', expiresAt: null }, expired: false, expiring: false },
  { label: 'free süre yok', user: { plan: 'free', role: 'user', expiresAt: null }, expired: false, expiring: false },
  { label: 'free geçmiş', user: { plan: 'free', role: 'user', expiresAt: at(-5) }, expired: true, expiring: false },
  { label: 'admin geçmiş tarih', user: { plan: 'admin', role: 'admin', expiresAt: at(-2) }, expired: false, expiring: false },
  { label: 'admin tarihsiz', user: { plan: 'admin', role: 'admin', expiresAt: null }, expired: false, expiring: false },
  { label: 'rol admin plan premium', user: { plan: 'premium', role: 'admin', expiresAt: at(2) }, expired: false, expiring: false },
  { label: 'geçersiz tarih', user: { plan: 'premium', role: 'user', expiresAt: 'yok' }, expired: false, expiring: false },
  { label: 'boş tarih', user: { plan: 'premium', role: 'user', expiresAt: '  ' }, expired: false, expiring: false },
];

let ok = true;
if (MEMBERSHIP_EXPIRING_WITHIN_DAYS !== 14) {
  ok = false;
  console.log(`FAIL eşik ${MEMBERSHIP_EXPIRING_WITHIN_DAYS}, beklenen 14`);
}

for (const row of rows) {
  const expired = matchesMembershipExpiryFilter(row.user, 'expired', now);
  const expiring = matchesMembershipExpiryFilter(row.user, 'expiring', now);
  const pass = expired === row.expired && expiring === row.expiring;
  if (!pass) ok = false;
  console.log(
    `${pass ? 'OK' : 'FAIL'} ${row.label}: expired=${expired} (beklenen ${row.expired}) expiring=${expiring} (beklenen ${row.expiring})`,
  );
}

if (!ok) process.exit(1);
console.log(`Eşik ${MEMBERSHIP_EXPIRING_WITHIN_DAYS} gün. Tüm durumlar geçti.`);
