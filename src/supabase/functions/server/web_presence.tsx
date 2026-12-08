/**
 * Web oturum varlığı + hafif çevrimiçi nabız.
 * Çevrimiçi göstergesi `user_online` tablosuna dayanır (KV tarama yok).
 */
import { getSql } from './pg_client.ts';
import { getSiteSettings } from './site_settings.tsx';

/** Nabız / son aktivite penceresi — istemci ~45–90 sn’de bir ping atar */
const ONLINE_WINDOW_MINUTES = 15;

let onlineSummaryCache: { at: number; value: GlobalOnlineSummary } | null = null;
const ONLINE_SUMMARY_TTL_MS = 12_000;

let lastStaleCleanupAt = 0;
const STALE_CLEANUP_MIN_MS = 60_000;

export type GlobalOnlineSummary = {
  onlineUsers: number;
  onlineUserIds: string[];
  webSessions: number;
  webUsers: number;
  kvSessions: number;
  sqlSessions: number;
  totalConnections: number;
};

export async function ensureUserOnlineSchema(): Promise<void> {
  const s = getSql();
  await s.unsafe(`
    CREATE TABLE IF NOT EXISTS user_online (
      user_id UUID PRIMARY KEY,
      last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      channel TEXT NOT NULL DEFAULT 'web'
    )
  `);
  await s.unsafe(`
    CREATE INDEX IF NOT EXISTS idx_user_online_seen
      ON user_online (last_seen_at DESC)
  `);
}

/** Görüntüleme için tek satır upsert — çok hafif */
export async function touchUserOnline(userId: string, channel = 'web'): Promise<void> {
  await ensureUserOnlineSchema();
  const s = getSql();
  const ch = String(channel || 'web').slice(0, 32);
  await s`
    INSERT INTO user_online (user_id, last_seen_at, channel)
    VALUES (${userId}::uuid, NOW(), ${ch})
    ON CONFLICT (user_id) DO UPDATE
      SET last_seen_at = NOW(),
          channel = EXCLUDED.channel
  `;
  onlineSummaryCache = null;
}

export async function countActiveWebSessions(userId: string): Promise<number> {
  const s = getSql();
  const rows = await s`
    SELECT COUNT(*)::int AS c FROM web_presence_sessions
    WHERE user_id = ${userId}::uuid AND ended_at IS NULL
      AND last_seen_at > NOW() - INTERVAL '15 minutes'
  `;
  return Number(rows[0]?.c ?? 0);
}

export async function canOpenWebSession(
  userId: string,
  userMaxSessions?: number,
): Promise<{
  allowed: boolean;
  max: number;
  active: number;
}> {
  const settings = await getSiteSettings();
  const siteMax = Math.min(50, Math.max(1, Math.floor(settings.web_max_concurrent_sessions) || 1));
  const userMax =
    userMaxSessions != null && Number.isFinite(userMaxSessions)
      ? Math.min(50, Math.max(1, Math.floor(userMaxSessions)))
      : null;
  const max = userMax != null ? userMax : siteMax;
  const active = await countActiveWebSessions(userId);
  return { allowed: active < max, max, active };
}

export async function startWebPresence(opts: {
  userId: string;
  sessionKey: string;
  ipAddress: string;
  userAgent?: string;
  deviceId?: string;
}): Promise<string> {
  const s = getSql();
  const rows = await s`
    INSERT INTO web_presence_sessions (user_id, session_key, ip_address, user_agent, device_id)
    VALUES (
      ${opts.userId}::uuid,
      ${opts.sessionKey},
      ${opts.ipAddress},
      ${opts.userAgent ?? null},
      ${opts.deviceId ?? null}
    )
    RETURNING id::text
  `;
  await touchUserOnline(opts.userId, 'web').catch(() => undefined);
  return String(rows[0]?.id ?? '');
}

export async function touchWebPresence(sessionKey: string, userId: string): Promise<boolean> {
  const s = getSql();
  const rows = await s`
    UPDATE web_presence_sessions
    SET last_seen_at = NOW()
    WHERE session_key = ${sessionKey}
      AND user_id = ${userId}::uuid
      AND ended_at IS NULL
    RETURNING id
  `;
  if (rows.length > 0) {
    await touchUserOnline(userId, 'web').catch(() => undefined);
  }
  return rows.length > 0;
}

export async function endWebPresence(
  sessionKey: string,
  userId: string,
  reason: string,
): Promise<void> {
  const s = getSql();
  await s`
    UPDATE web_presence_sessions
    SET ended_at = NOW(), end_reason = ${reason}
    WHERE session_key = ${sessionKey}
      AND user_id = ${userId}::uuid
      AND ended_at IS NULL
  `;
}

export async function endAllWebPresenceForUser(userId: string, reason: string): Promise<void> {
  const s = getSql();
  await s`
    UPDATE web_presence_sessions
    SET ended_at = NOW(), end_reason = ${reason}
    WHERE user_id = ${userId}::uuid AND ended_at IS NULL
  `;
}

export async function endStaleWebPresence(): Promise<number> {
  const now = Date.now();
  if (now - lastStaleCleanupAt < STALE_CLEANUP_MIN_MS) return 0;
  lastStaleCleanupAt = now;

  const settings = await getSiteSettings();
  const sec = settings.web_session_heartbeat_seconds;
  const s = getSql();
  const rows = await s`
    UPDATE web_presence_sessions
    SET ended_at = NOW(), end_reason = 'timeout'
    WHERE ended_at IS NULL
      AND last_seen_at < NOW() - (${sec * 3}::int * INTERVAL '1 second')
    RETURNING id
  `;
  return rows.length;
}

/** Admin panel — çevrimiçi kullanıcı / oturum özeti (hafif, önbellekli) */
export async function getGlobalOnlineSummary(): Promise<GlobalOnlineSummary> {
  const cached = onlineSummaryCache;
  if (cached && Date.now() - cached.at < ONLINE_SUMMARY_TTL_MS) {
    return cached.value;
  }

  await ensureUserOnlineSchema();
  void endStaleWebPresence().catch(() => undefined);

  const s = getSql();
  const windowMin = ONLINE_WINDOW_MINUTES;

  const onlineRows = await s`
    SELECT DISTINCT uid FROM (
      SELECT user_id::text AS uid
      FROM user_online
      WHERE last_seen_at > NOW() - (${windowMin}::int * INTERVAL '1 minute')
      UNION
      SELECT user_id::text AS uid
      FROM web_presence_sessions
      WHERE ended_at IS NULL
        AND last_seen_at > NOW() - (${windowMin}::int * INTERVAL '1 minute')
      UNION
      SELECT user_id::text AS uid
      FROM sessions
      WHERE is_active = true
        AND last_activity > NOW() - (${windowMin}::int * INTERVAL '1 minute')
    ) t
  `;

  const webAgg = await s`
    SELECT
      COUNT(*)::int AS sessions,
      COUNT(DISTINCT user_id)::int AS users
    FROM web_presence_sessions
    WHERE ended_at IS NULL
      AND last_seen_at > NOW() - (${windowMin}::int * INTERVAL '1 minute')
  `;
  const sqlAgg = await s`
    SELECT COUNT(*)::int AS sessions
    FROM sessions
    WHERE is_active = true
      AND last_activity > NOW() - (${windowMin}::int * INTERVAL '1 minute')
  `;

  const onlineUserIds = (onlineRows || []).map((r) => String(r.uid)).filter(Boolean);
  const webSessions = Number(webAgg[0]?.sessions ?? 0);
  const webUsers = Number(webAgg[0]?.users ?? 0);
  const sqlSessions = Number(sqlAgg[0]?.sessions ?? 0);

  const value: GlobalOnlineSummary = {
    onlineUsers: onlineUserIds.length,
    onlineUserIds,
    webSessions,
    webUsers,
    kvSessions: 0,
    sqlSessions,
    totalConnections: webSessions + sqlSessions,
  };
  onlineSummaryCache = { at: Date.now(), value };
  return value;
}

/** Tek web oturumunu sonlandır (admin) */
export async function adminKickWebPresence(presenceId: string): Promise<{
  userId: string | null;
  sessionKey: string | null;
}> {
  const s = getSql();
  const rows = await s`
    SELECT user_id::text AS user_id, session_key
    FROM web_presence_sessions
    WHERE id = ${presenceId}::uuid AND ended_at IS NULL
    LIMIT 1
  `;
  if (!rows.length) return { userId: null, sessionKey: null };
  const userId = String(rows[0].user_id);
  const sessionKey = String(rows[0].session_key ?? '');
  await s`
    UPDATE web_presence_sessions
    SET ended_at = NOW(), end_reason = 'admin_kick'
    WHERE id = ${presenceId}::uuid AND ended_at IS NULL
  `;
  if (sessionKey) {
    try {
      const kv = await import('./kv_store.tsx');
      await kv.del(sessionKey).catch(() => undefined);
    } catch {
      /* ignore */
    }
  }
  onlineSummaryCache = null;
  return { userId, sessionKey: sessionKey || null };
}
