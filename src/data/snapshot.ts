import type { AppName, ClientRow, Hub, ServiceRow, Snapshot, TrendPoint, TrendSeries } from './types';

/*
 * Sample snapshot transcribed from the legacy JTOCC console and the Verint
 * "Real-Time Operations Summary" workbook (as of Oct 5, 2026, 1:15 PM ET).
 * Replace `getSnapshot` with real API calls; the UI only depends on the Snapshot type.
 */

type W = [number | null, number | null, number | null, number | null, number | null, number | null, number | null];
const c = (
  name: string, app: AppName,
  tel: [number, number, number | null] | null,
  wf: W | null,
  queue?: string,
): ClientRow => ({
  id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  name, app, queue,
  callsQueued: tel ? tel[0] : null,
  callsActive: tel ? tel[1] : null,
  slaToday: tel ? tel[2] : null,
  staffActual: wf ? wf[0] : null,
  staffForecast: wf ? wf[1] : null,
  absencePct: wf ? wf[2] : null,
  ahtActual: wf ? wf[3] : null,
  ahtForecast: wf ? wf[4] : null,
  volActual: wf ? wf[5] : null,
  volForecast: wf ? wf[6] : null,
});

const CLIENTS: ClientRow[] = [
  c('PayPal', 'Customer Service', [1, 9, 80.8], [70, 106, 29.2, 410, 331, 74, 78], 'PAYPAL_ALL'),
  c('Amazon', 'Customer Service', [0, 8, 97.7], null, 'Amazon_ALL'),
  c('American Eagle', 'Customer Service', [0, 0, 90.0], null, 'Amer_Eagle_Comb'),
  c('At Home', 'Customer Service', [0, 0, 100.0], null, 'AtHome_DC_PL_All'),
  c('Belk', 'Customer Service', [0, 0, 94.4], [36, 49, 26.5, 338, 304, 62, 89], 'Belk_CMB'),
  c('Allegro Dealer', 'Customer Service', [0, 0, null], null, 'Allegro_Dealer'),
  c('Bank Deposits', 'Deposit', [0, 0, null], null, 'Bank_Deposits_All'),
  c('CNB', 'Customer Service', [0, 0, null], null, 'CNB_ALL'),
  c('Cathay', 'Customer Service', [0, 0, null], null, 'Cathay_DC_All'),
  c('CheapOair', 'Customer Service', [0, 0, null], null, 'CheapO_CMB'),
  c('Fraud', 'Fraud', null, [172, 239, 28.0, 393, 399, 203, 161]),
  c('PS Consumer & Health Care', 'Customer Service', null, [156, 200, 22.0, 255, 330, 119, 230]),
  c("Sam's Club", 'Customer Service', null, [150, 186, 19.4, 303, 326, 88, 241]),
  c('Lowes', 'Customer Service', null, [116, 153, 24.2, 341, 352, 13, 18]),
  c('Retail Bilingual', 'Customer Service', null, [88, 114, 22.8, 338, 370, 150, 93]),
  c('JC Penney', 'Customer Service', null, [65, 76, 14.5, 302, 307, 68, 75]),
  c('Specialty Group', 'Customer Service', null, [59, 66, 10.6, null, null, 0, 44]),
  c('PS Dealer / CC Dealer', 'Customer Service', null, [58, 64, 9.8, 0, 212, 0, 1]),
  c('TJX', 'Customer Service', null, [55, 72, 23.6, 314, 307, 6, 104]),
  c('DCG', 'Customer Service', null, [53, 65, 18.5, 334, 294, 68, 110]),
  c('Consumer Banking', 'Deposit', null, [51, 74, 31.1, 508, 435, 53, 52]),
  c('Customer Solutions', 'Customer Service', null, [45, 55, 18.2, null, null, null, null]),
  c('Secured Installments', 'Customer Service', null, [40, 45, 11.1, 0, 248, 0, 50]),
  c('CoBrand', 'Customer Service', null, [35, 46, 23.9, 363, 271, 5, 12]),
  c('Commercial', 'Customer Service', null, [33, 35, 5.7, 352, 348, 28, 28]),
];

const HUBS: Hub[] = [
  { name: 'Cebu PH', group: 'International', employees: 1955, shrinkagePct: 8.59, adherencePct: 80.0 },
  { name: 'India', group: 'International', employees: 3328, shrinkagePct: 8.86, adherencePct: 75.3 },
  { name: 'Manila PH', group: 'International', employees: 2519, shrinkagePct: 8.75, adherencePct: 84.2 },
  { name: 'Charlotte', group: 'Hybrid', employees: 532, shrinkagePct: 7.75, adherencePct: 76.6 },
  { name: 'Cincinnati West Chester', group: 'Hybrid', employees: 1089, shrinkagePct: 9.8, adherencePct: 80.7 },
  { name: 'Altamonte Springs', group: 'Hybrid', employees: 950, shrinkagePct: 6.22, adherencePct: 73.1 },
  { name: 'Canton', group: 'Virtual', employees: 517, shrinkagePct: 4.95, adherencePct: 71.9 },
  { name: 'Kansas City', group: 'Virtual', employees: 534, shrinkagePct: 8.03, adherencePct: 76.8 },
  { name: 'Phoenix', group: 'Virtual', employees: 851, shrinkagePct: 8.74, adherencePct: 77.4 },
];

const SERVICES: ServiceRow[] = [
  { service: 'insertPayment', capability: 'Payment', errorCount: 2.054, throughput: 1106, errorRate: 0 },
  { service: 'MWLookupService', capability: 'Payment', errorCount: 0.173, throughput: 59, errorRate: 0 },
  { service: 'AcctPaymentSvc', capability: 'Payment', errorCount: 0.166, throughput: 168503, errorRate: 0 },
  { service: 'getRewards', capability: 'Payment', errorCount: 0.061, throughput: 7, errorRate: 0 },
  { service: 'PromiseToPaySvc', capability: 'Payment', errorCount: 0.004, throughput: 48, errorRate: 0 },
  { service: 'PaymentInfoSvc', capability: 'Payment', errorCount: 0.004, throughput: 60, errorRate: 0 },
  { service: 'PurgatoryAutopaySvc', capability: 'Payment', errorCount: 0.003, throughput: 60, errorRate: 0 },
  { service: 'ManageAutoPaySvc', capability: 'Payment', errorCount: 0.001, throughput: 60, errorRate: 0 },
];

/* ---------- trend series ---------- */

const halfHours = (startMin: number, n: number, step = 30) =>
  Array.from({ length: n }, (_, i) => {
    const m = (startMin + i * step) % 1440;
    const h = Math.floor(m / 60), mm = m % 60;
    return `${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  });

const zip = (labels: string[], cols: Record<string, (number | null)[]>): TrendPoint[] =>
  labels.map((t, i) => {
    const p: TrendPoint = { t };
    for (const k of Object.keys(cols)) p[k] = cols[k][i] ?? null;
    return p;
  });

const vistaLogins = [560, 760, 420, 330, 610, 690, 280, 810, 850, 430, 890, 640, 600, 830, 310, 620, 930, 770, 960, 430, 310, 520, 800, 640, 720, 480, 710, 700, 640, 720, 780, 900, 180];
const vistaPays = [120, 380, 250, 150, 200, 430, 390, 140, 520, 240, 150, 180, 280, 490, 150, 450, 290, 520, 310, 480, 380, 340, 480, 560, 190, 330, 380, 440, 270, 310, 480, 700, 150];

const staffing = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 27, 29, 30, 31, 89, 97, 95, 99, 251, 270, 296, 296, 404, 422, 420, 409, 536, 536, 539, 530, 582, 587, 582, 590, 635, 619];

const ahtTimes = ['5:00 AM', '5:15 AM', '5:30 AM', '6:15 AM', '6:45 AM', '7:15 AM', '7:45 AM', '8:00 AM', '8:45 AM', '9:15 AM', '9:45 AM', '10:15 AM', '10:45 AM', '11:15 AM', '11:45 AM', '12:15 PM', '1:00 PM'];
const aht = [386.0, 405.0, 405.0, 323.3, 318.0, 271.2, 269.6, 350.5, 354.4, 359.5, 387.8, 402.2, 399.3, 413.8, 432.3, 424.9, 433.4];

const hours = ['12 AM', '1 AM', '2 AM', '3 AM', '4 AM', '5 AM', '6 AM', '7 AM', '8 AM', '9 AM', '10 AM', '11 AM', '12 PM', '1 PM'];
const adherence = [96.0, 92.7, 91.7, 81.4, 66.2, 77.0, 69.6, 85.1, 84.0, 80.7, 77.8, 77.9, 80.8, 75.4];
const productive = [90.45, 90.58, 91.97, 99.7, 90.09, 90.86, 94.79, 88.11, 82.97, 80.12, 75.04, 74.97, 72.01, 72.66];

/** Daily concurrency curve: weekday peaks near `peak`, weekend peaks near half of it. */
function citrix(peakAws: number, peakAzure: number): TrendPoint[] {
  const out: TrendPoint[] = [];
  const start = Date.UTC(2026, 8, 22);
  for (let i = 0; i < 14 * 6; i++) {
    const d = new Date(start + i * 4 * 3600_000);
    const dow = d.getUTCDay();
    const weekend = dow === 6 || dow === 0;
    const shape = Math.max(0, Math.sin(((d.getUTCHours() - 2) / 24) * Math.PI * 2)) ** 1.4;
    const k = weekend ? 0.5 : 1;
    const wob = 1 + 0.04 * Math.sin(i * 1.7);
    out.push({
      t: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }) + ` ${String(d.getUTCHours()).padStart(2, '0')}:00`,
      aws: Math.round((60 + peakAws * shape * k) * wob),
      azure: Math.round((70 + peakAzure * shape * k) * wob),
    });
  }
  return out;
}

const TRENDS: TrendSeries[] = [
  {
    key: 'vista', label: 'Logins & payments', unit: 'count', source: 'Vista business capabilities',
    lines: [{ key: 'logins', label: 'Login count' }, { key: 'payments', label: 'Payment count' }],
    points: zip(halfHours(19 * 60 + 7, vistaLogins.length, 20), { logins: vistaLogins, payments: vistaPays }),
  },
  {
    key: 'aht', label: 'Handle time', unit: 'sec', source: 'Verint · Cebu PH hub',
    lines: [{ key: 'aht', label: 'Avg AHT actual' }], domain: [200, 'auto'],
    points: zip(ahtTimes, { aht }),
  },
  {
    key: 'staffing', label: 'Staffing', unit: 'associates', source: 'Verint · Cebu PH hub',
    lines: [{ key: 'staff', label: 'Actual staffing' }],
    points: zip(halfHours(3 * 60 + 17, staffing.length, 15), { staff: staffing }),
  },
  {
    key: 'adherence', label: 'Adherence', unit: '%', source: 'Verint · Cebu PH hub',
    lines: [{ key: 'adherence', label: 'Adherence %' }, { key: 'productive', label: 'Productive %' }],
    reference: { value: 85, label: 'Target 85%' }, domain: [60, 100],
    points: zip(hours, { adherence, productive }),
  },
  {
    key: 'citrix', label: 'Citrix sessions', unit: 'sessions', source: 'Citrix Cloud · Singapore, 14 days',
    lines: [{ key: 'aws', label: 'AWS Singapore' }, { key: 'azure', label: 'Azure Singapore' }],
    points: citrix(2050, 450),
  },
];

/* ---------- date handling ---------- */

export const DATE_OPTIONS = Array.from({ length: 7 }, (_, i) => {
  const d = new Date(Date.UTC(2026, 9, 5 - i));
  return {
    key: d.toISOString().slice(0, 10),
    label: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }),
    offset: i,
  };
});

/** Small deterministic generator so earlier days look different but stable. */
function rng(seed: number) {
  let s = seed * 9301 + 49297;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}
const vary = (v: number | null, r: () => number, spread: number, max = Infinity, digits = 0) => {
  if (v === null) return null;
  const n = Math.min(max, Math.max(0, v * (1 + (r() - 0.5) * spread)));
  const f = 10 ** digits;
  return Math.round(n * f) / f;
};

export function getSnapshot(dateKey: string): Snapshot {
  const opt = DATE_OPTIONS.find((d) => d.key === dateKey) ?? DATE_OPTIONS[0];
  const latest = opt.offset === 0;
  const r = rng(opt.offset + 3);
  const clients = latest ? CLIENTS : CLIENTS.map((x) => ({
    ...x,
    callsQueued: x.callsQueued === null ? null : Math.round(r() * 3 * (x.callsActive ? 1 : 0)),
    callsActive: vary(x.callsActive, r, 0.8),
    slaToday: vary(x.slaToday, r, 0.14, 100, 1),
    staffActual: vary(x.staffActual, r, 0.2),
    absencePct: vary(x.absencePct, r, 0.4, 100, 1),
    ahtActual: vary(x.ahtActual, r, 0.2),
    volActual: vary(x.volActual, r, 0.5),
  }));
  const sum = (f: (x: ClientRow) => number | null) => clients.reduce((a, x) => a + (f(x) ?? 0), 0);
  const measured = clients.filter((x) => x.staffForecast !== null);
  const gaps = measured.map((x) => ({ client: x.name, gap: (x.staffForecast ?? 0) - (x.staffActual ?? 0) })).sort((a, b) => b.gap - a.gap);

  return {
    dateKey: opt.key,
    dateLabel: opt.label,
    asOf: latest ? 'Oct 5, 2026 · 1:15 PM ET' : `${opt.label} · end of day`,
    isLatest: latest,
    activeUsers: latest ? 3 : 2 + Math.round(r() * 6),
    overall: latest
      ? { callsQueued: 1, callsActive: 66, slaToday: 83.9 }
      : { callsQueued: sum((x) => x.callsQueued), callsActive: 40 + Math.round(r() * 50), slaToday: Math.round((78 + r() * 17) * 10) / 10 },
    workforce: latest
      ? { associatesLoggedIn: 1442, avgAht: 316.3, totalCallVolume: 1037, understaffedClients: 26, totalClients: 30, largestGap: { client: 'Fraud', gap: 67 } }
      : {
          associatesLoggedIn: Math.round(1442 * (0.85 + r() * 0.3)),
          avgAht: Math.round((300 + r() * 50) * 10) / 10,
          totalCallVolume: Math.round(1037 * (0.8 + r() * 0.5)),
          understaffedClients: 14 + Math.round(r() * 12), totalClients: 30,
          largestGap: gaps[0],
        },
    clients,
    logins: ([['Customer Service', 219], ['Collections', 1], ['Fraud', 84], ['Deposit', 0], ['Echat', 0]] as [AppName, number][])
      .map(([app, users]) => ({ app, users: latest ? users : Math.round(users * (0.7 + r() * 0.6)) + (app === 'Deposit' && r() > 0.5 ? 4 : 0) })),
    hubs: latest ? HUBS : HUBS.map((h) => ({ ...h, adherencePct: vary(h.adherencePct, r, 0.2, 99, 1)!, shrinkagePct: vary(h.shrinkagePct, r, 0.3, 30, 2)! })),
    services: SERVICES,
    trends: latest ? TRENDS : TRENDS.map((t) => ({
      ...t,
      points: t.points.map((p) => {
        const q: TrendPoint = { t: p.t };
        for (const l of t.lines) q[l.key] = vary(p[l.key] as number | null, r, 0.18, t.unit === '%' ? 100 : Infinity, t.unit === '%' ? 1 : 0);
        return q;
      }),
    })),
  };
}
