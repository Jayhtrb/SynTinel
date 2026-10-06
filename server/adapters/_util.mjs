export const env = (k, d) => process.env[k] ?? d;
export const has = (...keys) => keys.every((k) => !!process.env[k]);

export async function getJson(url, init = {}) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(Number(env('TIMEOUT_MS', 15000))) });
  if (!res.ok) throw new Error(`${new URL(url).host} responded ${res.status} ${res.statusText}`);
  return res.json();
}

/** Maps a tool's 1-5 style priority onto P1-P4. */
export const priority = (v) => {
  const n = parseInt(String(v).replace(/\D/g, ''), 10);
  return n >= 1 && n <= 4 ? `P${n}` : n > 4 ? 'P4' : 'P3';
};

/** Error-rate thresholds (percent) that turn telemetry into a status. */
export const statusFromErrorRate = (pct) =>
  pct >= Number(env('ERROR_RATE_DOWN', 25)) ? 'down' : pct >= Number(env('ERROR_RATE_DEGRADED', 2)) ? 'degraded' : 'healthy';

export const num = (v) => (v === null || v === undefined || v === '' ? null : Number(String(v).replace(/[%,]/g, '')));
