import type { ConnectorId } from './health';
import type { Status } from '../lib/status';

export type Platform = 'AWS' | 'Azure';
export interface CitrixPoint { ts: number; sessions: number }
export interface CitrixSite { id: string; platform: Platform; region: string; series: CitrixPoint[] }
export interface CitrixIncident {
  id: string; siteId: string | null; priority: 'P1' | 'P2' | 'P3' | 'P4'; state: 'Open' | 'Resolved';
  openedAt: string; resolvedAt?: string; summary: string; source: ConnectorId; url?: string;
  /** IRC-Managed major incident (true) or a single-user ticket (false). */
  ircManaged: boolean;
}
export interface CitrixData { asOf: string; live: boolean; sites: CitrixSite[]; incidents: CitrixIncident[]; sampleRegions?: string }

/** A site is flagged when sessions fall this far below the same hour one week earlier. */
export const CITRIX_RULES = { degradedDrop: 0.3, downDrop: 0.7, minBaseline: 20 };

const WEEK = 7 * 86400000;

export interface SiteView extends CitrixSite {
  current: number; baseline: number | null; delta: number | null; peak24h: number;
  status: Status; reason: string; open: CitrixIncident[]; incidents: CitrixIncident[];
}

export function analyse(data: CitrixData): SiteView[] {
  return data.sites.map((s) => {
    const last = s.series[s.series.length - 1];
    const current = last?.sessions ?? 0;
    const base = last ? nearest(s.series, last.ts - WEEK) : null;
    const baseline = base && Math.abs(base.ts - (last.ts - WEEK)) <= 2 * 3600000 ? base.sessions : null;
    const delta = baseline && baseline >= CITRIX_RULES.minBaseline ? (current - baseline) / baseline : null;
    const incidents = data.incidents.filter((i) => i.siteId === s.id);
    // Only IRC-managed (major) incidents flag a site; single-user tickets do not.
    const open = incidents.filter((i) => i.state === 'Open' && i.ircManaged);
    const peak24h = Math.max(0, ...s.series.filter((p) => p.ts >= (last?.ts ?? 0) - 86400000).map((p) => p.sessions));

    let status: Status = 'ok';
    let reason = 'Sessions in line with last week';
    if (delta !== null && -delta >= CITRIX_RULES.degradedDrop) {
      status = -delta >= CITRIX_RULES.downDrop ? 'critical' : 'warning';
      reason = `Sessions ${Math.round(-delta * 100)}% below the same hour last week`;
    }
    if (open.length) {
      const dropped = status !== 'ok';
      const n = `${open.length} open major incident${open.length > 1 ? 's' : ''}`;
      if (open.some((i) => i.priority === 'P1')) status = 'critical';
      else if (!dropped) status = 'warning';
      reason = dropped ? `${reason} · ${n}` : n;
    }
    return { ...s, current, baseline, delta, peak24h, status, reason, open, incidents };
  });
}

function nearest(series: CitrixPoint[], ts: number): CitrixPoint | null {
  let best: CitrixPoint | null = null;
  for (const p of series) if (!best || Math.abs(p.ts - ts) < Math.abs(best.ts - ts)) best = p;
  return best;
}

/** Chart rows for one site: sessions plus the value one week earlier. */
export function chartRows(site: CitrixSite, days: number) {
  const end = site.series[site.series.length - 1]?.ts ?? 0;
  const byTs = new Map(site.series.map((p) => [p.ts, p.sessions]));
  return site.series.filter((p) => p.ts >= end - days * 86400000).map((p) => ({ ts: p.ts, sessions: p.sessions, lastWeek: byTs.get(p.ts - WEEK) ?? null }));
}

/* ---------- sample data ---------- */

const SAMPLE_ASOF = Date.UTC(2026, 9, 5, 17, 0); // on the hour, shown with the 1:15 PM ET snapshot
// [platform, region, weekday peak, hour of peak (UTC), UTC offset for weekends]
const SITES: [Platform, string, number, number, number][] = [
  ['AWS', 'Singapore', 2050, 5, 8], ['AWS', 'Mumbai', 1400, 8, 5.5], ['AWS', 'US East', 3200, 17, -4], ['AWS', 'US West', 1100, 20, -7],
  ['Azure', 'Singapore', 450, 5, 8], ['Azure', 'Mumbai', 380, 8, 5.5], ['Azure', 'US East', 900, 17, -4], ['Azure', 'US West', 300, 20, -7],
];
// Dips applied to the curve: [site id, start, end (ms), fraction of sessions kept]
const H = 3600000;
const DIPS: [string, number, number, number][] = [
  ['azure-us-east', SAMPLE_ASOF - 2 * H, SAMPLE_ASOF + H, 0.52],
  ['aws-mumbai', Date.UTC(2026, 9, 1, 6), Date.UTC(2026, 9, 1, 8), 0.45],
  ['aws-singapore', Date.UTC(2026, 8, 26, 3), Date.UTC(2026, 8, 26, 4), 0.7],
];

export function sampleCitrix(): CitrixData {
  const sites: CitrixSite[] = SITES.map(([platform, region, peak, peakHour, offset], n) => {
    const id = `${platform}-${region}`.toLowerCase().replace(/\s+/g, '-');
    const series: CitrixPoint[] = [];
    for (let ts = SAMPLE_ASOF - 21 * 86400000; ts <= SAMPLE_ASOF; ts += H) {
      const d = new Date(ts);
      const local = new Date(ts + offset * H).getUTCDay();
      const weekend = local === 0 || local === 6 ? 0.5 : 1;
      const shape = Math.max(0, Math.cos(((d.getUTCHours() - peakHour) / 24) * Math.PI * 2)) ** 1.3;
      const wobble = 1 + 0.035 * Math.sin(ts / H * 1.7 + n);
      const dip = DIPS.find((x) => x[0] === id && ts >= x[1] && ts <= x[2])?.[3] ?? 1;
      series.push({ ts, sessions: Math.round((peak * 0.12 + peak * 0.88 * shape * weekend) * wobble * dip) });
    }
    return { id, platform, region, series };
  });
  // Pin the two values read from the JTOCC console.
  const pin = (id: string, v: number) => {
    const s = sites.find((x) => x.id === id)!;
    const k = v / s.series[s.series.length - 1].sessions; // rescale the overnight floor so last week stays comparable
    for (const p of s.series) if (p.sessions < v * 1.6 / k) p.sessions = Math.round(p.sessions * k);
  };
  pin('aws-singapore', 298); pin('azure-singapore', 206);

  const iso = (ms: number) => new Date(ms).toISOString();
  const incidents: CitrixIncident[] = [
    { id: 'INC4182390', siteId: 'azure-us-east', priority: 'P2', state: 'Open', openedAt: iso(SAMPLE_ASOF - 95 * 60000), summary: 'Citrix Azure US East: session launches failing, VDAs unregistering', source: 'servicenow', ircManaged: true },
    { id: 'PD-20417', siteId: 'azure-us-east', priority: 'P3', state: 'Open', openedAt: iso(SAMPLE_ASOF - 80 * 60000), summary: 'Citrix Azure US East: logon duration above threshold', source: 'pagerduty', ircManaged: true },
    { id: 'INC4181822', siteId: 'aws-mumbai', priority: 'P2', state: 'Resolved', openedAt: iso(Date.UTC(2026, 9, 1, 6, 5)), resolvedAt: iso(Date.UTC(2026, 9, 1, 8, 20)), summary: 'Citrix AWS Mumbai: StoreFront enumeration slow, sessions dropping', source: 'servicenow', ircManaged: true },
    { id: 'INC4180377', siteId: 'aws-singapore', priority: 'P3', state: 'Resolved', openedAt: iso(Date.UTC(2026, 8, 26, 3, 10)), resolvedAt: iso(Date.UTC(2026, 8, 26, 4, 25)), summary: 'Citrix AWS Singapore: intermittent disconnects', source: 'pagerduty', ircManaged: true },
  ];
  // Single-user Citrix tickets: one agent's desktop or profile, not the platform.
  const SINGLE = ['User unable to launch Citrix desktop', 'Citrix session frozen for one agent', 'Profile not loading in Citrix for one user', 'Agent disconnected from Citrix session'];
  let n = 4182500;
  for (let d = 13; d >= 0; d--) {
    sites.forEach((s, k) => {
      if ((d * 7 + k * 3) % 5 !== 0) return;
      const opened = SAMPLE_ASOF - d * 86400000 - ((k * 37 + d * 11) % 20) * H;
      const resolved = d === 0 && k % 2 === 0 ? undefined : iso(opened + (1 + (k % 4)) * H);
      incidents.push({ id: `INC${n++}`, siteId: s.id, priority: 'P4', state: resolved ? 'Resolved' : 'Open', openedAt: iso(opened), resolvedAt: resolved,
        summary: `Citrix ${s.platform} ${s.region}: ${SINGLE[(d + k) % SINGLE.length]}`, source: 'servicenow', ircManaged: false });
    });
  }
  return { asOf: iso(SAMPLE_ASOF + 15 * 60000), live: false, sites, incidents, sampleRegions: 'Singapore follows the JTOCC charts; other regions are illustrative.' };
}
