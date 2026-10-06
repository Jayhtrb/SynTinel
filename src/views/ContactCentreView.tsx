import { useMemo, useState } from 'react';
import { Box, Typography } from '@mui/material';
import { FilterBar, type AppFilter } from '../components/FilterBar';
import { KpiRow } from '../components/KpiRow';
import { LoginSummary } from '../components/LoginSummary';
import { PerformanceTable } from '../components/PerformanceTable';
import { HubAdherence } from '../components/Platform';
import { TrendCard } from '../components/TrendCard';
import type { Snapshot } from '../data/types';
import { assess } from '../lib/status';

export function ContactCentreView({ snap, date, onDate, liveSections }: { snap: Snapshot; date: string; onDate: (d: string) => void; liveSections: string[] }) {
  const [app, setApp] = useState<AppFilter>('All');
  const [query, setQuery] = useState('');
  const assessed = useMemo(() => snap.clients.map(assess), [snap]);
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assessed.filter((a) => (app === 'All' || a.row.app === app) && (!q || a.row.name.toLowerCase().includes(q) || (a.row.queue ?? '').toLowerCase().includes(q)));
  }, [assessed, app, query]);

  return (
    <>
      <FilterBar app={app} onApp={setApp} date={date} onDate={onDate} query={query} onQuery={setQuery} logins={snap.logins} />
      <KpiRow snap={snap} />
      <PerformanceTable rows={rows} scope={app === 'All' ? 'All applications' : app} />
      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0,1fr)', lg: 'minmax(0,2fr) minmax(0,1fr)' } }}>
        <TrendCard trends={snap.trends} />
        <LoginSummary logins={snap.logins} selected={app} onSelect={setApp} />
      </Box>
      <HubAdherence hubs={snap.hubs} />
      <Typography variant="caption" color="text.secondary" sx={{ pb: 1 }}>
        {liveSections.length ? `Live sections: ${liveSections.join(', ')}. Everything else is sample data. ` : 'Sample data transcribed from the legacy JTOCC console and the Verint Real-Time Operations Summary. '}
        {snap.activeUsers} active users. KPI tiles cover all applications; the application filter scopes the client table.
      </Typography>
    </>
  );
}
