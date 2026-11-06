# SynTinel

Operations dashboard for Synchrony that brings together middleware service health by portfolio,
incident trends, and contact-centre performance (JTOCC and the Verint Real-Time Operations Summary).

React 18 · TypeScript · Vite · Material UI · Recharts · Lucide. Gateway: Node 18+, no dependencies.

## Views

- **Service Watch** – the six portfolios (Customer Service / CS, Collections / CX, eChat, Fraud,
  Risk, Debt Management / DM) with red / amber / green health. Select one to see its affected
  services, a short impact description, and the incident trend. Select a service row to narrow the
  trend to that service.
- **Citrix Watch** – active sessions per region for Citrix Cloud on AWS and Azure, compared with the same
  hour last week, with Citrix incident windows marked on the chart and listed beside it.
- **Contact Centre Watch** – rebuilt on the Verint Real-Time Operations Summary. Four sub-views
  (keys 1–4): Live interval (KPIs, hub adherence by International / Hybrid / Virtual, client
  staffing and volume), Weekly staffing (pick a day of the last seven), Queues & logins (JTOCC
  telephony) and Unmapped orgs. Selecting a hub or a client opens a drill-down panel with hourly
  adherence, productivity, staffing by site and actual vs forecast staffing. A Present button
  takes the page full screen for demos.
- **Integrations** – connection state for every tool and the setup steps.

## Run on sample data

    npm install
    npm run dev

## Connect your tools

1. Copy `server/.env.example` to `server/.env` and fill in the tools you use.
2. `npm run gateway` (port 8787). It holds the credentials and exposes `/api/status`,
   `/api/health`, `/api/citrix` and `/api/contact-centre`.
3. Copy `.env.example` to `.env.local`, set `VITE_DATA_MODE=live`, then `npm run dev`.

For production, `npm run build` and run the gateway; it also serves `dist/`.

| Tool | Adapter | Feeds |
| --- | --- | --- |
| ServiceNow | `server/adapters/servicenow.mjs` | incidents, impact text, trend |
| PagerDuty | `server/adapters/pagerduty.mjs` | open alerts, trend |
| New Relic | `server/adapters/newrelic.mjs` | error rate and throughput per service |
| Splunk | `server/adapters/splunk.mjs` | log error counts per service |
| Citrix Cloud | `server/adapters/citrix.mjs` | sessions per site (Monitor OData or JSON feed) |
| Avaya CMS | `server/adapters/avaya.mjs` | queue, active calls, SLA (JSON feed) |
| Verint | `server/adapters/verint.mjs` | Contact Centre Watch via `VERINT_SUMMARY_URL` (JSON shaped like `VerintData`) |
| Tableau | `server/adapters/tableau.mjs` | published views as data |

To add another tool, add `server/adapters/<name>.mjs` exporting `id`, `configured()` and
`health()` and/or `contactCentre()`, list it in `server/index.mjs`, and describe it in
`src/connectors/registry.ts`.

**The adapters have not been run against real instances.** They follow each vendor's documented
API, but field names (for example which ServiceNow field holds the service) need checking against
your environment.

## How health is decided

- A service is **down** with an open P1/P2 incident or an error rate at or above
  `ERROR_RATE_DOWN`; **degraded** with an open P3/P4 or an error rate at or above
  `ERROR_RATE_DEGRADED`.
- A portfolio is red when at least 25% of its services are down (and at least two, unless every
  service is down), amber when anything is down or degraded below that, otherwise green. Change
  `PORTFOLIO_RULES` in `src/data/health.ts` to tune this.
- Tools are matched to `src/data/catalog.json` by service name, ignoring case and punctuation.
  Signals that match nothing are counted on the Data sources view.

## IRC-Managed incidents

Every incident trend has an **IRC-Managed** toggle. **Yes** shows major incidents run by the IRC
(high priority, many users). **No** shows incidents raised by or for a single user. Only IRC-managed
incidents change a service's or Citrix site's health; single-user tickets are shown but never turn
anything amber or red. ServiceNow reads the flag from `SERVICENOW_IRC_FIELD`; PagerDuty treats high
urgency or P1/P2 as IRC-managed.

## Portfolios

Defined in `PORTFOLIO_DEFS` (`src/data/health.ts`). Services from the mapping workbook were rolled up
as follows: Notesviewer → Customer Service, "Debt Management / Collections" → Debt Management. No
services are mapped to eChat yet.

## Citrix rules

- A site is flagged degraded when sessions are 30% or more below the same hour last week, critical
  at 70% or with an open P1 (`CITRIX_RULES` in `src/data/citrix.ts`). Any open incident flags it.
- Citrix incidents are ServiceNow / PagerDuty incidents whose service or summary matches
  `CITRIX_INCIDENT_MATCH`. An incident is tied to a site when its text names both the platform
  (AWS or Azure) and the region.

## Where things live

- `src/data/catalog.json` – services, capabilities, descriptions and portfolios (from the mapping workbook).
- `src/data/health.ts` – health model, sample incidents, trend maths.
- `src/data/source.ts` – the sample / live switch and merging of gateway data.
- `src/lib/status.ts` – contact-centre thresholds.
- `src/theme.ts` – colour and type tokens.
- `src/assets/synchrony-logo.png` – the logo shown in the header.
