import { useState } from 'react';
import { Box, ToggleButton, ToggleButtonGroup, Typography, useTheme } from '@mui/material';
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { TrendSeries } from '../data/types';
import { fmt } from '../lib/status';
import { FONT } from '../theme';
import { Panel } from './ui';

export function TrendCard({ trends }: { trends: TrendSeries[] }) {
  const { ops } = useTheme();
  const [key, setKey] = useState(trends[0].key);
  const t = trends.find((x) => x.key === key) ?? trends[0];
  const last = t.points[t.points.length - 1];
  const tick = { fill: ops.muted, fontSize: 11, fontFamily: FONT.mono };

  return (
    <Panel title="Trend" meta={`${t.source} · ${t.unit}`}
      action={
        <ToggleButtonGroup size="small" exclusive value={key} onChange={(_, v) => v && setKey(v)} aria-label="Trend metric" sx={{ flexWrap: 'wrap' }}>
          {trends.map((x) => <ToggleButton key={x.key} value={x.key}>{x.label}</ToggleButton>)}
        </ToggleButtonGroup>
      }>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2.5, rowGap: 0.5, mb: 1 }}>
        {t.lines.map((l, i) => (
          <Box key={l.key} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <Box aria-hidden sx={{ width: 14, height: 0, borderTop: `2.5px ${i === 0 ? 'solid' : 'dashed'} ${ops.series[i]}` }} />
            <Typography variant="caption" color="text.secondary">{l.label}</Typography>
            <Typography variant="caption" sx={{ fontFamily: FONT.mono, fontWeight: 600 }}>{fmt(last[l.key] as number, t.unit === '%' || t.unit === 'sec' ? 1 : 0)}</Typography>
          </Box>
        ))}
      </Box>
      <Box sx={{ height: { xs: 230, xl: 280 } }} role="img" aria-label={`${t.label} trend. Latest: ${t.lines.map((l) => `${l.label} ${last[l.key]}`).join(', ')}`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={t.points} margin={{ top: 8, right: 12, bottom: 0, left: -8 }}>
            <CartesianGrid stroke={ops.line} vertical={false} />
            <XAxis dataKey="t" tick={tick} tickLine={false} axisLine={{ stroke: ops.lineStrong }} minTickGap={36} />
            <YAxis tick={tick} tickLine={false} axisLine={false} width={52} domain={t.domain ?? [0, 'auto']} tickFormatter={(v: number) => fmt(v)} />
            <Tooltip
              cursor={{ stroke: ops.lineStrong }}
              contentStyle={{ background: ops.raised, border: `1px solid ${ops.lineStrong}`, borderRadius: 6, fontSize: 12, color: ops.text }}
              labelStyle={{ color: ops.muted, marginBottom: 2 }} itemStyle={{ color: ops.text, padding: 0 }}
              formatter={(v: number, name: string) => [`${fmt(v, Number.isInteger(v) ? 0 : 1)} ${t.unit === 'count' ? '' : t.unit}`, name]}
            />
            {t.reference && (
              <ReferenceLine y={t.reference.value} stroke={ops.status.warning} strokeDasharray="4 4"
                label={{ value: t.reference.label, position: 'insideTopRight', fill: ops.status.warning, fontSize: 11 }} />
            )}
            {t.lines.map((l, i) => (
              <Area key={l.key} type="monotone" dataKey={l.key} name={l.label} stroke={ops.series[i]} strokeWidth={2}
                strokeDasharray={i === 0 ? undefined : '5 4'} fill={ops.series[i]} fillOpacity={i === 0 ? 0.12 : 0}
                dot={false} activeDot={{ r: 4, stroke: ops.surface, strokeWidth: 2 }} animationDuration={350} connectNulls />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </Box>
    </Panel>
  );
}
