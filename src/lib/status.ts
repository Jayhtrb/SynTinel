import type { AppLogin, ClientRow } from '../data/types';

export type Status = 'critical' | 'warning' | 'ok' | 'idle';
export type FlagKind = 'sla' | 'staffing' | 'volume' | 'aht' | 'queue' | 'idle';

export interface Flag { kind: FlagKind; status: Status; text: string }

/** Thresholds live here so operations can tune them in one place. */
export const THRESHOLDS = {
  slaTarget: 90, slaFloor: 80,
  staffGapWarn: 0.1, staffGapCrit: 0.25,
  volumeUnusual: 0.4, volumeMinForecast: 10,
  ahtWarn: 0.15, ahtCrit: 0.3,
  adherenceTarget: 85, adherenceFloor: 75,
};

const RANK: Record<Status, number> = { critical: 3, warning: 2, ok: 1, idle: 0 };
export const worst = (a: Status, b: Status): Status => (RANK[a] >= RANK[b] ? a : b);
export const rank = (s: Status) => RANK[s];

export const slaStatus = (v: number | null): Status =>
  v === null ? 'idle' : v < THRESHOLDS.slaFloor ? 'critical' : v < THRESHOLDS.slaTarget ? 'warning' : 'ok';

export const adherenceStatus = (v: number): Status =>
  v < THRESHOLDS.adherenceFloor ? 'critical' : v < THRESHOLDS.adherenceTarget ? 'warning' : 'ok';

export const pctDelta = (actual: number | null, forecast: number | null): number | null =>
  actual === null || forecast === null || forecast === 0 ? null : (actual - forecast) / forecast;

export interface Assessed { row: ClientRow; status: Status; flags: Flag[] }

export function assess(row: ClientRow): Assessed {
  const flags: Flag[] = [];
  const T = THRESHOLDS;

  if (row.slaToday !== null && row.slaToday < T.slaTarget) {
    flags.push({ kind: 'sla', status: slaStatus(row.slaToday), text: `SLA ${row.slaToday.toFixed(1)}% vs ${T.slaTarget}% target` });
  }
  if ((row.callsQueued ?? 0) > 0) {
    flags.push({ kind: 'queue', status: 'warning', text: `${row.callsQueued} waiting in queue` });
  }
  const gap = pctDelta(row.staffActual, row.staffForecast);
  if (gap !== null && -gap >= T.staffGapWarn) {
    flags.push({
      kind: 'staffing', status: -gap >= T.staffGapCrit ? 'critical' : 'warning',
      text: `${(row.staffForecast ?? 0) - (row.staffActual ?? 0)} short of forecast staffing`,
    });
  }
  const vol = pctDelta(row.volActual, row.volForecast);
  if (vol !== null && (row.volForecast ?? 0) >= T.volumeMinForecast && Math.abs(vol) >= T.volumeUnusual) {
    flags.push({ kind: 'volume', status: 'warning', text: `Volume ${vol > 0 ? '+' : ''}${Math.round(vol * 100)}% vs forecast` });
  }
  const aht = pctDelta(row.ahtActual, row.ahtForecast);
  if (aht !== null && (row.ahtActual ?? 0) > 0 && aht >= T.ahtWarn) {
    flags.push({ kind: 'aht', status: aht >= T.ahtCrit ? 'critical' : 'warning', text: `Handle time +${Math.round(aht * 100)}% vs forecast` });
  }

  const noCalls = !row.callsActive && !row.callsQueued && !row.volActual;
  if (noCalls && row.slaToday === null && (row.staffActual === null || (row.volForecast ?? 0) > 0 || row.volActual === 0)) {
    flags.push({ kind: 'idle', status: 'idle', text: 'No call activity' });
  }

  let status: Status = flags.some((f) => f.kind !== 'idle') ? 'ok' : flags.length ? 'idle' : 'ok';
  for (const f of flags) if (f.kind !== 'idle') status = worst(status, f.status);
  return { row, status, flags };
}

export const loginStatus = (l: AppLogin): Status => (l.users === 0 ? 'idle' : l.users < 5 ? 'warning' : 'ok');

export const STATUS_LABEL: Record<Status, string> = {
  critical: 'Critical', warning: 'Watch', ok: 'Healthy', idle: 'Inactive',
};

export const fmt = (v: number | null | undefined, digits = 0) =>
  v === null || v === undefined ? '–' : v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
