import { Box, Typography, useTheme } from '@mui/material';
import type { Hub } from '../data/types';
import { adherenceStatus, fmt, THRESHOLDS } from '../lib/status';
import { Meter, Num, Panel, StatusIcon } from './ui';

export function HubAdherence({ hubs }: { hubs: Hub[] }) {
  const { ops } = useTheme();
  const sorted = [...hubs].sort((a, b) => a.adherencePct - b.adherencePct);
  const below = hubs.filter((h) => h.adherencePct < THRESHOLDS.adherenceTarget).length;
  return (
    <Panel title="Hub adherence" meta={`${below} of ${hubs.length} hubs below the ${THRESHOLDS.adherenceTarget}% target · lowest first`}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: '1fr 1fr 1fr' }, columnGap: 3, rowGap: 1.1 }}>
        {sorted.map((h) => {
          const s = adherenceStatus(h.adherencePct);
          return (
            <Box key={h.name} sx={{ display: 'grid', gridTemplateColumns: '18px minmax(0,1fr) auto', columnGap: 1, rowGap: 0.5, alignItems: 'center' }}>
              <StatusIcon status={s} />
              <Box sx={{ minWidth: 0 }}>
                <Typography noWrap sx={{ fontSize: '0.8125rem', fontWeight: 600, lineHeight: 1.2 }}>{h.name}</Typography>
                <Typography variant="caption" color="text.secondary" noWrap component="div">{h.group} · {fmt(h.employees)} staff · {h.shrinkagePct.toFixed(2)}% shrinkage</Typography>
              </Box>
              <Box sx={{ color: ops.status[s], fontWeight: 600 }}><Num>{h.adherencePct.toFixed(1)}%</Num></Box>
              <Box sx={{ gridColumn: '2 / 4' }}>
                <Meter value={h.adherencePct} min={60} max={100} target={THRESHOLDS.adherenceTarget} status={s} label={`${h.name} adherence ${h.adherencePct}%`} />
              </Box>
            </Box>
          );
        })}
      </Box>
    </Panel>
  );
}
