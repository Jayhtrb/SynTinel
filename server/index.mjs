// SynTinel gateway: keeps credentials server-side and normalises each tool into one small API.
//   GET /api/status                    connector state
//   GET /api/health?days=30            service signals + incidents
//   GET /api/citrix?days=21            Citrix sessions per site + Citrix incidents
//   GET /api/verint                    Verint real-time summary (hubs, clients, weekly, unmapped)
//   GET /api/contact-centre?date=...   telephony and workforce sections
// Run: node server/index.mjs   (Node 18+, no dependencies). In production it also serves dist/.
import http from 'node:http';
import { readFileSync, existsSync, createReadStream, statSync } from 'node:fs';
import { extname, join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const envFile = join(here, '.env');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

const adapters = await Promise.all(
  ['servicenow', 'pagerduty', 'newrelic', 'splunk', 'citrix', 'avaya', 'verint', 'tableau'].map((n) => import(`./adapters/${n}.mjs`)),
);
const state = Object.fromEntries(adapters.map((a) => [a.id, { id: a.id, configured: a.configured(), ok: false, message: a.configured() ? 'Waiting for first sync' : 'Not configured' }]));

/** Runs one adapter call, records its state, and never lets one tool break the response. */
async function call(a, fn, arg) {
  if (!a[fn] || !a.configured()) return null;
  try {
    const out = await a[fn](arg);
    state[a.id] = { id: a.id, configured: true, ok: true, message: 'Connected', lastSync: new Date().toISOString() };
    return out;
  } catch (e) {
    state[a.id] = { ...state[a.id], ok: false, message: String(e.message ?? e).slice(0, 200) };
    console.error(`[${a.id}] ${fn} failed:`, e.message ?? e);
    return null;
  }
}

const cache = new Map();
const TTL = Number(process.env.CACHE_SECONDS ?? 30) * 1000;
async function cached(key, make) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value;
  const value = await make();
  cache.set(key, { at: Date.now(), value });
  return value;
}

const routes = {
  '/api/status': async () => ({ connectors: Object.values(state) }),
  '/api/health': async (q) => cached(`health:${q.get('days')}`, async () => {
    const days = Math.min(90, Number(q.get('days') ?? 30));
    const results = await Promise.all(adapters.map((a) => call(a, 'health', { days })));
    const parts = results.filter(Boolean);
    return {
      asOf: new Date().toISOString(),
      sources: adapters.filter((_, i) => results[i]).map((a) => a.id), // tools that answered this round
      services: parts.flatMap((p) => p.services ?? []),
      incidents: parts.flatMap((p) => p.incidents ?? []),
    };
  }),
  '/api/citrix': async (q) => cached(`citrix:${q.get('days')}`, async () => {
    const days = Math.min(60, Number(q.get('days') ?? 21));
    const citrix = adapters.find((a) => a.id === 'citrix');
    const sites = (await call(citrix, 'sessions', { days })) ?? [];
    // Citrix incidents come from the incident tools, picked out by keyword and tied to a site by its names.
    const { incidents } = await routes['/api/health'](new URLSearchParams({ days: String(days) }));
    const match = new RegExp(process.env.CITRIX_INCIDENT_MATCH ?? 'citrix', 'i');
    const words = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ');
    const out = incidents.filter((i) => match.test(`${i.service} ${i.summary}`)).map((i) => {
      const text = words(`${i.service} ${i.summary}`);
      const site = sites.find((s) => text.includes(words(s.platform)) && text.includes(words(s.region)));
      return { ...i, siteId: site?.id ?? null };
    });
    return { asOf: new Date().toISOString(), sites, incidents: out };
  }),
  '/api/verint': async () => cached('verint', async () => {
    // Each adapter may return any of: asOf, intervalLabel, intervalDate, view, kpis, hubs, clients, weekly, unmapped.
    const parts = (await Promise.all(adapters.map((a) => call(a, 'verint', {})))).filter(Boolean);
    return Object.assign({}, ...parts);
  }),
  '/api/contact-centre': async (q) => cached(`cc:${q.get('date')}`, async () => {
    const parts = (await Promise.all(adapters.map((a) => call(a, 'contactCentre', { date: q.get('date') })))).filter(Boolean);
    return Object.assign({}, ...parts); // later adapters fill sections earlier ones left out
  }),
};

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
const dist = resolve(here, '..', 'dist');

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const route = routes[url.pathname];
  if (route) {
    try {
      const body = JSON.stringify(await route(url.searchParams));
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(body);
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: String(e.message ?? e) }));
    }
    return;
  }
  // Static files for a production build.
  let file = resolve(dist, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  if (!file.startsWith(dist) || !existsSync(file) || !statSync(file).isFile()) file = join(dist, 'index.html');
  if (!existsSync(file)) return res.writeHead(404).end('Not found');
  res.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
}).listen(Number(process.env.PORT ?? 8787), () => {
  console.log(`SynTinel gateway on :${process.env.PORT ?? 8787}`);
  for (const s of Object.values(state)) console.log(`  ${s.id.padEnd(11)} ${s.configured ? 'configured' : 'not configured'}`);
});
