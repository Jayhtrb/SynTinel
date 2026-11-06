import { useEffect, useMemo, useState } from 'react';
import { Box, CssBaseline, ThemeProvider } from '@mui/material';
import { Header, VIEWS, type View } from './components/Header';
import { summarise } from './data/health';
import { DATE_OPTIONS } from './data/snapshot';
import { analyse } from './data/citrix';
import { useCitrix, useConnectorStatus, useContactCentre, useHealth, useVerint } from './data/source';
import { slaStatus, THRESHOLDS, worst, type Status } from './lib/status';
import { buildTheme, type Mode } from './theme';
import { CitrixView } from './views/CitrixView';
import { ContactCentreView } from './views/ContactCentreView';
import { DataSourcesView } from './views/DataSourcesView';
import { ServiceHealthView } from './views/ServiceHealthView';

const STORE = 'syntinel.mode';
function initialMode(): Mode {
  try {
    const saved = localStorage.getItem(STORE);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch { /* storage unavailable */ }
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'; // dark-first
}
const initialView = (): View => VIEWS.find((v) => v.key === window.location.hash.slice(1))?.key ?? 'health';

export default function App() {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [view, setView] = useState<View>(initialView);
  const [date, setDate] = useState(DATE_OPTIONS[0].key);

  const theme = useMemo(() => buildTheme(mode), [mode]);
  useEffect(() => { document.documentElement.style.colorScheme = mode; }, [mode]);
  const toggleMode = () => setMode((m) => {
    const next = m === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(STORE, next); } catch { /* ignore */ }
    return next;
  });
  const go = (v: View) => { setView(v); try { history.replaceState(null, '', `#${v}`); } catch { /* ignore */ } window.scrollTo({ top: 0 }); };

  const { data: health } = useHealth();
  const { snap } = useContactCentre(date);
  const { data: citrix } = useCitrix();
  const { data: verint } = useVerint();
  const { data: status, error: statusError } = useConnectorStatus();

  const { system, reason } = useMemo(() => {
    const ps = summarise(health);
    const hit = ps.filter((p) => p.status !== 'healthy');
    const svc: Status = ps.some((p) => p.status === 'down') ? 'critical' : hit.length ? 'warning' : 'ok';
    const sla = slaStatus(snap.overall.slaToday);
    const sites = analyse(citrix).filter((x) => x.status !== 'ok');
    const ctx: Status = sites.some((x) => x.status === 'critical') ? 'critical' : sites.length ? 'warning' : 'ok';
    return {
      system: worst(worst(svc, ctx), sla === 'idle' ? 'ok' : sla),
      reason: `${hit.length} of ${ps.length} portfolios affected · ${sites.length} Citrix sites flagged · SLA ${snap.overall.slaToday.toFixed(1)}% vs ${THRESHOLDS.slaTarget}% target`,
    };
  }, [health, snap, citrix]);

  const asOf = new Date(health.asOf).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }) + ' ET';

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{ minHeight: '100%', bgcolor: 'background.default', color: 'text.primary' }}>
        <Header view={view} onView={go} system={system} reason={reason} asOf={asOf} live={health.live} mode={mode} onToggleMode={toggleMode} />
        <Box component="main" key={view} role="tabpanel" aria-labelledby={`tab-${view}`} sx={{
          maxWidth: 1920, mx: 'auto', px: { xs: 2, md: 3 }, py: 2, display: 'flex', flexDirection: 'column', gap: 1.75,
          animation: 'rise .3s ease both', '@keyframes rise': { from: { opacity: 0.4, transform: 'translateY(4px)' } },
        }}>
          {view === 'health' && <ServiceHealthView data={health} />}
          {view === 'citrix' && <CitrixView data={citrix} />}
          {view === 'contact' && <ContactCentreView verint={verint} snap={snap} date={date} onDate={setDate} />}
          {view === 'sources' && <DataSourcesView states={status?.connectors ?? null} error={statusError} health={health} />}
        </Box>
      </Box>
    </ThemeProvider>
  );
}
