export type AppName = 'Customer Service' | 'Collections' | 'Fraud' | 'Deposit' | 'Echat';

export interface ClientRow {
  id: string;
  name: string;
  /** Queue group name as shown in the telephony feed, when the client appears there. */
  queue?: string;
  app: AppName;
  callsQueued: number | null;
  callsActive: number | null;
  slaToday: number | null;
  staffActual: number | null;
  staffForecast: number | null;
  absencePct: number | null;
  ahtActual: number | null;
  ahtForecast: number | null;
  volActual: number | null;
  volForecast: number | null;
}

export interface AppLogin { app: AppName; users: number }

export interface Hub {
  name: string;
  group: 'International' | 'Hybrid' | 'Virtual';
  employees: number;
  shrinkagePct: number;
  adherencePct: number;
}

export interface ServiceRow {
  service: string;
  capability: string;
  errorCount: number;
  throughput: number;
  errorRate: number;
}

export interface TrendPoint { t: string; [series: string]: number | string | null }

export interface TrendSeries {
  key: string;
  label: string;
  unit: string;
  source: string;
  lines: { key: string; label: string }[];
  /** Optional horizontal reference (target or floor). */
  reference?: { value: number; label: string };
  domain?: [number | 'auto', number | 'auto'];
  points: TrendPoint[];
}

export interface Snapshot {
  dateKey: string;
  dateLabel: string;
  asOf: string;
  isLatest: boolean;
  activeUsers: number;
  overall: { callsQueued: number; callsActive: number; slaToday: number };
  workforce: {
    associatesLoggedIn: number;
    avgAht: number;
    totalCallVolume: number;
    understaffedClients: number;
    totalClients: number;
    largestGap: { client: string; gap: number };
  };
  clients: ClientRow[];
  logins: AppLogin[];
  hubs: Hub[];
  services: ServiceRow[];
  trends: TrendSeries[];
}
