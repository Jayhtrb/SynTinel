// Tableau REST API: signs in with a personal access token and reads published views as CSV.
// TABLEAU_HUB_VIEW_ID should point at the "HUB LEVEL SUMMARY" view. Column names are matched
// loosely (hub name, employees, shrinkage, adherence); adjust COLS if your view differs.
import { env, has, getJson, num } from './_util.mjs';

export const id = 'tableau';
export const configured = () => has('TABLEAU_SERVER', 'TABLEAU_PAT_NAME', 'TABLEAU_PAT_SECRET');

const VERSION = env('TABLEAU_API_VERSION', '3.22');
let session = null;

async function signIn() {
  if (session && Date.now() - session.at < 60 * 60 * 1000) return session;
  const out = await getJson(`${env('TABLEAU_SERVER').replace(/\/$/, '')}/api/${VERSION}/auth/signin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ credentials: { personalAccessTokenName: env('TABLEAU_PAT_NAME'), personalAccessTokenSecret: env('TABLEAU_PAT_SECRET'), site: { contentUrl: env('TABLEAU_SITE', '') } } }),
  });
  session = { at: Date.now(), token: out.credentials.token, site: out.credentials.site.id };
  return session;
}

function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') quoted = false; else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), r[i]])));
}

export async function viewData(viewId) {
  const s = await signIn();
  const res = await fetch(`${env('TABLEAU_SERVER').replace(/\/$/, '')}/api/${VERSION}/sites/${s.site}/views/${viewId}/data`, {
    headers: { 'X-Tableau-Auth': s.token }, signal: AbortSignal.timeout(Number(env('TIMEOUT_MS', 30000))),
  });
  if (res.status === 401) session = null;
  if (!res.ok) throw new Error(`Tableau view ${viewId} responded ${res.status}`);
  return parseCsv(await res.text());
}

const COLS = { name: /hub\s*name/i, employees: /employees/i, shrinkage: /shrinkage/i, adherence: /adherence/i };
const pick = (row, re) => row[Object.keys(row).find((k) => re.test(k))];

export async function contactCentre() {
  const out = {};
  if (env('TABLEAU_HUB_VIEW_ID')) {
    const rows = await viewData(env('TABLEAU_HUB_VIEW_ID'));
    const hubs = rows.map((r) => ({
      name: String(pick(r, COLS.name) ?? '').replace(/\s+Hub$/i, ''), group: 'International',
      employees: num(pick(r, COLS.employees)) ?? 0, shrinkagePct: num(pick(r, COLS.shrinkage)) ?? 0, adherencePct: num(pick(r, COLS.adherence)) ?? 0,
    })).filter((h) => h.name);
    if (hubs.length) out.hubs = hubs;
  }
  if (!Object.keys(out).length) await signIn(); // still proves the connection works
  return out;
}
