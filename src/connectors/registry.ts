import type { ConnectorId } from '../data/health';

export interface ConnectorInfo {
  id: ConnectorId;
  name: string;
  role: string;
  feeds: string[];
  /** Environment variables read by the gateway (server/.env). */
  env: string[];
  endpoint: string;
}

/** What each tool contributes. The gateway adapters live in server/adapters/<id>.mjs. */
export const CONNECTORS: ConnectorInfo[] = [
  {
    id: 'servicenow', name: 'ServiceNow', role: 'Incident records',
    feeds: ['Incident trend and history', 'Impact description', 'Service down / degraded from open incidents'],
    env: ['SERVICENOW_INSTANCE', 'SERVICENOW_USER', 'SERVICENOW_PASSWORD', 'SERVICENOW_QUERY'],
    endpoint: 'Table API · /api/now/table/incident',
  },
  {
    id: 'pagerduty', name: 'PagerDuty', role: 'Active alerts',
    feeds: ['Open incidents by service', 'Incident trend'],
    env: ['PAGERDUTY_TOKEN', 'PAGERDUTY_SERVICE_IDS'],
    endpoint: 'REST API · /incidents',
  },
  {
    id: 'newrelic', name: 'New Relic', role: 'Service telemetry',
    feeds: ['Error rate and throughput per service', 'Degraded / down from thresholds'],
    env: ['NEWRELIC_API_KEY', 'NEWRELIC_ACCOUNT_ID', 'NEWRELIC_NRQL'],
    endpoint: 'NerdGraph · NRQL query',
  },
  {
    id: 'splunk', name: 'Splunk', role: 'Log-based errors',
    feeds: ['Error counts per service', 'Degraded from log error spikes'],
    env: ['SPLUNK_URL', 'SPLUNK_TOKEN', 'SPLUNK_SEARCH'],
    endpoint: 'REST · /services/search/jobs/export',
  },
  {
    id: 'citrix', name: 'Citrix Cloud', role: 'Virtual desktop sessions',
    feeds: ['Concurrent sessions per AWS and Azure region', 'Session drops against last week'],
    env: ['CITRIX_CUSTOMER_ID', 'CITRIX_CLIENT_ID', 'CITRIX_CLIENT_SECRET', 'CITRIX_SITES', 'CITRIX_FEED_URL', 'CITRIX_INCIDENT_MATCH'],
    endpoint: 'Monitor Service OData, or a JSON feed',
  },
  {
    id: 'avaya', name: 'Avaya CMS', role: 'Telephony',
    feeds: ['Calls in queue and active calls', 'SLA today by client'],
    env: ['AVAYA_CMS_FEED_URL', 'AVAYA_CMS_TOKEN'],
    endpoint: 'JSON feed from your CMS export or gateway',
  },
  {
    id: 'verint', name: 'Verint', role: 'Workforce management',
    feeds: ['Staffing, handle time and volume vs forecast', 'Hub adherence and shrinkage'],
    env: ['VERINT_FEED_URL', 'VERINT_TOKEN'],
    endpoint: 'JSON feed, or the Tableau views below',
  },
  {
    id: 'tableau', name: 'Tableau', role: 'Published views',
    feeds: ['Real-Time Operations Summary views as data', 'Fallback source for Verint figures'],
    env: ['TABLEAU_SERVER', 'TABLEAU_SITE', 'TABLEAU_PAT_NAME', 'TABLEAU_PAT_SECRET', 'TABLEAU_HUB_VIEW_ID', 'TABLEAU_CLIENT_VIEW_ID'],
    endpoint: 'REST API · /views/{id}/data',
  },
];

export const connectorName = (id: ConnectorId) => CONNECTORS.find((c) => c.id === id)?.name ?? id;
