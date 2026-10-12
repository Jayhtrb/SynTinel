import { Box, Typography, useTheme } from '@mui/material';
import { Num, Panel, StatusPill } from '../components/ui';
import { CONNECTORS } from '../connectors/registry';
import { CATALOG, PORTFOLIOS, type HealthData } from '../data/health';
import { LIVE, type ConnectorState } from '../data/source';
import type { Status } from '../lib/status';
import { FONT } from '../theme';

const STEPS = [
  ['Add credentials', 'Copy server/.env.example to server/.env and fill in the tools you use. Anything left blank stays off.'],
  ['Start the gateway', 'npm run gateway   (keeps credentials on the server and normalises every tool)'],
  ['Switch the app to live', 'Set VITE_DATA_MODE=live in .env.local, then npm run dev or npm run build'],
];

export function DataSourcesView({ states, error, health }: { states: ConnectorState[] | null; error: string | null; health: HealthData }) {
  const { ops } = useTheme();
  const connected = states?.filter((s) => s.ok).length ?? 0;
  return (
    <>
      <Box>
        <Typography sx={{ fontFamily: FONT.display, fontSize: '1.3rem', fontWeight: 650, lineHeight: 1.2 }}>Integrations</Typography>
        <Typography variant="caption" color="text.secondary">
          {LIVE
            ? error ? `Gateway unreachable (${error}). Showing sample data.` : `${connected} of ${CONNECTORS.length} tools connected through the gateway.`
            : 'Running on sample data. Each tool below has an adapter ready; connecting one needs credentials only, no code changes.'}
        </Typography>
      </Box>

      <Box sx={{ display: 'grid', gap: 1.25, gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))' }}>
        {CONNECTORS.map((c) => {
          const st = states?.find((s) => s.id === c.id);
          const [status, label]: [Status, string] = !LIVE ? ['idle', 'Sample data'] : !st ? ['idle', 'Unknown'] : st.ok ? ['ok', 'Connected'] : st.configured ? ['critical', 'Error'] : ['idle', 'Not configured'];
          return (
            <Box key={c.id} sx={{ bgcolor: ops.surface, backgroundImage: ops.sheen, boxShadow: ops.shadow, border: `1px solid ${ops.line}`, borderRadius: 1.5, p: 2, display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
                <Box>
                  <Typography sx={{ fontFamily: FONT.display, fontWeight: 650, fontSize: '0.98rem' }}>{c.name}</Typography>
                  <Typography variant="caption" color="text.secondary">{c.role}</Typography>
                </Box>
                <StatusPill status={status} label={label} />
              </Box>
              {st && !st.ok && st.configured && <Typography variant="caption" sx={{ color: ops.status.critical }}>{st.message}</Typography>}
              {st?.lastSync && <Typography variant="caption" color="text.secondary">Last sync {new Date(st.lastSync).toLocaleTimeString()}</Typography>}
              <Box component="ul" sx={{ m: 0, pl: 2, color: 'text.primary', fontSize: '0.8rem', lineHeight: 1.5 }}>
                {c.feeds.map((f) => <li key={f}>{f}</li>)}
              </Box>
              <Typography variant="caption" color="text.secondary" sx={{ mt: 'auto' }}>{c.endpoint}</Typography>
              <Box sx={{ fontFamily: FONT.mono, fontSize: '0.7rem', color: 'text.secondary', bgcolor: ops.raised, borderRadius: 1, p: 1, overflowWrap: 'anywhere', lineHeight: 1.6 }}>
                {c.env.join('  ')}
              </Box>
            </Box>
          );
        })}
      </Box>

      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0,1fr)', lg: 'minmax(0,1.4fr) minmax(0,1fr)' } }}>
        <Panel title="Connect your tools" meta="Three steps when the project is in your work environment">
          <Box component="ol" sx={{ m: 0, p: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 1.25 }}>
            {STEPS.map(([title, body], i) => (
              <Box component="li" key={title} sx={{ display: 'grid', gridTemplateColumns: '26px minmax(0,1fr)', columnGap: 1.25 }}>
                <Box sx={{ width: 24, height: 24, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: ops.accentSoft, color: ops.accent, fontFamily: FONT.mono, fontSize: '0.75rem', fontWeight: 600 }}>{i + 1}</Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 600, fontSize: '0.85rem' }}>{title}</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ fontFamily: i ? FONT.mono : undefined, overflowWrap: 'anywhere' }} component="div">{body}</Typography>
                </Box>
              </Box>
            ))}
          </Box>
        </Panel>
        <Panel title="Service catalog" meta="Maps each middleware service to its capability and portfolio">
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, fontSize: '0.8125rem' }}>
            {[['Services', CATALOG.length], ['Capabilities', new Set(CATALOG.map((s) => s.capability)).size], ['Portfolios', PORTFOLIOS.length], ['Signals with no catalog match', health.unmapped]].map(([k, v]) => (
              <Box key={k} sx={{ display: 'flex', justifyContent: 'space-between', borderBottom: `1px solid ${ops.line}`, pb: 0.75 }}>
                <span>{k}</span><Num>{v}</Num>
              </Box>
            ))}
            <Typography variant="caption" color="text.secondary">
              Edit src/data/catalog.json to add or move services. Tools are matched to it by service name, ignoring case and punctuation.
            </Typography>
          </Box>
        </Panel>
      </Box>
    </>
  );
}
