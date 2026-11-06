import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Box, Button, Drawer, IconButton, InputAdornment, OutlinedInput, Tab, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, TableSortLabel, Tabs, Tooltip, Typography, useMediaQuery, useTheme,
} from '@mui/material';
import { ChevronRight, Maximize2, Minimize2, Search, X } from 'lucide-react';
import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip as ChartTip, XAxis, YAxis,
} from 'recharts';
import { FilterBar, type AppFilter } from '../components/FilterBar';
import { KpiRow, Tile } from '../components/KpiRow';
import { LoginSummary } from '../components/LoginSummary';
import { PerformanceTable } from '../components/PerformanceTable';
import { Num, Panel, StatusIcon, StatusPill } from '../components/ui';
import type { Snapshot } from '../data/types';
import {
  adherenceTone, clientDetail, clientFlags, hubDetail, VERINT_RULES, weightedAdherence,
  type ClientInterval, type HubGroup, type HubRow, type Tone, type VerintData,
} from '../data/verint';
import { assess, fmt } from '../lib/status';
import { FONT } from '../theme';

type Sub = 'live' | 'weekly' | 'queues' | 'unmapped';
type Drill = { kind: 'hub'; name: string } | { kind: 'client'; name: string } | null;

const TONE_LABEL: Record<Tone, string> = { critical: 'Critical', warning: 'Watch', ok: 'On target', idle: 'No data' };

/* ---------- shared bits ---------- */

function useChartStyle() {
  const { ops } = useTheme();
  return {
    tick: { fill: ops.muted, fontSize: 11, fontFamily: FONT.mono },
    tip: {
      contentStyle: { background: ops.raised, border: `1px solid ${ops.lineStrong}`, borderRadius: 6, fontSize: 12, color: ops.text },
      labelStyle: { color: ops.muted, marginBottom: 2 }, itemStyle: { color: ops.text, padding: 0 },
    },
  };
}

/** A whole table row that opens a drill-down, with keyboard support. */
function rowProps(onOpen: () => void, label: string) {
  return {
    hover: true, tabIndex: 0, role: 'button', 'aria-label': label, onClick: onOpen,
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } },
    sx: { cursor: 'pointer', '& .open-cue': { opacity: 0.35, transition: 'opacity .15s, transform .15s' }, '&:hover .open-cue, &:focus-visible .open-cue': { opacity: 1, transform: 'translateX(2px)' } },
  } as const;
}

/* ---------- Live interval: hubs ---------- */

const GROUPS: HubGroup[] = ['International', 'Hybrid', 'Virtual'];

function HubBoard({ hubs, onOpen }: { hubs: HubRow[]; onOpen: (name: string) => void }) {
  const { ops } = useTheme();
  const below = hubs.filter((h) => h.adherencePct !== null && h.adherencePct < VERINT_RULES.adherenceTarget).length;
  const silent = hubs.filter((h) => h.adherencePct === null).length;
  return (
    <Panel pad={false} title="Hub adherence" meta={`${below} below ${VERINT_RULES.adherenceTarget}% · ${silent} not reporting this hour · select a hub for its hourly detail`}>
      <TableContainer sx={{ overflowX: 'auto' }}>
      <Table size="small" sx={{ minWidth: 520 }} aria-label="Hub adherence">
        <TableHead>
          <TableRow>
            <TableCell>Hub</TableCell>
            <TableCell align="right">Employees</TableCell>
            <TableCell align="right">Shrinkage</TableCell>
            <TableCell sx={{ width: '42%' }}>Adherence</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {GROUPS.map((g) => (
            <GroupRows key={g} group={g} hubs={hubs.filter((h) => h.group === g)} onOpen={onOpen} />
          ))}
        </TableBody>
      </Table>
      </TableContainer>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 2.25, py: 1.25, borderTop: `1px solid ${ops.line}` }}>
        <Typography variant="caption" color="text.secondary">Scale</Typography>
        <Box aria-hidden sx={{ flex: '0 1 200px', height: 6, borderRadius: 3, background: `linear-gradient(90deg, ${ops.status.critical}, ${ops.status.warning} 40%, ${ops.status.ok} 60%)` }} />
        <Typography variant="caption" color="text.secondary"><Num>70%</Num> to <Num>95%</Num>, as in Verint</Typography>
      </Box>
    </Panel>
  );
}

function GroupRows({ group, hubs, onOpen }: { group: HubGroup; hubs: HubRow[]; onOpen: (n: string) => void }) {
  const { ops } = useTheme();
  return (
    <>
      <TableRow>
        <TableCell colSpan={4} sx={{ bgcolor: ops.raised, py: 0.5, fontSize: '0.7rem', fontWeight: 600, letterSpacing: '0.06em', color: 'text.secondary', textTransform: 'uppercase' }}>
          {group}
        </TableCell>
      </TableRow>
      {hubs.map((h) => {
        const tone = adherenceTone(h.adherencePct);
        const pos = h.adherencePct === null ? 0 : Math.max(0, Math.min(100, ((h.adherencePct - 60) / 40) * 100));
        return (
          <TableRow key={h.name} {...rowProps(() => onOpen(h.name), `${h.name} hub, adherence ${h.adherencePct ?? 'not reported'}. Open hub detail`)}>
            <TableCell sx={{ fontWeight: 600 }}>{h.name}</TableCell>
            <TableCell align="right"><Num>{fmt(h.employees)}</Num></TableCell>
            <TableCell align="right"><Num dim={h.shrinkagePct < 12}>{h.shrinkagePct.toFixed(2)}%</Num></TableCell>
            <TableCell>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <StatusIcon status={tone} size={14} />
                <Box sx={{ width: 50, fontWeight: 600, color: tone === 'idle' ? 'text.secondary' : ops.status[tone] }}>
                  {h.adherencePct === null ? <Typography variant="caption" color="text.secondary">None</Typography> : <Num>{h.adherencePct.toFixed(1)}%</Num>}
                </Box>
                <Box role="img" aria-label={h.adherencePct === null ? 'No adherence reported' : `${h.adherencePct}% adherence`}
                  sx={{ position: 'relative', flex: 1, height: 6, borderRadius: 3, bgcolor: ops.raised, minWidth: 40 }}>
                  {h.adherencePct !== null && <Box sx={{ position: 'absolute', inset: 0, width: `${pos}%`, borderRadius: 3, bgcolor: ops.status[tone] }} />}
                  <Box sx={{ position: 'absolute', left: `${((VERINT_RULES.adherenceTarget - 60) / 40) * 100}%`, top: -3, bottom: -3, width: 2, bgcolor: ops.text, opacity: 0.6 }} />
                </Box>
                <ChevronRight className="open-cue" size={15} aria-hidden />
              </Box>
            </TableCell>
          </TableRow>
        );
      })}
    </>
  );
}

/* ---------- Live interval: clients ---------- */

type ClientSort = 'name' | 'short' | 'staff' | 'absence' | 'cv' | 'aht';

function ClientTable({ clients, onOpen }: { clients: ClientInterval[]; onOpen: (name: string) => void }) {
  const { ops } = useTheme();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<{ key: ClientSort; dir: 'asc' | 'desc' }>({ key: 'short', dir: 'desc' });
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const val = (x: ClientInterval): number | string => {
      const f = clientFlags(x);
      switch (sort.key) {
        case 'name': return x.name.toLowerCase();
        case 'short': return (f.tone === 'critical' ? 2000 : f.tone === 'warning' ? 1000 : 0) + f.short;
        case 'staff': return x.actualStaff;
        case 'absence': return x.absencePct;
        case 'cv': return x.actualCV ?? -1;
        case 'aht': return x.actualAHT ?? -1;
      }
    };
    const m = sort.dir === 'asc' ? 1 : -1;
    return clients.filter((x) => !q || x.name.toLowerCase().includes(q))
      .sort((a, b) => { const x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : a.name.localeCompare(b.name) * m) * m; });
  }, [clients, query, sort]);

  const head = (key: ClientSort, label: string, align: 'left' | 'right' = 'right') => (
    <TableCell align={align} sortDirection={sort.key === key ? sort.dir : false}>
      <TableSortLabel active={sort.key === key} direction={sort.key === key ? sort.dir : 'desc'}
        onClick={() => setSort((s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' }))}>{label}</TableSortLabel>
    </TableCell>
  );
  const pair = (a: number | null, f: number | null, digits = 0) =>
    a === null && f === null ? <Num dim>–</Num> : <><Num>{fmt(a, digits)}</Num><Num dim> / {fmt(f, digits)}</Num></>;

  return (
    <Panel pad={false} title="Client staffing and volume" meta="Actual / forecast for the interval · most understaffed first · select a client for its sites"
      action={
        <OutlinedInput id="cc-client-search" size="small" placeholder="Find a client" value={query} onChange={(e) => setQuery(e.target.value)}
          inputProps={{ 'aria-label': 'Find a client' }} startAdornment={<InputAdornment position="start"><Search size={14} /></InputAdornment>}
          sx={{ width: 180, height: 30, fontSize: '0.8rem' }} />
      }>
      <TableContainer sx={{ overflowX: 'auto' }}>
        <Table size="small" sx={{ minWidth: 640 }} aria-label="Client staffing and volume">
          <TableHead>
            <TableRow>
              {head('name', 'Client', 'left')}
              {head('short', 'Staffing')}
              {head('absence', 'Absence')}
              {head('cv', 'Call volume')}
              {head('aht', 'Handle time (s)')}
              <TableCell sx={{ width: 28 }} />
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((x) => {
              const f = clientFlags(x);
              return (
                <TableRow key={x.name} {...rowProps(() => onOpen(x.name), `${x.name}: ${f.reasons.join(', ') || 'on target'}. Open client detail`)}>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.9 }}>
                      <StatusIcon status={f.tone} size={14} />
                      <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 600, fontSize: '0.8125rem', lineHeight: 1.25 }}>{x.name}</Typography>
                        {f.reasons[0] && <Typography variant="caption" sx={{ color: ops.status[f.tone], display: 'block', lineHeight: 1.3 }}>{f.reasons.join(' · ')}</Typography>}
                      </Box>
                    </Box>
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap', color: f.short > 0 ? ops.status[f.tone] : 'inherit', fontWeight: f.short > 0 ? 600 : 400 }}>
                    {pair(x.actualStaff, x.forecastStaff)}
                  </TableCell>
                  <TableCell align="right"><Num dim={x.absencePct === 0}>{x.absencePct.toFixed(1)}%</Num></TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>{pair(x.actualCV, x.forecastCV)}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>{pair(x.actualAHT, x.forecastAHT, 1)}</TableCell>
                  <TableCell align="right" sx={{ pl: 0 }}><ChevronRight className="open-cue" size={15} aria-hidden /></TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
    </Panel>
  );
}

/* ---------- Drill-down drawers ---------- */

function DrillShell({ title, meta, tone, illustrative, onClose, children }: {
  title: string; meta: string; tone: Tone; illustrative: boolean; onClose: () => void; children: ReactNode;
}) {
  const { ops } = useTheme();
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => { body.current?.scrollTo({ top: 0 }); }, [title]);
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, px: 3, pt: 2.5, pb: 2, borderBottom: `1px solid ${ops.line}`, borderTop: `2px solid ${ops.brand}` }}>
        <Box sx={{ mr: 'auto', minWidth: 0 }}>
          <Typography component="h2" sx={{ fontFamily: FONT.display, fontSize: '1.35rem', fontWeight: 650, lineHeight: 1.2 }}>{title}</Typography>
          <Typography variant="caption" color="text.secondary">{meta}</Typography>
        </Box>
        <StatusPill status={tone} label={TONE_LABEL[tone]} />
        <Tooltip title="Close (Esc)"><IconButton onClick={onClose} aria-label="Close detail" size="small"><X size={18} /></IconButton></Tooltip>
      </Box>
      <Box ref={body} sx={{ flex: 1, overflowY: 'auto', px: { xs: 2, sm: 3 }, py: 2.25, display: 'flex', flexDirection: 'column', gap: 2.25, '& > *': { flexShrink: 0 } }}>
        {illustrative && (
          <Typography variant="caption" sx={{ color: ops.status.warning, bgcolor: ops.statusSoft.warning, borderRadius: 1, px: 1.25, py: 0.75 }}>
            Illustrative figures. This view was not captured from Verint; they will be replaced by live data once the Verint connector is on.
          </Typography>
        )}
        {children}
      </Box>
    </Box>
  );
}

function Section({ title, meta, children }: { title: string; meta?: string; children: ReactNode }) {
  return (
    <Box component="section" aria-label={title}>
      <Typography sx={{ fontFamily: FONT.display, fontWeight: 650, fontSize: '0.95rem' }}>{title}</Typography>
      {meta && <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 1 }}>{meta}</Typography>}
      {children}
    </Box>
  );
}

function MiniStats({ items }: { items: { label: string; value: string; tone?: Tone }[] }) {
  const { ops } = useTheme();
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0,1fr))', sm: `repeat(${items.length}, minmax(0,1fr))` }, border: `1px solid ${ops.line}`, borderRadius: 1.5, overflow: 'hidden' }}>
      {items.map((it, i) => (
        <Box key={it.label} sx={{ px: 1.75, py: 1.25, borderLeft: i ? `1px solid ${ops.line}` : 0, minWidth: 0 }}>
          <Typography variant="caption" color="text.secondary" noWrap component="div">{it.label}</Typography>
          <Typography sx={{ fontFamily: FONT.display, fontVariantNumeric: 'tabular-nums', fontSize: '1.45rem', fontWeight: 650, lineHeight: 1.15, color: it.tone && it.tone !== 'ok' ? ops.status[it.tone] : 'text.primary' }}>
            {it.value}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

function StaffingChart({ series, height = 220 }: { series: { t: string; actual: number; forecast: number }[]; height?: number }) {
  const { ops } = useTheme();
  const { tick, tip } = useChartStyle();
  if (!series.length) return <Typography variant="caption" color="text.secondary">No staffing scheduled in this window.</Typography>;
  return (
    <Box sx={{ height }} role="img" aria-label={`Actual versus forecast staffing. Latest: ${series[series.length - 1].actual} actual, ${series[series.length - 1].forecast} forecast`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={series} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
          <CartesianGrid stroke={ops.line} vertical={false} />
          <XAxis dataKey="t" tick={tick} tickLine={false} axisLine={{ stroke: ops.lineStrong }} minTickGap={30} />
          <YAxis tick={tick} tickLine={false} axisLine={false} width={48} domain={[0, 'auto']} />
          <ChartTip {...tip} />
          <Legend iconType="plainline" wrapperStyle={{ fontSize: 12, color: ops.muted }} />
          <Line type="stepAfter" dataKey="forecast" name="Forecast staffing" stroke={ops.muted} strokeDasharray="5 4" strokeWidth={1.75} dot={false} animationDuration={300} />
          <Line type="stepAfter" dataKey="actual" name="Actual staffing" stroke={ops.accent} strokeWidth={2.25} dot={false} activeDot={{ r: 4 }} animationDuration={300} />
        </LineChart>
      </ResponsiveContainer>
    </Box>
  );
}

function HubDrill({ name, onClose }: { name: string; onClose: () => void }) {
  const { ops } = useTheme();
  const { tick, tip } = useChartStyle();
  const d = useMemo(() => hubDetail(name), [name]);
  const avg = d.adherenceByHour.length ? d.adherenceByHour.reduce((a, x) => a + x.pct, 0) / d.adherenceByHour.length : null;
  const tone = adherenceTone(d.hub.adherencePct);
  return (
    <DrillShell title={`${d.hub.name} Hub`} tone={tone} illustrative={d.illustrative} onClose={onClose}
      meta={`${d.hub.group} · ${fmt(d.hub.employees)} employees · ${d.hub.shrinkagePct.toFixed(2)}% shrinkage · staffing for ${d.interval}`}>
      <MiniStats items={[
        { label: 'Actual staffing', value: fmt(d.staffing.actual) },
        { label: 'Forecast staffing', value: fmt(d.staffing.forecast) },
        { label: 'Absence count', value: fmt(d.staffing.absenceCount), tone: d.staffing.absenceCount ? 'warning' : 'ok' },
        { label: 'Absence', value: `${d.staffing.absencePct.toFixed(1)}%`, tone: d.staffing.absencePct >= VERINT_RULES.absenceWarn ? 'warning' : 'ok' },
      ]} />
      {d.adherenceByHour.length === 0 ? (
        <Typography variant="body2" color="text.secondary">This hub reported no adherence in the current hours; it is not staffed overnight Eastern time.</Typography>
      ) : (
        <>
          <Section title="Adherence by hour" meta={avg !== null ? `Average ${avg.toFixed(1)}% · target ${VERINT_RULES.adherenceTarget}%` : undefined}>
            <Box sx={{ height: 200 }} role="img" aria-label={`Hourly adherence: ${d.adherenceByHour.map((x) => `${x.h} ${x.pct}%`).join(', ')}`}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={d.adherenceByHour} margin={{ top: 18, right: 12, bottom: 0, left: -12 }}>
                  <CartesianGrid stroke={ops.line} vertical={false} />
                  <XAxis dataKey="h" tick={tick} tickLine={false} axisLine={{ stroke: ops.lineStrong }} />
                  <YAxis tick={tick} tickLine={false} axisLine={false} width={56} domain={[50, 100]} unit="%" />
                  <ChartTip {...tip} formatter={(v: number) => [`${v.toFixed(1)}%`, 'Adherence']} cursor={{ fill: ops.accentSoft }} />
                  {avg !== null && <ReferenceLine y={avg} stroke={ops.muted} strokeDasharray="4 4" label={{ value: `Avg ${avg.toFixed(1)}%`, position: 'insideTopLeft', fill: ops.muted, fontSize: 11 }} />}
                  <ReferenceLine y={VERINT_RULES.adherenceTarget} stroke={ops.status.warning} strokeDasharray="2 4" />
                  <Bar dataKey="pct" name="Adherence" fill={ops.accent} radius={[4, 4, 0, 0]} maxBarSize={72} animationDuration={300}
                    label={{ position: 'top', fill: ops.text, fontSize: 11, formatter: (v: number) => `${v.toFixed(1)}%` }} />
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </Section>
          <Section title="Productivity by hour" meta="Share of logged-in time that was productive, shrinkage or off-phone">
            <Box sx={{ height: 200 }} role="img" aria-label={`Hourly productivity: ${d.productivityByHour.map((x) => `${x.h} ${x.productive}% productive`).join(', ')}`}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={d.productivityByHour} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
                  <CartesianGrid stroke={ops.line} vertical={false} />
                  <XAxis dataKey="h" tick={tick} tickLine={false} axisLine={{ stroke: ops.lineStrong }} />
                  <YAxis tick={tick} tickLine={false} axisLine={false} width={56} domain={[0, 100]} unit="%" />
                  <ChartTip {...tip} formatter={(v: number, n: string) => [`${v.toFixed(2)}%`, n]} cursor={{ fill: ops.accentSoft }} />
                  <Legend iconType="square" wrapperStyle={{ fontSize: 12, color: ops.muted }} />
                  <Bar dataKey="productive" stackId="p" name="Productive" fill={ops.status.ok} maxBarSize={72} animationDuration={300} />
                  <Bar dataKey="shrinkage" stackId="p" name="Shrinkage" fill={ops.accent} maxBarSize={72} animationDuration={300} />
                  <Bar dataKey="offPhone" stackId="p" name="Off-phone" fill={ops.status.critical} radius={[4, 4, 0, 0]} maxBarSize={72} animationDuration={300} />
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </Section>
        </>
      )}
      <Section title="Actual vs forecast staffing" meta="Current day, 10-minute points">
        <StaffingChart series={d.series} />
      </Section>
    </DrillShell>
  );
}

function ClientDrill({ name, interval, onClose }: { name: string; interval: string; onClose: () => void }) {
  const { ops } = useTheme();
  const d = useMemo(() => clientDetail(name), [name]);
  const f = clientFlags(d.client);
  const x = d.client;
  return (
    <DrillShell title={`${x.name} performance`} tone={f.tone} illustrative={d.illustrative} onClose={onClose}
      meta={`Interval ${interval} · ${f.reasons.length ? f.reasons.join(' · ') : 'staffed to forecast'}`}>
      <MiniStats items={[
        { label: 'Actual staffing', value: fmt(x.actualStaff), tone: f.short > 0 ? f.tone : 'ok' },
        { label: 'Forecast staffing', value: fmt(x.forecastStaff) },
        { label: 'Absence', value: `${x.absencePct.toFixed(1)}%`, tone: x.absencePct >= VERINT_RULES.absenceWarn ? 'warning' : 'ok' },
        { label: 'Calls (act / fc)', value: `${fmt(x.actualCV)} / ${fmt(x.forecastCV)}` },
        { label: 'AHT s (act / fc)', value: `${fmt(x.actualAHT)} / ${fmt(x.forecastAHT)}` },
      ]} />
      <Section title="Staffing by site" meta="Where this client's associates sit for the interval">
        <TableContainer sx={{ border: `1px solid ${ops.line}`, borderRadius: 1.5 }}>
          <Table size="small" aria-label={`${x.name} staffing by site`}>
            <TableHead>
              <TableRow>
                <TableCell>Site</TableCell>
                <TableCell align="right">Forecast</TableCell>
                <TableCell align="right">Absence count</TableCell>
                <TableCell align="right">Actual</TableCell>
                <TableCell align="right">Absence</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {d.sites.map((s) => (
                <TableRow key={s.site} sx={{ '&:last-of-type td': { borderBottom: 0 } }}>
                  <TableCell sx={{ fontWeight: 600 }}>{s.site}</TableCell>
                  <TableCell align="right"><Num>{fmt(s.forecast)}</Num></TableCell>
                  <TableCell align="right"><Num dim={!s.absenceCount}>{fmt(s.absenceCount)}</Num></TableCell>
                  <TableCell align="right" sx={{ color: s.actual < s.forecast ? ops.status.warning : 'inherit', fontWeight: s.actual < s.forecast ? 600 : 400 }}><Num>{fmt(s.actual)}</Num></TableCell>
                  <TableCell align="right" sx={{ color: s.absencePct >= VERINT_RULES.absenceWarn ? ops.status.warning : 'inherit' }}><Num>{s.absencePct.toFixed(1)}%</Num></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Section>
      <Section title="Actual vs forecast staffing" meta="Across the selected interval">
        <StaffingChart series={d.series} height={200} />
      </Section>
    </DrillShell>
  );
}

/* ---------- Weekly staffing ---------- */

function WeeklyView({ data }: { data: VerintData }) {
  const { ops } = useTheme();
  const { tick, tip } = useChartStyle();
  const [day, setDay] = useState(data.weekly.find((d) => !d.illustrative)?.key ?? data.weekly[data.weekly.length - 1].key);
  const [query, setQuery] = useState('');
  const d = data.weekly.find((x) => x.key === day)!;
  const totals = d.rows.reduce((a, r) => ({ actual: a.actual + r.actual, forecast: a.forecast + r.forecast, absence: a.absence + r.absenceCount }), { actual: 0, forecast: 0, absence: 0 });
  const rows = d.rows.filter((r) => !query || r.name.toLowerCase().includes(query.toLowerCase()))
    .map((r) => ({ ...r, gap: r.forecast - r.actual, fill: r.forecast ? r.actual / r.forecast : 1, absencePct: r.forecast ? (r.absenceCount / r.forecast) * 100 : 0 }))
    .sort((a, b) => b.gap - a.gap);
  const gaps = [...rows].sort((a, b) => b.gap - a.gap).slice(0, 8).map((r) => ({ name: r.name, gap: Math.round(r.gap * 10) / 10 }));
  const short = d.rows.filter((r) => r.actual < r.forecast).length;

  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
        <Typography variant="body2" color="text.secondary" sx={{ mr: 0.5 }}>Reporting date</Typography>
        <Box role="radiogroup" aria-label="Reporting date" sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
          {data.weekly.map((x) => {
            const on = x.key === day;
            return (
              <Box key={x.key} component="button" type="button" role="radio" aria-checked={on} onClick={() => setDay(x.key)}
                sx={{
                  font: 'inherit', cursor: 'pointer', borderRadius: 1.25, px: 1.4, py: 0.6, minWidth: 64, textAlign: 'center',
                  border: `1px solid ${on ? ops.accent : ops.lineStrong}`, bgcolor: on ? ops.accentSoft : 'transparent', color: on ? ops.accent : ops.text,
                  transition: 'border-color .15s, background-color .15s', '&:hover': { borderColor: ops.accent },
                }}>
                <Box sx={{ fontSize: '0.68rem', color: on ? ops.accent : 'text.secondary', letterSpacing: '0.04em' }}>{x.weekday}</Box>
                <Box sx={{ fontWeight: 600, fontSize: '0.82rem' }}>{x.label}</Box>
              </Box>
            );
          })}
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ ml: 'auto' }}>
          {d.illustrative ? 'Illustrative day: only Nov 4 was captured from Verint.' : 'Captured from Verint · full day, 12:00 AM – 11:45 PM ET'}
        </Typography>
      </Box>

      <Box sx={{ display: 'grid', gap: 1.25, gridTemplateColumns: { xs: 'repeat(2, minmax(0,1fr))', md: 'repeat(4, minmax(0,1fr))' } }}>
        <Tile label="Actual staffing" value={fmt(totals.actual, 1)} note={`${(totals.actual / totals.forecast * 100).toFixed(1)}% of forecast`} />
        <Tile label="Forecast staffing" value={fmt(totals.forecast)} note={`${d.rows.length} portfolios and clients`} />
        <Tile label="Absence" value={(totals.absence / totals.forecast * 100).toFixed(1)} unit="%" status={totals.absence / totals.forecast * 100 >= VERINT_RULES.absenceWarn ? 'warning' : 'ok'} note={`${fmt(totals.absence, 1)} people absent`} />
        <Tile label="Below forecast" value={`${short}`} unit={`of ${d.rows.length}`} status={short > d.rows.length / 2 ? 'warning' : 'ok'} note="Portfolios staffed under forecast" />
      </Box>

      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0,1fr)', lg: 'minmax(0,1.6fr) minmax(0,1fr)' }, alignItems: 'start' }}>
        <Panel pad={false} title="Staffing by portfolio and client" meta="Daily averages · largest shortfall first"
          action={<OutlinedInput id="cc-weekly-search" size="small" placeholder="Find a client" value={query} onChange={(e) => setQuery(e.target.value)}
            inputProps={{ 'aria-label': 'Find a client' }} startAdornment={<InputAdornment position="start"><Search size={14} /></InputAdornment>}
            sx={{ width: 180, height: 30, fontSize: '0.8rem' }} />}>
          <TableContainer sx={{ maxHeight: 520, overflow: 'auto' }}>
            <Table size="small" stickyHeader sx={{ minWidth: 560 }} aria-label="Daily staffing by portfolio and client">
              <TableHead>
                <TableRow>
                  <TableCell>Portfolio / client</TableCell>
                  <TableCell align="right">Actual</TableCell>
                  <TableCell align="right">Forecast</TableCell>
                  <TableCell sx={{ width: 150 }}>Fill rate</TableCell>
                  <TableCell align="right">Absent</TableCell>
                  <TableCell align="right">Absence</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((r) => {
                  const tone: Tone = r.fill < 0.88 ? 'critical' : r.fill < 0.93 ? 'warning' : 'ok';
                  return (
                    <TableRow key={r.name} hover>
                      <TableCell sx={{ fontWeight: 600 }}>{r.name}</TableCell>
                      <TableCell align="right"><Num>{fmt(r.actual, 1)}</Num></TableCell>
                      <TableCell align="right"><Num dim>{fmt(r.forecast)}</Num></TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box sx={{ position: 'relative', flex: 1, height: 6, borderRadius: 3, bgcolor: ops.raised }}>
                            <Box sx={{ position: 'absolute', inset: 0, width: `${Math.min(100, r.fill * 100)}%`, borderRadius: 3, bgcolor: ops.status[tone] }} />
                          </Box>
                          <Box sx={{ width: 44, textAlign: 'right', fontSize: '0.75rem', color: tone === 'ok' ? 'text.secondary' : ops.status[tone], fontWeight: tone === 'ok' ? 400 : 600 }}>
                            <Num>{(r.fill * 100).toFixed(0)}%</Num>
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell align="right"><Num dim={!r.absenceCount}>{fmt(r.absenceCount, 1)}</Num></TableCell>
                      <TableCell align="right" sx={{ color: r.absencePct >= VERINT_RULES.absenceWarn ? ops.status.warning : 'inherit' }}><Num>{r.absencePct.toFixed(1)}%</Num></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Panel>
        <Panel title="Largest staffing gaps" meta="People short of forecast, daily average">
          <Box sx={{ height: 320 }} role="img" aria-label={`Largest gaps: ${gaps.map((g) => `${g.name} ${g.gap}`).join(', ')}`}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={gaps} layout="vertical" margin={{ top: 0, right: 28, bottom: 0, left: 8 }}>
                <CartesianGrid stroke={ops.line} horizontal={false} />
                <XAxis type="number" tick={tick} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="name" tick={{ ...tick, fontFamily: FONT.body, fontSize: 12, fill: ops.text }} width={140} tickLine={false} axisLine={false} />
                <ChartTip {...tip} formatter={(v: number) => [v, 'Short of forecast']} cursor={{ fill: ops.accentSoft }} />
                <Bar dataKey="gap" fill={ops.status.warning} radius={[0, 4, 4, 0]} maxBarSize={18} animationDuration={300}
                  label={{ position: 'right', fill: ops.text, fontSize: 11 }} />
              </BarChart>
            </ResponsiveContainer>
          </Box>
        </Panel>
      </Box>
    </>
  );
}

/* ---------- Unmapped organisations ---------- */

function UnmappedView({ data }: { data: VerintData }) {
  const { ops } = useTheme();
  const [query, setQuery] = useState('');
  const list = data.unmapped.orgs.filter((o) => !query || o.toLowerCase().includes(query.toLowerCase()));
  const site = (o: string) => (/\bHYD\b/.test(o) ? 'Hyderabad' : /\bMLA\b/.test(o) ? 'Manila' : /\bCWC\b/.test(o) ? 'CWC' : '—');
  return (
    <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0,1fr)', lg: 'minmax(0,1fr) minmax(0,2fr)' }, alignItems: 'start' }}>
      <Panel title="Why this matters" meta="Organisations in Verint that are not mapped to a portfolio or client">
        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mb: 1.5 }}>
          <Typography sx={{ fontFamily: FONT.display, fontSize: '3rem', fontWeight: 650, lineHeight: 1, color: ops.status.warning }}>{data.unmapped.total}</Typography>
          <Typography color="text.secondary">unmapped organisations</Typography>
        </Box>
        <Typography variant="body2" sx={{ lineHeight: 1.6, maxWidth: '60ch' }}>
          Associates in these teams are not counted in any client's staffing, so the client figures understate who is actually working.
          Mapping them in Verint closes the gap; SynTinel will pick the change up on the next refresh.
        </Typography>
      </Panel>
      <Panel pad={false} title="Unmapped organisations" meta={`${data.unmapped.orgs.length} of ${data.unmapped.total} shown (captured from Verint)`}
        action={<OutlinedInput id="cc-unmapped-search" size="small" placeholder="Find an organisation" value={query} onChange={(e) => setQuery(e.target.value)}
          inputProps={{ 'aria-label': 'Find an organisation' }} startAdornment={<InputAdornment position="start"><Search size={14} /></InputAdornment>}
          sx={{ width: 210, height: 30, fontSize: '0.8rem' }} />}>
        <Table size="small" aria-label="Unmapped organisations">
          <TableHead><TableRow><TableCell>Organisation</TableCell><TableCell sx={{ width: 120 }}>Site</TableCell></TableRow></TableHead>
          <TableBody>
            {list.map((o) => (
              <TableRow key={o} hover>
                <TableCell sx={{ fontFamily: FONT.mono, fontSize: '0.76rem' }}>{o}</TableCell>
                <TableCell><Typography variant="caption" color="text.secondary">{site(o)}</Typography></TableCell>
              </TableRow>
            ))}
            {list.length === 0 && <TableRow><TableCell colSpan={2} sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>No organisation matches that search.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </Panel>
    </Box>
  );
}

/* ---------- Telephony (JTOCC) ---------- */

function QueuesView({ snap, date, onDate }: { snap: Snapshot; date: string; onDate: (d: string) => void }) {
  const [app, setApp] = useState<AppFilter>('All');
  const [query, setQuery] = useState('');
  const assessed = useMemo(() => snap.clients.map(assess), [snap]);
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assessed.filter((a) => (app === 'All' || a.row.app === app) && (!q || a.row.name.toLowerCase().includes(q) || (a.row.queue ?? '').toLowerCase().includes(q)));
  }, [assessed, app, query]);
  return (
    <>
      <Typography variant="caption" color="text.secondary">Queue, SLA and Workstation login figures from JTOCC (sample from {snap.asOf}).</Typography>
      <FilterBar app={app} onApp={setApp} date={date} onDate={onDate} query={query} onQuery={setQuery} logins={snap.logins} />
      <KpiRow snap={snap} />
      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0,1fr)', xl: 'minmax(0,3fr) minmax(0,1fr)' }, alignItems: 'start' }}>
        <PerformanceTable rows={rows} scope={app === 'All' ? 'All applications' : app} />
        <LoginSummary logins={snap.logins} selected={app} onSelect={setApp} />
      </Box>
    </>
  );
}

/* ---------- view ---------- */

const SUBS: { key: Sub; label: string }[] = [
  { key: 'live', label: 'Live interval' },
  { key: 'weekly', label: 'Weekly staffing' },
  { key: 'queues', label: 'Queues & logins' },
  { key: 'unmapped', label: 'Unmapped orgs' },
];

export function ContactCentreView({ verint, snap, date, onDate }: { verint: VerintData; snap: Snapshot; date: string; onDate: (d: string) => void }) {
  const { ops, breakpoints } = useTheme();
  const wide = useMediaQuery(breakpoints.up('md'));
  const [sub, setSub] = useState<Sub>('live');
  const [drill, setDrill] = useState<Drill>(null);
  const [full, setFull] = useState(false);

  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  // Number keys switch sub-views during a demo (ignored while typing in a field).
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (drill || e.metaKey || e.ctrlKey || e.altKey || /input|textarea|select/i.test(t.tagName)) return;
      const i = Number(e.key) - 1;
      if (i >= 0 && i < SUBS.length) setSub(SUBS[i].key);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [drill]);

  const present = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { /* fullscreen not allowed here */ }
  };

  const adh = weightedAdherence(verint.hubs);
  const k = verint.kpis;
  const forecastCV = verint.clients.reduce((a, x) => a + (x.forecastCV ?? 0), 0);
  const absent = verint.clients.reduce((a, x) => a + (x.forecastStaff - x.actualStaff > 0 ? x.forecastStaff - x.actualStaff : 0), 0);
  const adhTone = adherenceTone(adh.value);

  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 2, flexWrap: 'wrap' }}>
        <Box sx={{ mr: 'auto' }}>
          <Typography sx={{ fontFamily: FONT.display, fontSize: '1.3rem', fontWeight: 650, lineHeight: 1.2 }}>Contact Centre Watch</Typography>
          <Typography variant="caption" color="text.secondary">Staffing, adherence and volume for every hub and client. Select a hub or client to drill in.</Typography>
        </Box>
        <Box sx={{ textAlign: 'right' }}>
          <Typography sx={{ fontWeight: 600, fontSize: '0.85rem', fontVariantNumeric: 'tabular-nums' }}>{verint.intervalDate} · {verint.intervalLabel}</Typography>
          <Typography variant="caption" color="text.secondary">{verint.view} · Verint Real-Time Operations Summary</Typography>
        </Box>
        <Button size="small" variant="outlined" onClick={present} startIcon={full ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          sx={{ borderColor: ops.lineStrong, color: 'text.primary' }}>
          {full ? 'Exit full screen' : 'Present'}
        </Button>
      </Box>

      <Tabs value={sub} onChange={(_, v: Sub) => setSub(v)} aria-label="Contact centre views" variant="scrollable" scrollButtons={false}
        sx={{ borderBottom: `1px solid ${ops.line}`, minHeight: 34, '& .MuiTab-root': { minHeight: 34, py: 0.5 } }}>
        {SUBS.map((s, i) => (
          <Tab key={s.key} value={s.key} id={`cc-tab-${s.key}`} label={
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              {s.label}
              {s.key === 'unmapped' && <Box component="span" sx={{ fontSize: '0.68rem', fontWeight: 700, px: 0.6, borderRadius: 1, bgcolor: ops.statusSoft.warning, color: ops.status.warning }}>{verint.unmapped.total}</Box>}
              <Box component="kbd" sx={{ display: { xs: 'none', lg: 'inline' }, fontFamily: FONT.mono, fontSize: '0.62rem', color: 'text.secondary', border: `1px solid ${ops.line}`, borderRadius: 0.5, px: 0.4 }}>{i + 1}</Box>
            </Box>
          } />
        ))}
      </Tabs>

      <Box role="tabpanel" aria-labelledby={`cc-tab-${sub}`} key={sub}
        sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, animation: 'ccIn .28s cubic-bezier(.16,1,.3,1) both', '@keyframes ccIn': { from: { opacity: 0.5, transform: 'translateY(3px)' } } }}>
        {sub === 'live' && (
          <>
            <Box sx={{ display: 'grid', gap: 1.25, gridTemplateColumns: { xs: 'repeat(2, minmax(0,1fr))', md: 'repeat(5, minmax(0,1fr))' }, '& > :last-child': { gridColumn: { xs: '1 / -1', md: 'auto' } } }}>
              <Tile label="Associates logged in" value={fmt(k.associatesLoggedIn)} note={`${fmt(verint.hubs.reduce((a, h) => a + h.employees, 0))} employees across ${verint.hubs.length} hubs`} />
              <Tile label="Hub adherence" value={adh.value === null ? '–' : adh.value.toFixed(1)} unit="%" status={adhTone === 'idle' ? undefined : adhTone}
                note={`Weighted by headcount · ${adh.reporting} of ${verint.hubs.length} hubs reporting`} />
              <Tile label="Understaffed clients" value={`${k.understaffed}`} unit={`of ${k.clients}`} status={k.understaffed ? 'warning' : 'ok'} note={`${absent} associates short of forecast`} />
              <Tile label="Call volume" value={fmt(k.callVolume)} note={`Forecast ${fmt(forecastCV)} for listed clients`} />
              <Tile label="Avg handle time" value={k.avgAht.toFixed(1)} unit="sec" note="All clients, this interval" />
            </Box>
            <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0,1fr)', lg: 'minmax(0,1fr) minmax(0,1.35fr)' }, alignItems: 'start' }}>
              <HubBoard hubs={verint.hubs} onOpen={(name) => setDrill({ kind: 'hub', name })} />
              <ClientTable clients={verint.clients} onOpen={(name) => setDrill({ kind: 'client', name })} />
            </Box>
          </>
        )}
        {sub === 'weekly' && <WeeklyView data={verint} />}
        {sub === 'queues' && <QueuesView snap={snap} date={date} onDate={onDate} />}
        {sub === 'unmapped' && <UnmappedView data={verint} />}
      </Box>

      <Typography variant="caption" color="text.secondary" sx={{ pb: 1 }}>
        Sample data transcribed from the Verint Real-Time Operations Summary (Nov 6, 2026, 3:15 AM ET). Hub detail other than India, client detail other than eChat, and staffing days other than Nov 4 are illustrative.
      </Typography>

      <Drawer anchor="right" open={!!drill} onClose={() => setDrill(null)}
        PaperProps={{ sx: { width: wide ? 'min(880px, 92vw)' : '100vw', bgcolor: ops.bg, backgroundImage: 'none' } }}>
        {drill?.kind === 'hub' && <HubDrill name={drill.name} onClose={() => setDrill(null)} />}
        {drill?.kind === 'client' && <ClientDrill name={drill.name} interval={verint.intervalLabel} onClose={() => setDrill(null)} />}
      </Drawer>
    </>
  );
}
