// PagerDuty REST API: incidents per service. The PagerDuty service name must match the catalog name.
import { env, has, getJson } from './_util.mjs';

export const id = 'pagerduty';
export const configured = () => has('PAGERDUTY_TOKEN');

export async function health({ days }) {
  const since = new Date(Date.now() - Math.min(days, 180) * 86400000).toISOString();
  const incidents = [];
  for (let offset = 0; offset < 2000; offset += 100) {
    const p = new URLSearchParams({ since, until: new Date().toISOString(), limit: '100', offset: String(offset), time_zone: 'UTC' });
    for (const s of ['triggered', 'acknowledged', 'resolved']) p.append('statuses[]', s);
    for (const s of env('PAGERDUTY_SERVICE_IDS', '').split(',').filter(Boolean)) p.append('service_ids[]', s.trim());
    const page = await getJson(`https://api.pagerduty.com/incidents?${p}`, {
      headers: { Authorization: `Token token=${env('PAGERDUTY_TOKEN')}`, Accept: 'application/vnd.pagerduty+json;version=2' },
    });
    for (const i of page.incidents) {
      incidents.push({
        id: `PD-${i.incident_number}`,
        service: i.service?.summary ?? '',
        priority: /^P[1-4]$/.test(i.priority?.summary ?? '') ? i.priority.summary : i.urgency === 'high' ? 'P2' : 'P3',
        state: i.status === 'resolved' ? 'Resolved' : 'Open',
        openedAt: i.created_at,
        resolvedAt: i.status === 'resolved' ? (i.resolved_at ?? i.last_status_change_at) : undefined,
        summary: i.title,
        // PagerDuty incidents are platform alerts; high urgency or P1/P2 counts as IRC-managed.
        ircManaged: i.urgency === 'high' || /^P[12]$/.test(i.priority?.summary ?? ''),
        source: id,
        url: i.html_url,
      });
    }
    if (!page.more) break;
  }
  return { incidents };
}
