// ServiceNow Table API: incidents for the trend, history and impact text.
// The service is taken from the incident's configuration item (cmdb_ci), then business_service.
// IRC-Managed comes from SERVICENOW_IRC_FIELD (default u_irc_managed); values in SERVICENOW_IRC_YES
// count as "Yes". If the field is missing on a record, P1/P2 is treated as IRC-managed.
import { env, has, getJson, priority } from './_util.mjs';

export const id = 'servicenow';
export const configured = () => has('SERVICENOW_INSTANCE', 'SERVICENOW_USER', 'SERVICENOW_PASSWORD');

export async function health({ days }) {
  const base = env('SERVICENOW_INSTANCE').replace(/\/$/, '');
  const extra = env('SERVICENOW_QUERY', ''); // e.g. assignment_group.name=Middleware Support
  const query = [`opened_at>=javascript:gs.daysAgoStart(${days})`, extra].filter(Boolean).join('^');
  const ircField = env('SERVICENOW_IRC_FIELD', 'u_irc_managed');
  const ircYes = env('SERVICENOW_IRC_YES', 'true,yes,1').toLowerCase().split(',').map((v) => v.trim());
  const params = new URLSearchParams({
    sysparm_query: query,
    sysparm_fields: `sys_id,number,short_description,priority,state,opened_at,resolved_at,cmdb_ci,business_service,${ircField}`,
    sysparm_display_value: 'all',
    sysparm_limit: env('SERVICENOW_LIMIT', '2000'),
  });
  const auth = Buffer.from(`${env('SERVICENOW_USER')}:${env('SERVICENOW_PASSWORD')}`).toString('base64');
  const { result } = await getJson(`${base}/api/now/table/incident?${params}`, { headers: { Authorization: `Basic ${auth}`, Accept: 'application/json' } });

  const utc = (f) => (f?.value ? new Date(f.value.replace(' ', 'T') + 'Z').toISOString() : undefined); // "value" is UTC
  const incidents = result
    .map((r) => ({
      id: r.number.display_value,
      service: r.cmdb_ci?.display_value || r.business_service?.display_value || '',
      priority: priority(r.priority?.value),
      state: ['6', '7', '8'].includes(String(r.state?.value)) ? 'Resolved' : 'Open', // Resolved, Closed, Canceled
      openedAt: utc(r.opened_at),
      resolvedAt: utc(r.resolved_at),
      summary: r.short_description?.display_value ?? '',
      ircManaged: r[ircField]?.value != null && r[ircField].value !== ''
        ? ircYes.includes(String(r[ircField].value).toLowerCase())
        : ['1', '2'].includes(String(r.priority?.value)),
      source: id,
      url: `${base}/nav_to.do?uri=incident.do?sys_id=${r.sys_id.value}`,
    }))
    .filter((i) => i.service && i.openedAt);
  return { incidents };
}
