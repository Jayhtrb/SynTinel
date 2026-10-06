import { useMemo, useState } from 'react';
import { Box, Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TableSortLabel, Tooltip, Typography, useTheme } from '@mui/material';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { fmt, pctDelta, rank, slaStatus, THRESHOLDS, type Assessed, type FlagKind, type Status } from '../lib/status';
import { Meter, Num, Panel, StatusIcon, StatusPill } from './ui';

type SortKey = 'status' | 'name' | 'queued' | 'active' | 'sla' | 'staff' | 'aht' | 'vol';
type Quick = 'all' | 'attention' | FlagKind;

const QUICK: { key: Quick; label: string }[] = [
  { key: 'all', label: 'All clients' },
  { key: 'attention', label: 'Needs attention' },
  { key: 'sla', label: 'SLA below target' },
  { key: 'staffing', label: 'Understaffed' },
  { key: 'volume', label: 'Unusual volume' },
  { key: 'aht', label: 'Long handle time' },
  { key: 'idle', label: 'No activity' },
];

const matches = (a: Assessed, q: Quick) =>
  q === 'all' ? true : q === 'attention' ? rank(a.status) >= 2 : a.flags.some((f) => f.kind === q);

function Delta({ actual, forecast, badWhen, threshold }: { actual: number | null; forecast: number | null; badWhen: 'low' | 'high' | 'far'; threshold: number }) {
  const { ops } = useTheme();
  const d = pctDelta(actual, forecast);
  if (d === null) return null;
  const bad = badWhen === 'low' ? -d >= threshold : badWhen === 'high' ? d >= threshold : Math.abs(d) >= threshold;
  return (
    <Box component="span" sx={{ ml: 0.75, fontSize: '0.72rem', fontWeight: bad ? 600 : 400, color: bad ? ops.status.warning : 'text.secondary' }}>
      {d > 0 ? '▲' : d < 0 ? '▼' : ''}{Math.abs(Math.round(d * 100))}%
    </Box>
  );
}

const Pair = ({ a, f }: { a: number | null; f: number | null }) =>
  a === null && f === null ? <Num dim>–</Num> : <><Num>{fmt(a)}</Num><Num dim> / {fmt(f)}</Num></>;

export function PerformanceTable({ rows, scope }: { rows: Assessed[]; scope: string }) {
  const { ops } = useTheme();
  const [quick, setQuick] = useState<Quick>('all');
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'status', dir: 'desc' });
  const [expanded, setExpanded] = useState(false);

  const counts = useMemo(() => Object.fromEntries(QUICK.map((q) => [q.key, rows.filter((r) => matches(r, q.key)).length])), [rows]);

  const sorted = useMemo(() => {
    const val = (a: Assessed): number | string => {
      const r = a.row;
      switch (sort.key) {
        case 'status': return rank(a.status) * 100 + a.flags.filter((f) => f.kind !== 'idle').length;
        case 'name': return r.name.toLowerCase();
        case 'queued': return r.callsQueued ?? -1;
        case 'active': return r.callsActive ?? -1;
        case 'sla': return r.slaToday ?? -1;
        case 'staff': return -(pctDelta(r.staffActual, r.staffForecast) ?? -9);
        case 'aht': return pctDelta(r.ahtActual, r.ahtForecast) ?? -9;
        case 'vol': return Math.abs(pctDelta(r.volActual, r.volForecast) ?? -1);
      }
    };
    const m = sort.dir === 'asc' ? 1 : -1;
    return rows.filter((r) => matches(r, quick)).sort((a, b) => {
      const x = val(a), y = val(b);
      return (x < y ? -1 : x > y ? 1 : a.row.name.localeCompare(b.row.name) * m) * m;
    });
  }, [rows, quick, sort]);

  const LIMIT = 10;
  const shown = expanded ? sorted : sorted.slice(0, LIMIT);

  const head = (key: SortKey, label: string, align: 'left' | 'right' = 'right', hint?: string) => (
    <TableCell align={align} sortDirection={sort.key === key ? sort.dir : false}>
      <Tooltip title={hint ?? ''} placement="top">
        <TableSortLabel active={sort.key === key} direction={sort.key === key ? sort.dir : 'desc'}
          onClick={() => setSort((s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' }))}>
          {label}
        </TableSortLabel>
      </Tooltip>
    </TableCell>
  );

  return (
    <Panel pad={false} title="Client performance"
      meta={`${scope} · ${sorted.length} of ${rows.length} clients · most urgent first`}
      action={
        <Box role="group" aria-label="Quick filters" sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.6 }}>
          {QUICK.map((q) => {
            const on = quick === q.key;
            return (
              <Box key={q.key} component="button" type="button" aria-pressed={on} disabled={!counts[q.key] && !on}
                onClick={() => { setQuick(q.key); setExpanded(false); }}
                sx={{
                  font: 'inherit', fontSize: '0.75rem', fontWeight: on ? 600 : 500, cursor: 'pointer', px: 1.1, py: 0.45, borderRadius: 10,
                  border: `1px solid ${on ? ops.accent : ops.lineStrong}`, bgcolor: on ? ops.accentSoft : 'transparent',
                  color: on ? ops.accent : ops.text, transition: 'background-color .15s, border-color .15s',
                  '&:hover:not(:disabled)': { borderColor: ops.accent }, '&:disabled': { opacity: 0.4, cursor: 'default' },
                }}>
                {q.label} <Num dim={!on}>{counts[q.key]}</Num>
              </Box>
            );
          })}
        </Box>
      }>
      <TableContainer sx={{ overflowX: 'auto' }}>
        <Table size="small" sx={{ minWidth: 980 }} aria-label="Client performance">
          <TableHead>
            <TableRow>
              {head('status', 'Status', 'left')}
              {head('name', 'Client', 'left')}
              {head('queued', 'In queue')}
              {head('active', 'Active')}
              {head('sla', 'SLA today', 'left', `Target ${THRESHOLDS.slaTarget}%, floor ${THRESHOLDS.slaFloor}%`)}
              {head('staff', 'Staffing', 'right', 'Actual / forecast, sorted by shortfall')}
              {head('aht', 'Handle time', 'right', 'Actual / forecast, seconds')}
              {head('vol', 'Call volume', 'right', 'Actual / forecast this interval')}
              <TableCell>Why it is flagged</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {shown.map(({ row: r, status, flags }) => {
              const s: Status = status;
              return (
                <TableRow key={r.id} hover sx={{ '& td': { borderLeft: 0 }, '&:last-of-type td': { borderBottom: 0 }, opacity: s === 'idle' ? 0.72 : 1 }}>
                  <TableCell sx={{ width: 104 }}><StatusPill status={s} /></TableCell>
                  <TableCell sx={{ minWidth: 190 }}>
                    <Typography sx={{ fontWeight: 600, fontSize: '0.8125rem', lineHeight: 1.25 }}>{r.name}</Typography>
                    <Typography variant="caption" color="text.secondary">{r.app}{r.queue ? ` · ${r.queue}` : ''}</Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Box component="span" sx={{ color: r.callsQueued ? ops.status.warning : 'inherit', fontWeight: r.callsQueued ? 600 : 400 }}><Num dim={!r.callsQueued}>{fmt(r.callsQueued)}</Num></Box>
                  </TableCell>
                  <TableCell align="right"><Num dim={!r.callsActive}>{fmt(r.callsActive)}</Num></TableCell>
                  <TableCell sx={{ width: 150 }}>
                    {r.slaToday === null ? <Num dim>–</Num> : (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box sx={{ width: 46, textAlign: 'right', color: ops.status[slaStatus(r.slaToday)], fontWeight: 600 }}><Num>{r.slaToday.toFixed(1)}</Num></Box>
                        <Box sx={{ flex: 1, minWidth: 50 }}>
                          <Meter value={r.slaToday} min={60} target={THRESHOLDS.slaTarget} status={slaStatus(r.slaToday)} label={`SLA ${r.slaToday}%`} />
                        </Box>
                      </Box>
                    )}
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    <Pair a={r.staffActual} f={r.staffForecast} />
                    <Delta actual={r.staffActual} forecast={r.staffForecast} badWhen="low" threshold={THRESHOLDS.staffGapWarn} />
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    <Pair a={r.ahtActual} f={r.ahtForecast} />
                    {!!r.ahtActual && <Delta actual={r.ahtActual} forecast={r.ahtForecast} badWhen="high" threshold={THRESHOLDS.ahtWarn} />}
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    <Pair a={r.volActual} f={r.volForecast} />
                    <Delta actual={r.volActual} forecast={r.volForecast} badWhen="far" threshold={THRESHOLDS.volumeUnusual} />
                  </TableCell>
                  <TableCell sx={{ minWidth: 220 }}>
                    {flags.length === 0 ? <Typography variant="caption" color="text.secondary">Within thresholds</Typography> : (
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.2 }}>
                        {flags.slice(0, 2).map((f) => (
                          <Box key={f.kind} sx={{ display: 'flex', alignItems: 'center', gap: 0.6, fontSize: '0.75rem' }}>
                            <StatusIcon status={f.status} size={12} />{f.text}
                          </Box>
                        ))}
                        {flags.length > 2 && (
                          <Tooltip title={flags.slice(2).map((f) => f.text).join(' · ')}>
                            <Typography variant="caption" color="text.secondary" tabIndex={0} sx={{ width: 'fit-content' }}>+{flags.length - 2} more</Typography>
                          </Tooltip>
                        )}
                      </Box>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
            {shown.length === 0 && (
              <TableRow><TableCell colSpan={9} sx={{ py: 5, textAlign: 'center', color: 'text.secondary', borderBottom: 0 }}>
                No clients match these filters. Clear the search or choose another application.
              </TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      {sorted.length > LIMIT && (
        <Box sx={{ borderTop: `1px solid ${ops.line}`, textAlign: 'center', py: 0.5 }}>
          <Button size="small" onClick={() => setExpanded((e) => !e)} endIcon={expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}>
            {expanded ? 'Show top 10' : `Show all ${sorted.length} clients`}
          </Button>
        </Box>
      )}
    </Panel>
  );
}
