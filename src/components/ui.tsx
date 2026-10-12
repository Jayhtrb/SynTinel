import type { ReactNode } from 'react';
import { Box, ToggleButton, ToggleButtonGroup, Tooltip, Typography, useTheme } from '@mui/material';
import { AlertTriangle, CheckCircle2, MinusCircle, OctagonAlert } from 'lucide-react';
import { STATUS_LABEL, type Status } from '../lib/status';
import { FONT } from '../theme';

const ICONS = { critical: OctagonAlert, warning: AlertTriangle, ok: CheckCircle2, idle: MinusCircle };

/** Status is always carried by shape + word, never colour alone. */
export function StatusIcon({ status, size = 15 }: { status: Status; size?: number }) {
  const { ops } = useTheme();
  const I = ICONS[status];
  return <I size={size} color={ops.status[status]} aria-hidden strokeWidth={2.2} style={{ flexShrink: 0 }} />;
}

export function StatusPill({ status, label }: { status: Status; label?: string }) {
  const { ops } = useTheme();
  return (
    <Box component="span" sx={{
      display: 'inline-flex', alignItems: 'center', gap: 0.6, px: 0.9, py: 0.25, borderRadius: 10,
      bgcolor: ops.statusSoft[status], color: ops.status[status], fontSize: '0.72rem', fontWeight: 600, whiteSpace: 'nowrap',
    }}>
      <StatusIcon status={status} size={13} />
      {label ?? STATUS_LABEL[status]}
    </Box>
  );
}

export function Panel({ title, meta, action, children, pad = true }: {
  title: string; meta?: ReactNode; action?: ReactNode; children: ReactNode; pad?: boolean;
}) {
  const { ops } = useTheme();
  return (
    <Box component="section" aria-label={title} sx={{
      bgcolor: ops.surface, backgroundImage: ops.sheen, border: `1px solid ${ops.line}`, borderRadius: 1.5, minWidth: 0,
      display: 'flex', flexDirection: 'column', boxShadow: ops.shadow,
    }}>
      <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, px: 2.25, pt: 1.75, pb: 1.25 }}>
        <Box sx={{ minWidth: 0, mr: 'auto' }}>
          <Typography variant="h2" component="h2">{title}</Typography>
          {meta && <Typography variant="caption" color="text.secondary" component="div">{meta}</Typography>}
        </Box>
        {action}
      </Box>
      <Box sx={{ px: pad ? 2.25 : 0, pb: pad ? 2.25 : 0, minWidth: 0, flex: 1 }}>{children}</Box>
    </Box>
  );
}

export const Num = ({ children, dim }: { children: ReactNode; dim?: boolean }) => (
  <Box component="span" sx={{ fontFamily: FONT.mono, fontVariantNumeric: 'tabular-nums', color: dim ? 'text.secondary' : 'inherit' }}>{children}</Box>
);

/** Horizontal meter with an optional target tick. */
export function Meter({ value, max = 100, min = 0, target, status, label }: {
  value: number; max?: number; min?: number; target?: number; status: Status; label: string;
}) {
  const { ops } = useTheme();
  const pos = (v: number) => `${Math.max(0, Math.min(100, ((v - min) / (max - min)) * 100))}%`;
  return (
    <Box role="img" aria-label={label} sx={{ position: 'relative', height: 6, borderRadius: 3, bgcolor: ops.raised, border: `1px solid ${ops.line}` }}>
      <Box sx={{ position: 'absolute', inset: 0, width: pos(value), borderRadius: 3, bgcolor: ops.status[status], transition: 'width .4s ease' }} />
      {target !== undefined && (
        <Box sx={{ position: 'absolute', left: pos(target), top: -3, bottom: -3, width: 2, bgcolor: ops.text, opacity: 0.75, borderRadius: 1 }} />
      )}
    </Box>
  );
}

/** Tiny inline trend line for cards. */
export function Sparkline({ values, color, height = 30 }: { values: number[]; color: string; height?: number }) {
  const w = 120, max = Math.max(1, ...values);
  const pts = values.map((v, i) => [(i / Math.max(1, values.length - 1)) * w, height - 3 - (v / max) * (height - 7)] as const);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${w} ${height}`} width="100%" height={height} preserveAspectRatio="none" aria-hidden style={{ display: 'block', overflow: 'visible' }}>
      <path d={`${line} L${w},${height} L0,${height} Z`} fill={color} opacity={0.12} />
      <path d={line} fill="none" stroke={color} strokeWidth={1.6} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      <circle cx={lx} cy={ly} r={2.4} fill={color} />
    </svg>
  );
}

/** "IRC-Managed" filter shared by every incident trend: Yes = major incidents, No = single-user incidents. */
export function IrcToggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
      <Tooltip title="Yes: major incidents run by the IRC (high priority, many users). No: incidents raised by or for a single user.">
        <Typography variant="caption" color="text.secondary" tabIndex={0} sx={{ fontWeight: 600, whiteSpace: 'nowrap', cursor: 'help' }}>IRC-Managed</Typography>
      </Tooltip>
      <ToggleButtonGroup size="small" exclusive value={value ? 'yes' : 'no'} onChange={(_, v) => v && onChange(v === 'yes')} aria-label="IRC-Managed">
        <ToggleButton value="yes">Yes</ToggleButton>
        <ToggleButton value="no">No</ToggleButton>
      </ToggleButtonGroup>
    </Box>
  );
}
