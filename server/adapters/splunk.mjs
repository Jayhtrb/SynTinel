// Splunk REST export: one saved-style search that returns a row per service with `service`, `errors`, `total`.
// Example SPLUNK_SEARCH:
//   search index=middleware earliest=-15m | stats count(eval(status>=500)) as errors count as total by service
import { env, has, statusFromErrorRate } from './_util.mjs';

export const id = 'splunk';
export const configured = () => has('SPLUNK_URL', 'SPLUNK_TOKEN', 'SPLUNK_SEARCH');

export async function health() {
  const res = await fetch(`${env('SPLUNK_URL').replace(/\/$/, '')}/services/search/jobs/export`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env('SPLUNK_TOKEN')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ search: env('SPLUNK_SEARCH'), output_mode: 'json' }),
    signal: AbortSignal.timeout(Number(env('TIMEOUT_MS', 30000))),
  });
  if (!res.ok) throw new Error(`Splunk responded ${res.status} ${res.statusText}`);
  // The export endpoint streams one JSON object per line.
  const rows = (await res.text()).split('\n').filter(Boolean).map((l) => JSON.parse(l).result).filter(Boolean);
  const services = rows.map((r) => {
    const errors = Number(r.errors ?? 0), total = Number(r.total ?? 0);
    const errorRate = total ? (errors / total) * 100 : 0;
    return { name: r.service, status: statusFromErrorRate(errorRate), errorRate, throughput: total, source: id };
  }).filter((s) => s.name);
  return { services };
}
