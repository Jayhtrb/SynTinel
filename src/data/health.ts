import catalogJson from './catalog.json';
import type { Status } from '../lib/status';

export type SvcStatus = 'down' | 'degraded' | 'healthy';
export type ConnectorId = 'servicenow' | 'newrelic' | 'splunk' | 'pagerduty' | 'avaya' | 'verint' | 'tableau' | 'citrix';

export interface CatalogService { id: string; name: string; capability: string; description: string; portfolio: string }

export interface ServiceHealth extends CatalogService {
  status: SvcStatus;
  /** When the current degradation started (ISO). */
  since?: string;
  /** Short business impact, from the incident record when one exists. */
  impact?: string;
  errorRate?: number;
  throughput?: number;
  sources: ConnectorId[];
}

export interface Incident {
  id: string;
  service: string;
  serviceId: string;
  portfolio: string;
  priority: 'P1' | 'P2' | 'P3' | 'P4';
  state: 'Open' | 'Resolved';
  openedAt: string;
  resolvedAt?: string;
  summary: string;
  source: ConnectorId;
  url?: string;
  /** IRC-Managed: a major incident run by the Incident Response Centre (high priority, many users).
   *  false = an incident raised by or for a single user. */
  ircManaged: boolean;
}

export interface HealthData { asOf: string; live: boolean; services: ServiceHealth[]; incidents: Incident[]; unmapped: number }

export const CATALOG = catalogJson as CatalogService[];
/** The portfolios shown, in order. `code` is the short name used on the floor. */
export const PORTFOLIO_DEFS = [
  { name: 'Customer Service', code: 'CS' },
  { name: 'Collections', code: 'CX' },
  { name: 'eChat', code: '' },
  { name: 'Fraud', code: '' },
  { name: 'Risk', code: '' },
  { name: 'Debt Management', code: 'DM' },
];
export const PORTFOLIOS = PORTFOLIO_DEFS.map((p) => p.name);
export const portfolioCode = (name: string) => PORTFOLIO_DEFS.find((p) => p.name === name)?.code ?? '';

export const toStatus = (s: SvcStatus): Status => (s === 'down' ? 'critical' : s === 'degraded' ? 'warning' : 'ok');
export const SVC_LABEL: Record<SvcStatus, string> = { down: 'Down', degraded: 'Degraded', healthy: 'Healthy' };
export const PORTFOLIO_LABEL: Record<SvcStatus, string> = { down: 'Critical', degraded: 'Degraded', healthy: 'Healthy' };
const SEV: Record<SvcStatus, number> = { down: 2, degraded: 1, healthy: 0 };
export const worstSvc = (a: SvcStatus, b: SvcStatus): SvcStatus => (SEV[a] >= SEV[b] ? a : b);
export const sev = (s: SvcStatus) => SEV[s];

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

export interface PortfolioHealth {
  name: string; status: SvcStatus; total: number; down: number; degraded: number;
  affected: ServiceHealth[]; services: ServiceHealth[]; headline: string;
}

/**
 * Portfolio colour rule. One service going down does not turn a portfolio red:
 *   red   = the share of services that are down reaches `criticalDownShare`
 *           (and at least `criticalMinDown` are down, unless every service is down)
 *   amber = anything down or degraded below that
 *   green = everything healthy
 */
export const PORTFOLIO_RULES = { criticalDownShare: 0.25, criticalMinDown: 2 };
export const isCritical = (down: number, total: number) =>
  total > 0 && down > 0 && (down === total || (down >= PORTFOLIO_RULES.criticalMinDown && down / total >= PORTFOLIO_RULES.criticalDownShare));

export function summarise(data: HealthData): PortfolioHealth[] {
  return PORTFOLIOS.map((name) => {
    const services = data.services.filter((s) => s.portfolio === name);
    const affected = services.filter((s) => s.status !== 'healthy').sort((a, b) => sev(b.status) - sev(a.status));
    const down = affected.filter((s) => s.status === 'down').length;
    const caps = [...new Set(affected.map((s) => s.capability.split(':')[0].replace(/ Services?.*$/i, '')))];
    const status: SvcStatus = isCritical(down, services.length) ? 'down' : affected.length ? 'degraded' : 'healthy';
    return {
      name, services, affected, total: services.length, down, degraded: affected.length - down, status,
      headline: services.length === 0 ? 'No services mapped to this portfolio yet' : affected.length === 0 ? 'No customer impact'
        : affected.length === 1 ? (affected[0].impact ?? `${affected[0].name} ${affected[0].status}`)
        : `${caps.slice(0, 3).join(', ')}${caps.length > 3 ? ` +${caps.length - 3} more` : ''} affected`,
    } as PortfolioHealth;
  }).sort((a, b) => sev(b.status) - sev(a.status) || b.affected.length - a.affected.length || Number(b.total > 0) - Number(a.total > 0));
}

/** Incident counts per bucket: hourly for 1 day, daily otherwise. */
export function trend(incidents: Incident[], asOf: string, days: number) {
  const end = new Date(asOf).getTime();
  const hourly = days === 1;
  const step = hourly ? 3600_000 : 86_400_000;
  const n = hourly ? 24 : days;
  const start = Math.floor(end / step) * step - (n - 1) * step;
  const buckets = Array.from({ length: n }, (_, i) => {
    const t = new Date(start + i * step);
    return {
      t: hourly
        ? t.toLocaleTimeString('en-US', { hour: 'numeric', timeZone: 'America/New_York' })
        : t.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
      incidents: 0,
    };
  });
  for (const inc of incidents) {
    const i = Math.floor((new Date(inc.openedAt).getTime() - start) / step);
    if (i >= 0 && i < n) buckets[i].incidents++;
  }
  return buckets;
}

export function duration(fromIso: string, toIso: string) {
  const m = Math.max(0, Math.round((new Date(toIso).getTime() - new Date(fromIso).getTime()) / 60000));
  return m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${Math.floor(m / 1440)}d ${Math.floor((m % 1440) / 60)}h`;
}

/* ---------- sample data (used until connectors are live) ---------- */

const SAMPLE_ASOF = '2026-10-05T17:15:00Z'; // 1:15 PM ET
const SAMPLE_ISSUES: [portfolio: string, service: string, status: SvcStatus, minsAgo: number, impact: string, src: ConnectorId, pri: Incident['priority']][] = [
  ['Customer Service', 'PaymentInfoSvc', 'down', 72, 'Agents cannot process or update cardholder payments.', 'pagerduty', 'P1'],
  ['Customer Service', 'AcctLookupService', 'down', 128, 'Account information is unavailable in Workstation.', 'servicenow', 'P1'],
  ['Customer Service', 'VerifyOTPsvc', 'down', 41, 'OTP verification is failing, so customers cannot be authenticated.', 'pagerduty', 'P2'],
  ['Customer Service', 'OnlineCardActivation', 'down', 165, 'Card activation is not available for customers.', 'servicenow', 'P2'],
  ['Customer Service', 'CreditLookupService', 'degraded', 55, 'Credit line lookups are slow or timing out.', 'newrelic', 'P3'],
  ['Customer Service', 'RewardLookupService', 'degraded', 256, 'Rewards balance lookup is slow.', 'newrelic', 'P3'],
  ['Customer Service', 'getPhoneNumbers', 'degraded', 23, 'Customer phone numbers are intermittently not returned.', 'splunk', 'P3'],
  ['Customer Service', 'memoLookup', 'degraded', 37, 'Account notes load slowly for agents.', 'splunk', 'P3'],
  ['Fraud', 'getFraudUpdate', 'down', 114, 'Fraud case updates are failing.', 'pagerduty', 'P1'],
  ['Fraud', 'UpdateInvestigations', 'down', 96, 'Investigators cannot update open fraud cases.', 'servicenow', 'P2'],
];

// Single-user tickets: one agent or one account affected. These never change a service's health.
const SINGLE_USER = [
  'Agent cannot load account in Workstation',
  'Single account showing stale data',
  'One cardholder unable to complete request',
  'Agent receiving timeout on one screen',
  'User reports error after login',
  'Customer record not refreshing for one agent',
];

function seeded(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807 + 11) % 2147483647) / 2147483647);
}

export function sampleHealth(): HealthData {
  const end = new Date(SAMPLE_ASOF).getTime();
  const iso = (ms: number) => new Date(ms).toISOString();
  const find = (p: string, n: string) => CATALOG.find((s) => s.portfolio === p && s.name === n)!;
  const issues = SAMPLE_ISSUES.map((x) => ({ svc: find(x[0], x[1]), status: x[2], since: iso(end - x[3] * 60000), impact: x[4], src: x[5], pri: x[6] }));

  const services: ServiceHealth[] = CATALOG.map((s) => {
    const hit = issues.find((i) => i.svc.id === s.id);
    return hit
      ? { ...s, status: hit.status, since: hit.since, impact: hit.impact, sources: [hit.src], errorRate: hit.status === 'down' ? 100 : 12.4 }
      : { ...s, status: 'healthy', sources: [] };
  });

  const incidents: Incident[] = [];
  let num = 4182300;
  const push = (svc: CatalogService, openedMs: number, mins: number | null, pri: Incident['priority'], summary: string, source: ConnectorId, ircManaged: boolean) =>
    incidents.push({
      id: `INC${String(num++).padStart(7, '0')}`, service: svc.name, serviceId: svc.id, portfolio: svc.portfolio, priority: pri,
      state: mins === null ? 'Open' : 'Resolved', openedAt: iso(openedMs), resolvedAt: mins === null ? undefined : iso(openedMs + mins * 60000),
      summary, source, ircManaged,
    });

  const r = seeded(20261005);
  // History: affected services fail more often; a few healthy ones had isolated incidents.
  const quiet = ['insertPayment', 'ManageMemoSvc', 'LMLookupSvc', 'getPayoffAmount', 'FDRLoginSvc', 'MWLetterSvc', 'promotionActivity', 'cxUpdate']
    .map((n) => CATALOG.find((s) => s.name === n)!).filter(Boolean);
  const pool = [...issues.map((i) => i.svc), ...issues.map((i) => i.svc), ...quiet, ...CATALOG.filter((_, k) => k % 9 === 0)];
  for (let d = 29; d >= 0; d--) {
    const surge = d >= 8 && d <= 12 ? 1.9 : 1; // a rough week
    const day = end - d * 86400000;
    // IRC-managed major incidents
    for (const i of issues) {
      if (r() < 0.12 * surge) push(i.svc, day - r() * 80000000, 30 + Math.round(r() * 200), r() < 0.35 ? 'P1' : 'P2', `${i.svc.name} outage affecting multiple users`, i.src, true);
    }
    for (const q of quiet) {
      if (r() < 0.02 * surge) push(q, day - r() * 80000000, 25 + Math.round(r() * 90), 'P2', `${q.name} unavailable for multiple users`, 'servicenow', true);
    }
    // Single-user tickets
    const n = Math.round((3 + r() * 5) * surge);
    for (let k = 0; k < n; k++) {
      const svc = pool[Math.floor(r() * pool.length)];
      push(svc, day - r() * 80000000, d === 0 && r() < 0.4 ? null : 30 + Math.round(r() * 600), r() < 0.5 ? 'P4' : 'P3', SINGLE_USER[Math.floor(r() * SINGLE_USER.length)], 'servicenow', false);
    }
  }
  for (const i of issues) push(i.svc, new Date(i.since).getTime(), null, i.pri, i.impact, i.src, i.pri <= 'P2');
  incidents.sort((a, b) => b.openedAt.localeCompare(a.openedAt));
  return { asOf: SAMPLE_ASOF, live: false, services, incidents: incidents.filter((x) => new Date(x.openedAt).getTime() <= end), unmapped: 0 };
}
