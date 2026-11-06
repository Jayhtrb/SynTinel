import { useEffect, useMemo, useState } from 'react';
import { CATALOG, norm, sampleHealth, worstSvc, type ConnectorId, type HealthData, type Incident, type ServiceHealth, type SvcStatus } from './health';
import { sampleCitrix, type CitrixData } from './citrix';
import { getSnapshot } from './snapshot';
import { sampleVerint, type VerintData } from './verint';
import type { Snapshot } from './types';

/*
 * One switch between sample data and the SynTinel gateway (server/).
 *   VITE_DATA_MODE=live    read from the gateway
 *   VITE_API_BASE=/api     where the gateway is mounted (default /api, proxied by Vite in dev)
 *   VITE_REFRESH_SECONDS   polling interval in live mode (default 60)
 */
export const LIVE = import.meta.env.VITE_DATA_MODE === 'live';
const BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? '/api';
const REFRESH = Number(import.meta.env.VITE_REFRESH_SECONDS ?? 60) * 1000;

async function api<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`${path} returned ${res.status}`);
  return res.json() as Promise<T>;
}

function usePolled<T>(path: string | null): { data: T | null; error: string | null } {
  const [state, setState] = useState<{ data: T | null; error: string | null }>({ data: null, error: null });
  useEffect(() => {
    if (!path) return;
    let stop = false;
    const run = () => api<T>(path)
      .then((data) => { if (!stop) setState({ data, error: null }); })
      .catch((e: Error) => { if (!stop) setState((s) => ({ ...s, error: e.message })); });
    run();
    const id = window.setInterval(run, REFRESH);
    return () => { stop = true; window.clearInterval(id); };
  }, [path]);
  return state;
}

/* ----- service health ----- */

interface GatewayHealth {
  asOf: string;
  sources: ConnectorId[];
  services: { name: string; status: SvcStatus; errorRate?: number; throughput?: number; since?: string; source: ConnectorId }[];
  incidents: { id: string; service: string; priority: Incident['priority']; state: Incident['state']; openedAt: string; resolvedAt?: string; summary: string; source: ConnectorId; url?: string; ircManaged?: boolean }[];
}

/** Lays gateway signals over the service catalog. Names match case- and punctuation-insensitively. */
export function mergeHealth(g: GatewayHealth): HealthData {
  const byName = new Map<string, ServiceHealth[]>();
  const services: ServiceHealth[] = CATALOG.map((c) => ({ ...c, status: 'healthy' as SvcStatus, sources: [] }));
  for (const s of services) byName.set(norm(s.name), [...(byName.get(norm(s.name)) ?? []), s]);

  let unmapped = 0;
  for (const sig of g.services) {
    const hits = byName.get(norm(sig.name));
    if (!hits) { unmapped++; continue; }
    for (const h of hits) {
      h.status = worstSvc(h.status, sig.status);
      if (!h.sources.includes(sig.source)) h.sources.push(sig.source);
      h.errorRate = sig.errorRate ?? h.errorRate;
      h.throughput = sig.throughput ?? h.throughput;
      if (sig.since && (!h.since || sig.since < h.since)) h.since = sig.since;
    }
  }
  const incidents: Incident[] = [];
  for (const inc of g.incidents) {
    const hits = byName.get(norm(inc.service));
    if (!hits) { unmapped++; continue; }
    for (const h of hits) {
      // Gateways should send ircManaged; without it, P1/P2 is treated as a major incident.
      const ircManaged = inc.ircManaged ?? (inc.priority === 'P1' || inc.priority === 'P2');
      incidents.push({ ...inc, ircManaged, service: h.name, serviceId: h.id, portfolio: h.portfolio });
      if (inc.state === 'Open' && ircManaged) {
        // Only IRC-managed (major) incidents change a service's health; single-user tickets do not.
        h.status = worstSvc(h.status, inc.priority === 'P1' || inc.priority === 'P2' ? 'down' : 'degraded');
        h.impact ??= inc.summary;
        if (!h.since || inc.openedAt < h.since) h.since = inc.openedAt;
        if (!h.sources.includes(inc.source)) h.sources.push(inc.source);
      }
    }
  }
  incidents.sort((a, b) => b.openedAt.localeCompare(a.openedAt));
  return { asOf: g.asOf, live: true, services, incidents, unmapped };
}

export function useHealth(): { data: HealthData; error: string | null } {
  const sample = useMemo(sampleHealth, []);
  const { data, error } = usePolled<GatewayHealth>(LIVE ? '/health?days=30' : null);
  // With no health source answering, an empty response would read as "all healthy", so stay on sample.
  const merged = useMemo(() => (data && data.sources.length ? mergeHealth(data) : null), [data]);
  return { data: merged ?? sample, error };
}

/* ----- contact centre ----- */

type Partial_ = Partial<Pick<Snapshot, 'overall' | 'workforce' | 'clients' | 'logins' | 'hubs' | 'activeUsers' | 'asOf'>>;

export function useContactCentre(date: string): { snap: Snapshot; liveSections: string[]; error: string | null } {
  const base = useMemo(() => getSnapshot(date), [date]);
  const { data, error } = usePolled<Partial_>(LIVE ? `/contact-centre?date=${date}` : null);
  return useMemo(() => {
    if (!data) return { snap: base, liveSections: [], error };
    const liveSections = Object.keys(data).filter((k) => (data as Record<string, unknown>)[k] != null);
    const clean = Object.fromEntries(liveSections.map((k) => [k, (data as Record<string, unknown>)[k]]));
    return { snap: { ...base, ...clean } as Snapshot, liveSections, error };
  }, [base, data, error]);
}

/* ----- Citrix ----- */

export function useCitrix(): { data: CitrixData; error: string | null } {
  const sample = useMemo(sampleCitrix, []);
  const { data, error } = usePolled<Omit<CitrixData, 'live'>>(LIVE ? '/citrix?days=21' : null);
  // Without session data there is nothing to chart, so stay on sample until a site arrives.
  return { data: data && data.sites?.length ? { ...data, live: true } : sample, error };
}

/* ----- Verint (Contact Centre Watch) ----- */

export function useVerint(): { data: VerintData; live: boolean; error: string | null } {
  const sample = useMemo(sampleVerint, []);
  const { data, error } = usePolled<Partial<VerintData>>(LIVE ? '/verint' : null);
  // Live sections replace the sample one by one, so a partial feed still shows a complete page.
  const live = !!data && Object.values(data).some((v) => v != null);
  return { data: live ? ({ ...sample, ...Object.fromEntries(Object.entries(data!).filter(([, v]) => v != null)) } as VerintData) : sample, live, error };
}

/* ----- connector status ----- */

export interface ConnectorState { id: ConnectorId; configured: boolean; ok: boolean; message: string; lastSync?: string }
export function useConnectorStatus() {
  return usePolled<{ connectors: ConnectorState[] }>(LIVE ? '/status' : null);
}
