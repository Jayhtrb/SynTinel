// Citrix sessions per site (platform + region). Two ways to supply them:
//
// 1. CITRIX_FEED_URL: a JSON feed, e.g. exported from whatever draws the current JTOCC charts:
//      [{ "id": "aws-singapore", "platform": "AWS", "region": "Singapore",
//         "series": [{ "ts": 1791212400000, "sessions": 298 }] }]
//
// 2. Citrix Cloud Monitor Service (OData) with an API client. CITRIX_SITES maps each site to its
//    delivery group IDs, because Monitor reports per delivery group, not per region:
//      [{ "id": "aws-singapore", "platform": "AWS", "region": "Singapore", "deliveryGroupIds": ["<guid>"] }]
import { env, has, getJson } from './_util.mjs';

export const id = 'citrix';
export const configured = () => has('CITRIX_FEED_URL') || has('CITRIX_CUSTOMER_ID', 'CITRIX_CLIENT_ID', 'CITRIX_CLIENT_SECRET', 'CITRIX_SITES');

let token = null;
async function bearer() {
  if (token && Date.now() < token.until) return token.value;
  const out = await getJson(`https://api.cloud.com/cctrustoauth2/${env('CITRIX_CUSTOMER_ID')}/tokens/clients`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: env('CITRIX_CLIENT_ID'), client_secret: env('CITRIX_CLIENT_SECRET') }),
  });
  token = { value: out.access_token, until: Date.now() + (Number(out.expires_in ?? 3600) - 120) * 1000 };
  return token.value;
}

export async function sessions({ days }) {
  if (has('CITRIX_FEED_URL')) {
    return getJson(env('CITRIX_FEED_URL'), { headers: env('CITRIX_FEED_TOKEN') ? { Authorization: `Bearer ${env('CITRIX_FEED_TOKEN')}` } : {} });
  }
  const sites = JSON.parse(env('CITRIX_SITES'));
  const since = new Date(Date.now() - days * 86400000).toISOString();
  const headers = { Authorization: `CwsAuth bearer=${await bearer()}`, 'Citrix-CustomerId': env('CITRIX_CUSTOMER_ID'), Accept: 'application/json' };
  // Hourly summaries (Granularity 60) of concurrent sessions per delivery group.
  let url = `https://${env('CITRIX_API_HOST', 'api.cloud.com')}/monitorodata/SessionActivitySummaries?` + new URLSearchParams({
    $filter: `Granularity eq 60 and SummaryDate ge ${since}`,
    $select: 'SummaryDate,ConcurrentSessionCount,DesktopGroupId',
    $orderby: 'SummaryDate',
  });
  const rows = [];
  for (let page = 0; url && page < 200; page++) {
    const out = await getJson(url, { headers });
    rows.push(...out.value);
    url = out['@odata.nextLink'];
  }
  return sites.map((s) => {
    const groups = new Set(s.deliveryGroupIds.map((g) => g.toLowerCase()));
    const byHour = new Map();
    for (const r of rows) {
      if (!groups.has(String(r.DesktopGroupId).toLowerCase())) continue;
      const ts = new Date(r.SummaryDate).getTime();
      byHour.set(ts, (byHour.get(ts) ?? 0) + Number(r.ConcurrentSessionCount ?? 0));
    }
    return { id: s.id, platform: s.platform, region: s.region, series: [...byHour.entries()].sort((a, b) => a[0] - b[0]).map(([ts, sessions]) => ({ ts, sessions })) };
  });
}
