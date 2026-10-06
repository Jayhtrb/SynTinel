import type { ReactNode } from 'react';
import { Box, Typography, useTheme } from '@mui/material';
import type { Snapshot } from '../data/types';
import { fmt, slaStatus, THRESHOLDS, type Status } from '../lib/status';
import { FONT } from '../theme';
import { Meter, StatusIcon } from './ui';

export function Tile({ label, value, unit, note, status, children }: {
  label: string; value: string; unit?: string; note: string; status?: Status; children?: ReactNode;
}) {
  const { ops } = useTheme();
  const flagged = status === 'critical' || status === 'warning';
  return (
    <Box sx={{
      bgcolor: ops.surface, backgroundImage: ops.sheen, boxShadow: ops.shadow, border: `1px solid ${ops.line}`, borderRadius: 1.5,
      position: 'relative', overflow: 'hidden', px: 2, py: 1.5,
      '&::before': flagged ? { content: '""', position: 'absolute', left: 0, right: 0, top: 0, height: 2, bgcolor: ops.status[status!] } : {}, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.4,
    }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Typography variant="overline" color="text.secondary" noWrap>{label}</Typography>
        {status && <StatusIcon status={status} size={14} />}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.6 }}>
        <Typography sx={{ fontFamily: FONT.display, fontVariantNumeric: 'tabular-nums', fontSize: '1.85rem', fontWeight: 650, lineHeight: 1.1, letterSpacing: '-0.01em', color: flagged ? ops.status[status!] : 'text.primary' }}>
          {value}
        </Typography>
        {unit && <Typography variant="caption" color="text.secondary">{unit}</Typography>}
      </Box>
      {children}
      <Typography variant="caption" color="text.secondary" noWrap title={note}>{note}</Typography>
    </Box>
  );
}

export function KpiRow({ snap }: { snap: Snapshot }) {
  const { overall: o, workforce: w } = snap;
  const sla = slaStatus(o.slaToday);
  const under = w.understaffedClients / w.totalClients;
  return (
    <Box sx={{ display: 'grid', gap: 1.25, gridTemplateColumns: { xs: 'repeat(2, minmax(0,1fr))', sm: 'repeat(3, minmax(0,1fr))', lg: 'repeat(6, minmax(0,1fr))' } }}>
      <Tile label="SLA today" value={o.slaToday.toFixed(1)} unit="%" status={sla}
        note={`${(o.slaToday - THRESHOLDS.slaTarget).toFixed(1)} pts vs ${THRESHOLDS.slaTarget}% target`}>
        <Box sx={{ my: 0.4 }}><Meter value={o.slaToday} min={60} target={THRESHOLDS.slaTarget} status={sla} label={`SLA ${o.slaToday}% against ${THRESHOLDS.slaTarget}% target`} /></Box>
      </Tile>
      <Tile label="Calls in queue" value={fmt(o.callsQueued)} status={o.callsQueued > 5 ? 'critical' : o.callsQueued > 0 ? 'warning' : 'ok'}
        note={o.callsQueued ? 'Customers waiting now' : 'Queue is clear'} />
      <Tile label="Active calls" value={fmt(o.callsActive)} note={`${fmt(w.totalCallVolume)} calls this interval`} />
      <Tile label="Understaffed clients" value={`${w.understaffedClients}`} unit={`of ${w.totalClients}`}
        status={under > 0.5 ? 'critical' : under > 0.2 ? 'warning' : 'ok'}
        note={`Largest gap: ${w.largestGap.client}, ${w.largestGap.gap} short`} />
      <Tile label="Associates logged in" value={fmt(w.associatesLoggedIn)} note="Across all hubs" />
      <Tile label="Avg handle time" value={w.avgAht.toFixed(1)} unit="sec" note="All clients, current interval" />
    </Box>
  );
}
