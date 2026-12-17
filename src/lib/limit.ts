import { env } from 'cloudflare:workers';

// Counters live in D1, so a limit holds across every Cloudflare location and restart.
export function limiter(name: string, max: number, windowMs: number) {
  const id = (key: string) => `${name}:${key}`;
  return {
    async blocked(key: string) {
      const row = await env.DB.prepare('SELECT n, reset FROM hits WHERE key = ?').bind(id(key)).first<{ n: number; reset: number }>();
      return !!row && row.reset > Date.now() && row.n >= max;
    },
    /** Increment only while under the cap. Returns false when the window is already full. */
    async hit(key: string) {
      const now = Date.now();
      const kid = id(key);
      const under = await env.DB.prepare(
        `UPDATE hits SET n = n + 1 WHERE key = ?1 AND reset >= ?2 AND n < ?3`,
      )
        .bind(kid, now, max)
        .run();
      if ((under.meta?.changes ?? 0) === 1) return true;

      const row = await env.DB.prepare('SELECT n, reset FROM hits WHERE key = ?').bind(kid).first<{ n: number; reset: number }>();
      if (row && row.reset >= now && row.n >= max) return false;

      await env.DB.batch([
        env.DB.prepare(
          `INSERT INTO hits (key, n, reset) VALUES (?1, 1, ?2)
           ON CONFLICT (key) DO UPDATE SET n = 1, reset = ?2`,
        ).bind(kid, now + windowMs),
        env.DB.prepare('DELETE FROM hits WHERE reset < ?').bind(now),
      ]);
      return true;
    },
    clear: async (key: string) => void (await env.DB.prepare('DELETE FROM hits WHERE key = ?').bind(id(key)).run()),
  };
}

// Generous: students on campus Wi-Fi share one IP.
export const applyLimit = limiter('apply', 30, 15 * 60 * 1000);
export const unlockLimit = limiter('itda-unlock', 5, 15 * 60 * 1000);
export const ticketLimit = limiter('ticket', 10, 15 * 60 * 1000);
