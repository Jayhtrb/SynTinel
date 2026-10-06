// New Relic NerdGraph: error rate and throughput per service from one NRQL query.
// The query must return a facet whose value is the service name, plus errorRate (percent) and throughput.
import { env, has, getJson, statusFromErrorRate } from './_util.mjs';

export const id = 'newrelic';
export const configured = () => has('NEWRELIC_API_KEY', 'NEWRELIC_ACCOUNT_ID');

const DEFAULT_NRQL =
  'SELECT percentage(count(*), WHERE error IS true) AS errorRate, rate(count(*), 1 minute) AS throughput ' +
  'FROM Transaction FACET appName SINCE 15 minutes ago LIMIT MAX';

export async function health() {
  const nrql = env('NEWRELIC_NRQL', DEFAULT_NRQL);
  const query = `{ actor { account(id: ${Number(env('NEWRELIC_ACCOUNT_ID'))}) { nrql(query: ${JSON.stringify(nrql)}) { results } } } }`;
  const host = env('NEWRELIC_REGION', 'US').toUpperCase() === 'EU' ? 'api.eu.newrelic.com' : 'api.newrelic.com';
  const out = await getJson(`https://${host}/graphql`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'API-Key': env('NEWRELIC_API_KEY') },
    body: JSON.stringify({ query }),
  });
  if (out.errors?.length) throw new Error(out.errors[0].message);
  const rows = out.data.actor.account.nrql.results;
  const services = rows.map((r) => {
    const name = r.facet ?? r.appName ?? r.name;
    const errorRate = Number(r.errorRate ?? 0);
    return { name: Array.isArray(name) ? name[0] : name, status: statusFromErrorRate(errorRate), errorRate, throughput: Number(r.throughput ?? 0), source: id };
  }).filter((s) => s.name);
  return { services };
}
