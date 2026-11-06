/*
 * Verint "Real-Time Operations Summary" (Tableau), as of Nov 6, 2026 3:15 AM ET.
 * Figures are transcribed from photos of the five Tableau views: Hub level summary,
 * Hub level, Client level, Historical staffing and Unmapped orgs. Where a view was not
 * captured (other hubs, other clients, other days) the values are illustrative and
 * flagged with `illustrative: true` so the UI can say so.
 */

export type HubGroup = 'International' | 'Hybrid' | 'Virtual';

export interface HubRow {
  name: string;
  group: HubGroup;
  employees: number;
  shrinkagePct: number;
  /** null when Verint shows no adherence for the interval (hub not staffed at this hour). */
  adherencePct: number | null;
}

export interface ClientInterval {
  name: string;
  actualStaff: number;
  forecastStaff: number;
  absencePct: number;
  actualCV: number | null;
  forecastCV: number | null;
  actualAHT: number | null;
  forecastAHT: number | null;
}

export interface StaffPoint { t: string; actual: number; forecast: number }

export interface HubDetail {
  hub: HubRow;
  illustrative: boolean;
  adherenceByHour: { h: string; pct: number }[];
  productivityByHour: { h: string; productive: number; shrinkage: number; offPhone: number }[];
  interval: string;
  staffing: { actual: number; forecast: number; absenceCount: number; absencePct: number };
  series: StaffPoint[];
}

export interface SiteRow { site: string; forecast: number; absenceCount: number; actual: number; absencePct: number }
export interface ClientDetail { client: ClientInterval; illustrative: boolean; sites: SiteRow[]; series: StaffPoint[] }

export interface WeeklyRow { name: string; actual: number; forecast: number; absenceCount: number }
export interface WeeklyDay { key: string; label: string; weekday: string; illustrative: boolean; rows: WeeklyRow[] }

export interface VerintData {
  asOf: string;
  intervalLabel: string;
  intervalDate: string;
  view: string;
  kpis: { associatesLoggedIn: number; avgAht: number; callVolume: number; understaffed: number; clients: number };
  hubs: HubRow[];
  clients: ClientInterval[];
  weekly: WeeklyDay[];
  unmapped: { total: number; orgs: string[] };
}

/* ---------- Hub level summary ---------- */

const HUBS: HubRow[] = [
  { name: 'Cebu PH', group: 'International', employees: 1156, shrinkagePct: 10.11, adherencePct: 73.0 },
  { name: 'India', group: 'International', employees: 3089, shrinkagePct: 10.31, adherencePct: 84.4 },
  { name: 'Manila PH', group: 'International', employees: 2079, shrinkagePct: 10.83, adherencePct: 93.6 },
  { name: 'Charlotte', group: 'Hybrid', employees: 473, shrinkagePct: 8.53, adherencePct: 100.0 },
  { name: 'Cincinnati West Chester', group: 'Hybrid', employees: 955, shrinkagePct: 8.96, adherencePct: 100.0 },
  { name: 'Orlando', group: 'Hybrid', employees: 604, shrinkagePct: 8.88, adherencePct: null },
  { name: 'Canton', group: 'Virtual', employees: 110, shrinkagePct: 11.19, adherencePct: null },
  { name: 'Kansas City', group: 'Virtual', employees: 557, shrinkagePct: 10.18, adherencePct: 100.0 },
  { name: 'Phoenix', group: 'Virtual', employees: 590, shrinkagePct: 16.43, adherencePct: 100.0 },
  { name: 'Rapid City', group: 'Virtual', employees: 512, shrinkagePct: 14.39, adherencePct: null },
];

/* ---------- Staffing & volume metrics, 15-minute interval ---------- */

const c = (name: string, a: number, f: number, abs: number, acv: number | null, fcv: number | null, aaht: number | null, faht: number | null): ClientInterval =>
  ({ name, actualStaff: a, forecastStaff: f, absencePct: abs, actualCV: acv, forecastCV: fcv, actualAHT: aaht, forecastAHT: faht });

// Forecast AHT was cut off in the photo from JCP down; those stay null rather than guessed.
const CLIENTS: ClientInterval[] = [
  c('Chevron', 1, 2, 50.0, 2, 2, 396.0, 320.0),
  c('Co Brand', 6, 7, 14.3, 1, 2, 285.0, 303.0),
  c('Credit Solutions', 2, 2, 0.0, 0, 0, null, null),
  c('Customer Solutions', 732, 741, 1.2, null, null, null, null),
  c('DCG', 11, 11, 0.0, 19, 18, 404.0, 360.0),
  c('eChat', 34, 37, 8.1, null, 41, null, 599.0),
  c('Fraud', 33, 33, 0.0, 10, 17, 505.0, 566.0),
  c('JCP', 8, 8, 0.0, 12, 18, 294.0, null),
  c('Lowes', 10, 10, 0.0, 13, 14, 284.0, null),
  c('OnePay', 3, 3, 0.0, 1, 4, 568.0, null),
  c('OnePay Echat', 9, 9, 0.0, null, 4, null, null),
  c('PayPal', 9, 9, 0.0, 12, 11, 317.0, null),
  c('PSCC Consumer', 18, 18, 0.0, null, null, null, null),
  c('PSCC Dealer', 9, 9, 0.0, 2, 2, 152.5, null),
  c('Qurate Retail', 3, 3, 0.0, 0, 3, null, null),
  c("Sam's Club", 25, 25, 0.0, 30, 40, 380.0, null),
  c('TJX', 27, 27, 0.0, 17, 18, 333.0, null),
];

/* ---------- Hub level (India captured; other hubs illustrative) ---------- */

const HOURS = ['12 AM', '1 AM', '2 AM', '3 AM'];
const tenMin = (fromMin: number, n: number) => Array.from({ length: n }, (_, i) => {
  const m = fromMin + i * 10;
  const h = Math.floor(m / 60) % 24;
  return `${((h + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
});

const INDIA: HubDetail = {
  hub: HUBS[1],
  illustrative: false,
  adherenceByHour: [{ h: '12 AM', pct: 82.8 }, { h: '1 AM', pct: 83.8 }, { h: '2 AM', pct: 87.2 }, { h: '3 AM', pct: 81.9 }],
  productivityByHour: [
    { h: '12 AM', productive: 83.21, shrinkage: 16.79, offPhone: 0 },
    { h: '1 AM', productive: 95.78, shrinkage: 4.22, offPhone: 0 },
    { h: '2 AM', productive: 90.21, shrinkage: 9.79, offPhone: 0 },
    { h: '3 AM', productive: 87.32, shrinkage: 12.68, offPhone: 0 },
  ],
  interval: '3:00 AM – 3:15 AM ET',
  staffing: { actual: 970, forecast: 984, absenceCount: 14, absencePct: 1.4 },
  // Read off the "Actual vs Forecast Staffing (current day)" line chart.
  series: tenMin(0, 19).map((t, i) => {
    const base = i < 8 ? 800 + i * 2 : i < 14 ? 830 + (i - 8) * 2 : i < 15 ? 900 : i < 16 ? 975 : 984;
    return { t, forecast: base, actual: i >= 15 ? Math.max(base - 14, 0) : base - 4 };
  }),
};

function seeded(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807 + 11) % 2147483647) / 2147483647);
}
const hash = (s: string) => [...s].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 100000, 7);

export function hubDetail(name: string): HubDetail {
  if (name === 'India') return INDIA;
  const hub = HUBS.find((h) => h.name === name) ?? HUBS[0];
  const r = seeded(hash(name));
  const center = hub.adherencePct ?? 0;
  // International hubs run overnight ET; US hubs are mostly closed at this hour.
  const staffedRatio = hub.group === 'International' ? 0.31 : hub.adherencePct === null ? 0 : 0.04;
  const forecast = Math.round(hub.employees * staffedRatio);
  const absenceCount = Math.round(forecast * (0.01 + r() * 0.04));
  return {
    hub,
    illustrative: true,
    adherenceByHour: hub.adherencePct === null ? [] : HOURS.map((h) => ({ h, pct: Math.min(100, Math.round((center + (r() - 0.5) * 8) * 10) / 10) })),
    productivityByHour: hub.adherencePct === null ? [] : HOURS.map((h) => {
      const shrinkage = Math.round((hub.shrinkagePct + (r() - 0.5) * 6) * 100) / 100;
      const offPhone = Math.round(r() * 2 * 100) / 100;
      return { h, shrinkage, offPhone, productive: Math.round((100 - shrinkage - offPhone) * 100) / 100 };
    }),
    interval: '3:00 AM – 3:15 AM ET',
    staffing: { actual: forecast - absenceCount, forecast, absenceCount, absencePct: forecast ? Math.round((absenceCount / forecast) * 1000) / 10 : 0 },
    series: forecast === 0 ? [] : tenMin(0, 19).map((t, i) => {
      const f = Math.round(forecast * (0.82 + Math.min(i, 15) * 0.012));
      return { t, forecast: f, actual: Math.round(f * (0.97 + r() * 0.025)) };
    }),
  };
}

/* ---------- Client level (eChat captured; other clients illustrative) ---------- */

const ECHAT_SITES: SiteRow[] = [
  { site: 'Hyderabad IN Hub', forecast: 14, absenceCount: 0, actual: 14, absencePct: 0.0 },
  { site: 'Manila PH Hub', forecast: 23, absenceCount: 3, actual: 20, absencePct: 13.0 },
];
const SITE_POOL = ['Hyderabad IN Hub', 'Manila PH Hub', 'Cebu PH Hub'];

export function clientDetail(name: string): ClientDetail {
  const client = CLIENTS.find((x) => x.name === name) ?? CLIENTS[0];
  const flat = (a: number, f: number) => tenMin(15, 4).map((t) => ({ t, actual: a, forecast: f }));
  if (client.name === 'eChat') return { client, illustrative: false, sites: ECHAT_SITES, series: flat(34, 37) };
  const r = seeded(hash(name));
  const n = client.forecastStaff >= 30 ? 3 : client.forecastStaff >= 6 ? 2 : 1;
  const weights = Array.from({ length: n }, () => 0.5 + r());
  const total = weights.reduce((a, b) => a + b, 0);
  let fLeft = client.forecastStaff, aLeft = client.actualStaff;
  const sites = weights.map((w, i) => {
    const last = i === n - 1;
    const forecast = last ? fLeft : Math.round((client.forecastStaff * w) / total);
    const actual = last ? aLeft : Math.min(forecast, Math.round((client.actualStaff * w) / total));
    fLeft -= forecast; aLeft -= actual;
    const absenceCount = Math.max(0, forecast - actual);
    return { site: SITE_POOL[i], forecast, absenceCount, actual, absencePct: forecast ? Math.round((absenceCount / forecast) * 1000) / 10 : 0 };
  }).filter((s) => s.forecast > 0 || s.actual > 0);
  return { client, illustrative: true, sites, series: flat(client.actualStaff, client.forecastStaff) };
}

/* ---------- Historical staffing (Nov 4 captured; other days illustrative) ---------- */

const w = (name: string, actual: number, forecast: number, absenceCount: number): WeeklyRow => ({ name, actual, forecast, absenceCount });
const NOV4: WeeklyRow[] = [
  w('Belk', 44.3, 48, 3.7), w('Blend', 154.4, 162, 7.6), w('CCR', 244.4, 252, 7.6), w('Chevron', 9.0, 9, 0.0),
  w('Co Brand', 69.1, 77, 7.9), w('Consumer Banking', 173.1, 182, 8.9), w('Credit Solutions', 58.1, 63, 4.9),
  w('Customer Solutions', 1711.7, 1769, 57.3), w('D-Tech', 57.2, 61, 3.8), w('DCG', 127.0, 131, 4.0), w('eChat', 281.0, 287, 6.0),
  w('EHD Retail PSCC', 122.7, 134, 11.3), w('Flex PT', 3.0, 3, 0.0), w('Fraud', 506.7, 529, 22.3),
  w('Fraud Inbound Investigation', 38.4, 43, 4.6), w('JCP', 107.1, 110, 2.9), w('Lowes', 197.1, 218, 20.9),
  w('Lowes LAR', 59.3, 63, 3.7), w('MC Cares', 14.6, 17, 2.4), w('Messaging', 67.6, 68, 0.4), w('OnePay', 33.0, 38, 5.0),
  w('OnePay Echat', 45.0, 47, 2.0), w('Overnight', 126.0, 129, 3.0), w('PayPal', 193.7, 198, 4.3), w('PS Dealer', 41.0, 44, 3.0),
  w('PSCC Bilingual', 92.6, 102, 9.4), w('PSCC Consumer', 248.6, 260, 11.4), w('PSCC Dealer', 163.4, 179, 15.8),
  w('PSCC Dealer SPN', 42.4, 46, 3.6), w('Qurate Retail', 40.1, 42, 1.9), w("Sam's Club", 354.3, 370, 15.7),
];

const DAYS: [string, string, string][] = [
  ['2026-10-30', 'Oct 30', 'Fri'], ['2026-10-31', 'Oct 31', 'Sat'], ['2026-11-01', 'Nov 1', 'Sun'], ['2026-11-02', 'Nov 2', 'Mon'],
  ['2026-11-03', 'Nov 3', 'Tue'], ['2026-11-04', 'Nov 4', 'Wed'], ['2026-11-05', 'Nov 5', 'Thu'],
];

const WEEKLY: WeeklyDay[] = DAYS.map(([key, label, weekday]) => {
  if (key === '2026-11-04') return { key, label, weekday, illustrative: false, rows: NOV4 };
  const r = seeded(hash(key));
  const weekend = weekday === 'Sat' || weekday === 'Sun' ? 0.62 : 1;
  return {
    key, label, weekday, illustrative: true,
    rows: NOV4.map((x) => {
      const forecast = Math.max(0, Math.round(x.forecast * weekend * (0.95 + r() * 0.1)));
      const absenceCount = Math.round(forecast * (x.absenceCount / Math.max(1, x.forecast)) * (0.6 + r() * 0.9) * 10) / 10;
      return { name: x.name, forecast, absenceCount, actual: Math.max(0, Math.round((forecast - absenceCount) * 10) / 10) };
    }),
  };
});

/* ---------- Unmapped organisations ---------- */

// 39 in Verint; the 14 below were visible in the photo.
const UNMAPPED = [
  'OPS COMPLAINTS BACK OFFICE HYD N KUMAR', 'OPS CS CWC QURATE J KAHLER', 'OPS CS HYD DCG', 'OPS CS HYD ECHAT',
  'OPS CS HYD JCP M DCRUZ', 'OPS CS HYD ONEPAY ECHAT', 'OPS CS HYD ONEPAY I UNGER', 'OPS CS HYD ONEPAY M SAFEEULLAH',
  'OPS CS HYD ONEPAY V SURYADEVARA', 'OPS CS HYD PAYPAL T MUNIGALA', 'OPS CS HYD PAYPAL T PATHA', 'OPS CS MLA CHEV J BACOLOD',
  'OPS CS MLA DCG J BACOLOD', 'OPS CS MLA LOWES P GALANG',
];

export function sampleVerint(): VerintData {
  return {
    asOf: '2026-11-06T08:15:00Z',
    intervalLabel: '12:15 AM – 12:30 AM ET',
    intervalDate: 'Nov 6, 2026',
    view: '15-minute interval',
    kpis: { associatesLoggedIn: 940, avgAht: 359.3, callVolume: 119, understaffed: 4, clients: 17 },
    hubs: HUBS,
    clients: CLIENTS,
    weekly: WEEKLY,
    unmapped: { total: 39, orgs: UNMAPPED },
  };
}

/* ---------- rules ---------- */

/** Verint's colour scale runs 70% (red) to 95% (green). */
export const VERINT_RULES = { adherenceFloor: 75, adherenceTarget: 80, absenceWarn: 10, ahtOverWarn: 0.15, shortfallCrit: 0.2 };

export type Tone = 'critical' | 'warning' | 'ok' | 'idle';
export const adherenceTone = (v: number | null): Tone =>
  v === null ? 'idle' : v < VERINT_RULES.adherenceFloor ? 'critical' : v < VERINT_RULES.adherenceTarget ? 'warning' : 'ok';

export interface ClientFlags { tone: Tone; short: number; reasons: string[] }
export function clientFlags(x: ClientInterval): ClientFlags {
  const reasons: string[] = [];
  let tone: Tone = 'ok';
  const short = x.forecastStaff - x.actualStaff;
  if (short > 0) {
    const crit = x.forecastStaff > 0 && short / x.forecastStaff >= VERINT_RULES.shortfallCrit;
    tone = crit ? 'critical' : 'warning';
    reasons.push(`${short} short of forecast staffing`);
  }
  if (x.absencePct >= VERINT_RULES.absenceWarn) {
    if (tone === 'ok') tone = 'warning';
    reasons.push(`Absence ${x.absencePct.toFixed(1)}%`);
  }
  if (x.actualAHT && x.forecastAHT && (x.actualAHT - x.forecastAHT) / x.forecastAHT >= VERINT_RULES.ahtOverWarn) {
    if (tone === 'ok') tone = 'warning';
    reasons.push(`Handle time ${Math.round(((x.actualAHT - x.forecastAHT) / x.forecastAHT) * 100)}% over forecast`);
  }
  return { tone, short, reasons };
}

/** Employee-weighted adherence across hubs that reported this interval. */
export function weightedAdherence(hubs: HubRow[]) {
  const live = hubs.filter((h) => h.adherencePct !== null);
  const emp = live.reduce((a, h) => a + h.employees, 0);
  return { value: emp ? live.reduce((a, h) => a + h.employees * (h.adherencePct ?? 0), 0) / emp : null, reporting: live.length };
}
