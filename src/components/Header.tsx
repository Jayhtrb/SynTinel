import { Box, IconButton, Tab, Tabs, Tooltip, Typography, useTheme } from '@mui/material';
import { Moon, Radar, Sun } from 'lucide-react';
import logo from '../assets/synchrony-logo.png';
import { STATUS_LABEL, type Status } from '../lib/status';
import { FONT, type Mode } from '../theme';
import { StatusIcon } from './ui';

/** Brand line under the SynTinel name. */
export const TAGLINE = 'Always on watch. Ahead of every impact.';

export type View = 'health' | 'citrix' | 'contact' | 'sources';
export const VIEWS: { key: View; label: string }[] = [
  { key: 'health', label: 'Service Watch' },
  { key: 'citrix', label: 'Citrix Watch' },
  { key: 'contact', label: 'Contact Centre Watch' },
  { key: 'sources', label: 'Integrations' },
];

export function Header({ view, onView, system, reason, asOf, live, mode, onToggleMode }: {
  view: View; onView: (v: View) => void; system: Status; reason: string; asOf: string; live: boolean; mode: Mode; onToggleMode: () => void;
}) {
  const { ops } = useTheme();
  return (
    <Box component="header" sx={{
      position: 'sticky', top: 'env(safe-area-inset-top, 0px)', zIndex: 10,
      bgcolor: ops.bg, borderBottom: `1px solid ${ops.line}`, borderTop: `2px solid ${ops.brand}`,
      px: { xs: 2, md: 3 }, pt: 0.75, display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 2.5, rowGap: 0.5,
    }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pb: 0.75 }}>
        {/* The supplied logo is shown unaltered on its own light plate so it stays legible in dark mode. */}
        <Box sx={{ bgcolor: '#FFFFFF', borderRadius: 1, px: 1, py: 0.5, display: 'flex', boxShadow: mode === 'dark' ? 'none' : `0 0 0 1px ${ops.line}` }}>
          <img src={logo} alt="Synchrony" height={22} style={{ display: 'block' }} />
        </Box>
        <Box sx={{ width: '1px', height: 22, bgcolor: ops.lineStrong }} />
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.9 }}>
          <Radar size={22} color={ops.accent} aria-hidden />
          <Box>
            <Typography component="h1" sx={{ fontFamily: FONT.display, fontStretch: '112%', fontWeight: 750, fontSize: '1.15rem', letterSpacing: '0.01em', lineHeight: 1.1 }}>
              Syn<Box component="span" sx={{ color: ops.accent }}>Tinel</Box>
            </Typography>
            <Typography sx={{ fontSize: '0.66rem', fontWeight: 500, letterSpacing: '0.06em', color: 'text.secondary', lineHeight: 1.3, whiteSpace: 'nowrap', display: { xs: 'none', sm: 'block' } }}>
              {TAGLINE}
            </Typography>
          </Box>
        </Box>
      </Box>

      <Tabs value={view} onChange={(_, v: View) => onView(v)} aria-label="Views" variant="scrollable" scrollButtons={false}
        sx={{ order: { xs: 3, md: 0 }, width: { xs: '100%', md: 'auto' }, alignSelf: 'flex-end', '& .MuiTabs-indicator': { height: 2 } }}>
        {VIEWS.map((v) => <Tab key={v.key} value={v.key} label={v.label} id={`tab-${v.key}`} />)}
      </Tabs>

      <Box sx={{ ml: 'auto', display: 'flex', alignItems: 'center', gap: 1.5, pb: 0.75, minWidth: 0 }}>
        <Tooltip title={reason}>
          <Box role="status" tabIndex={0} sx={{
            display: 'flex', alignItems: 'center', gap: 0.75, px: 1.1, py: 0.4, borderRadius: 10, minWidth: 0,
            bgcolor: ops.statusSoft[system], border: `1px solid ${ops.line}`,
          }}>
            <StatusIcon status={system} />
            <Typography variant="caption" sx={{ fontWeight: 600, color: ops.status[system], whiteSpace: 'nowrap' }}>
              {system === 'ok' ? 'All systems healthy' : system === 'critical' ? 'Service impact' : `System ${STATUS_LABEL[system].toLowerCase()}`}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: { xs: 'none', xl: 'block' } }}>{reason}</Typography>
          </Box>
        </Tooltip>
        <Box sx={{ display: { xs: 'none', sm: 'flex' }, alignItems: 'center', gap: 0.75 }}>
          <Box aria-hidden sx={{
            width: 8, height: 8, borderRadius: '50%', bgcolor: live ? ops.status.ok : ops.status.idle,
            animation: live ? 'pulse 2.4s ease-in-out infinite' : 'none', '@keyframes pulse': { '50%': { opacity: 0.35 } },
          }} />
          <Typography variant="caption" color="text.secondary" noWrap>{live ? 'Live' : 'Sample data'} · {asOf}</Typography>
        </Box>
        <Tooltip title={mode === 'dark' ? 'Switch to light' : 'Switch to dark'}>
          <IconButton size="small" onClick={onToggleMode} aria-label="Toggle colour mode" sx={{ color: 'text.secondary' }}>
            {mode === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </IconButton>
        </Tooltip>
      </Box>
    </Box>
  );
}
