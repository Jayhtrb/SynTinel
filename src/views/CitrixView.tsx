import { useMemo, useState } from 'react';
import { Box, ToggleButton, ToggleButtonGroup, Typography, useTheme } from '@mui/material';
import { ExternalLink } from 'lucide-react';
import { Area, CartesianGrid, ComposedChart, Line, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Tile } from '../components/KpiRow';
import { IrcToggle, Num, Panel, Sparkline, StatusIcon, StatusPill } from '../components/ui';
import { connectorName } from '../connectors/registry';
import { analyse, chartRows, CITRIX_RULES, type CitrixData, type CitrixIncident, type Platform, type SiteView } from '../data/citrix';
import { duration } from '../data/health';
import { fmt, rank, type Status } from '../lib/status';
import { FONT } from '../theme';

const PERIODS = [{ days: 1, label: '24 hours' }, { days: 7, label: '7 days' }, { days: 14, label: '14 days' }];
const LABEL: Record<Status, string> = { critical: 'Critical', warning: 'Degraded', ok: 'Healthy', idle: 'No data' };
const when = (iso: string | number) => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
const pct = (d: number | null) => (d === null ? '–' : `${d > 0 ? '+' : ''}${Math.round(d * 100)}%`);

function SiteCard({ s, selected, onSelect }: { s: SiteView; selected: boolean; onSelect: () => void }) {
  const { ops } = useTheme();
  const flagged = s.status !== 'ok';
  const dropped = s.delta !== null && -s.delta >= CITRIX_RULES.degradedDrop;
  return (
    <Box component="button" type="button" onClick={onSelect} aria-pressed={selected}
      aria-label={`${s.platform} ${s.region}: ${LABEL[s.status]}, ${s.current} sessions. Show details`}
      sx={{
        font: 'inherit', color: 'inherit', textAlign: 'left', cursor: 'pointer', position: 'relative', overflow: 'hidden', minWidth: 0,
        bgcolor: ops.surface, backgroundImage: ops.sheen, borderRadius: 1.5, p: 1.75, pl: 2.25,
        border: `1px solid ${selected ? ops.status[s.status] : ops.line}`, boxShadow: selected ? `0 0 0 1px ${ops.status[s.status]}, ${ops.shadow}` : ops.shadow,
        display: 'flex', flexDirection: 'column', gap: 0.9, transition: 'transform .16s ease, border-color .16s ease',
        '&:hover': { transform: 'translateY(-2px)', borderColor: ops.status[s.status] },
        '&::before': { content: '""', position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, bgcolor: ops.status[s.status] },
      }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Typography sx={{ fontFamily: FONT.display, fontWeight: 650, fontSize: '0.95rem' }}>{s.region}</Typography>
        <StatusPill status={s.status} label={LABEL[s.status]} />
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 1.5 }}>
        <Box>
          <Typography sx={{ fontFamily: FONT.display, fontVariantNumeric: 'tabular-nums', fontSize: '1.7rem', fontWeight: 650, lineHeight: 1, color: flagged ? ops.status[s.status] : 'text.primary' }}>
            {fmt(s.current)}
          </Typography>
          <Typography variant="caption" color="text.secondary">active sessions</Typography>
        </Box>
        <Box sx={{ width: 110, flexShrink: 0 }} title="Sessions, last 48 hours">
          <Sparkline values={s.series.slice(-48).map((p) => p.sessions)} color={flagged ? ops.status[s.status] : ops.accent} />
        </Box>
      </Box>
      <Typography variant="caption" sx={{ color: dropped ? ops.status[s.status] : 'text.secondary', fontWeight: dropped ? 600 : 400 }}>
        {s.delta === null ? 'No comparison' : <><Num>{pct(s.delta)}</Num> vs last week</>} · peak <Num>{fmt(s.peak24h)}</Num> in 24h
        {s.open.length > 0 && <> · <Box component="span" sx={{ color: ops.status[s.status], fontWeight: 600 }}>{s.open.length} open major incident{s.open.length > 1 ? 's' : ''}</Box></>}
      </Typography>
    </Box>
  );
}

function IncidentList({ incidents, asOf, sites, empty }: { incidents: CitrixIncident[]; asOf: string; sites: SiteView[]; empty: string }) {
  const { ops } = useTheme();
  if (!incidents.length) return <Typography variant="caption" color="text.secondary" component="div" sx={{ py: 1 }}>{empty}</Typography>;
  return (
    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
      {incidents.map((i) => {
        const site = sites.find((s) => s.id === i.siteId);
        return (
          <Box component="li" key={i.id} sx={{ display: 'grid', gridTemplateColumns: 'auto minmax(0,1fr)', columnGap: 1, py: 0.9, borderBottom: `1px solid ${ops.line}`, '&:last-of-type': { borderBottom: 0 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6, alignSelf: 'start', pt: 0.2 }}>
              <StatusIcon status={i.state === 'Open' ? (i.priority <= 'P2' ? 'critical' : 'warning') : 'idle'} size={13} />
              <Box sx={{ fontFamily: FONT.mono, fontSize: '0.72rem', fontWeight: 600 }}>{i.priority}</Box>
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontSize: '0.8rem', lineHeight: 1.35 }}>{i.summary}</Typography>
              <Typography variant="caption" color="text.secondary" component="div">
                {i.url ? <Box component="a" href={i.url} target="_blank" rel="noreferrer" sx={{ color: ops.accent }}>{i.id} <ExternalLink size={10} /></Box> : i.id}
                {' · '}{site ? `${site.platform} ${site.region}` : 'Site not identified'} · {connectorName(i.source)}
              </Typography>
              <Typography variant="caption" component="div" sx={{ color: i.state === 'Open' ? ops.status.warning : 'text.secondary', fontWeight: i.state === 'Open' ? 600 : 400 }}>
                {when(i.openedAt)} · {i.state === 'Open' ? `open ${duration(i.openedAt, asOf)}` : `resolved in ${duration(i.openedAt, i.resolvedAt ?? asOf)}`}
              </Typography>
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}

function SiteDetail({ s, data, sites, irc, onIrc }: { s: SiteView; data: CitrixData; sites: SiteView[]; irc: boolean; onIrc: (v: boolean) => void }) {
  const { ops } = useTheme();
  const [days, setDays] = useState(7);
  const rows = useMemo(() => chartRows(s, days), [s, days]);
  const [from, to] = [rows[0]?.ts ?? 0, rows[rows.length - 1]?.ts ?? 0];
  const asOfMs = new Date(data.asOf).getTime();
  const siteIncidents = s.incidents.filter((i) => i.ircManaged === irc);
  const bands = siteIncidents
    .map((i) => ({ i, x1: Math.max(from, new Date(i.openedAt).getTime()), x2: Math.min(to, i.resolvedAt ? new Date(i.resolvedAt).getTime() : asOfMs) }))
    .filter((b) => b.x2 > from && b.x1 < to)
    .map((b) => ({ ...b, x2: Math.min(to, Math.max(b.x2, b.x1 + 3600000)) })); // keep short incidents visible
  const inWindow = siteIncidents.filter((i) => new Date(i.resolvedAt ?? data.asOf).getTime() >= from).sort((a, b) => (a.state === b.state ? b.openedAt.localeCompare(a.openedAt) : a.state === 'Open' ? -1 : 1));
  const tick = { fill: ops.muted, fontSize: 11, fontFamily: FONT.mono };
  // One tick per day at midnight ET (every 4 hours on the 24-hour view), so labels never repeat.
  const step = days === 1 ? 4 * 3600000 : 86400000;
  const ticks: number[] = [];
  for (let t = Math.ceil((from - 4 * 3600000) / step) * step + 4 * 3600000; t <= to; t += step) ticks.push(t);
  const tickFmt = (t: number) => days === 1
    ? new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', timeZone: 'America/New_York' })
    : new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/New_York' });

  return (
    <Panel pad={false} title={`Citrix Cloud ${s.platform} · ${s.region}`} meta={s.reason}
      action={
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <StatusPill status={s.status} label={LABEL[s.status]} />
          <IrcToggle value={irc} onChange={onIrc} />
          <ToggleButtonGroup size="small" exclusive value={days} onChange={(_, v) => v && setDays(v)} aria-label="Chart period">
            {PERIODS.map((p) => <ToggleButton key={p.days} value={p.days}>{p.label}</ToggleButton>)}
          </ToggleButtonGroup>
        </Box>
      }>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', lg: 'minmax(0,1.9fr) minmax(0,1fr)' }, borderTop: `1px solid ${ops.line}` }}>
        <Box sx={{ p: 2.25, minWidth: 0 }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2.5, rowGap: 0.5, mb: 1 }}>
            <Legend swatch={<Box sx={{ width: 14, borderTop: `2.5px solid ${ops.accent}` }} />} label="Established sessions" value={fmt(s.current)} />
            <Legend swatch={<Box sx={{ width: 14, borderTop: `2px dashed ${ops.muted}` }} />} label="Same hour last week" value={fmt(s.baseline)} />
            <Legend swatch={<Box sx={{ width: 12, height: 10, bgcolor: ops.statusSoft.critical, border: `1px solid ${ops.status.critical}` }} />} label={irc ? 'Major incident window' : 'Single-user incident window'} />
          </Box>
          <Box sx={{ height: { xs: 240, xl: 300 } }} role="img" aria-label={`${s.platform} ${s.region} sessions over ${days} days with ${bands.length} incident windows marked`}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: -8 }}>
                <CartesianGrid stroke={ops.line} vertical={false} />
                <XAxis dataKey="ts" type="number" scale="time" domain={[from, to]} tick={tick} tickLine={false} axisLine={{ stroke: ops.lineStrong }} tickFormatter={tickFmt} ticks={ticks} interval="preserveStartEnd" minTickGap={30} />
                <YAxis tick={tick} tickLine={false} axisLine={false} width={52} domain={[0, 'auto']} tickFormatter={(v: number) => fmt(v)} />
                <Tooltip cursor={{ stroke: ops.lineStrong }} labelFormatter={(t: number) => `${when(t)} ET`}
                  contentStyle={{ background: ops.raised, border: `1px solid ${ops.lineStrong}`, borderRadius: 6, fontSize: 12, color: ops.text }}
                  labelStyle={{ color: ops.muted, marginBottom: 2 }} itemStyle={{ color: ops.text, padding: 0 }}
                  formatter={(v: number, name: string) => [fmt(v), name]} />
                {bands.map((b) => (
                  <ReferenceArea key={b.i.id} x1={b.x1} x2={b.x2} fill={ops.status.critical} fillOpacity={0.14} stroke={ops.status.critical} strokeOpacity={0.6} ifOverflow="hidden" />
                ))}
                <Area type="monotone" dataKey="sessions" name="Sessions" stroke={ops.accent} strokeWidth={2} fill={ops.accent} fillOpacity={0.12} dot={false} activeDot={{ r: 4, stroke: ops.surface, strokeWidth: 2 }} animationDuration={300} />
                <Line type="monotone" dataKey="lastWeek" name="Last week" stroke={ops.muted} strokeWidth={1.5} strokeDasharray="5 4" dot={false} activeDot={false} animationDuration={300} connectNulls />
              </ComposedChart>
            </ResponsiveContainer>
          </Box>
        </Box>
        <Box sx={{ p: 2.25, borderLeft: { lg: `1px solid ${ops.line}` }, borderTop: { xs: `1px solid ${ops.line}`, lg: 0 }, minWidth: 0 }}>
          <Typography variant="overline" color="text.secondary">{irc ? 'Major incidents' : 'Single-user incidents'} for this site</Typography>
          <IncidentList incidents={inWindow} asOf={data.asOf} sites={sites} empty={irc ? 'No major Citrix incidents for this site in the selected period.' : 'No single-user Citrix incidents for this site in the selected period.'} />
        </Box>
      </Box>
    </Panel>
  );
}

const Legend = ({ swatch, label, value }: { swatch: React.ReactNode; label: string; value?: string }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
    <Box aria-hidden sx={{ display: 'flex' }}>{swatch}</Box>
    <Typography variant="caption" color="text.secondary">{label}</Typography>
    {value && <Typography variant="caption" sx={{ fontFamily: FONT.mono, fontWeight: 600 }}>{value}</Typography>}
  </Box>
);

export function CitrixView({ data }: { data: CitrixData }) {
  const sites = useMemo(() => analyse(data), [data]);
  const worstFirst = [...sites].sort((a, b) => rank(b.status) - rank(a.status));
  const [selected, setSelected] = useState<string>(worstFirst[0]?.id ?? '');
  const current = sites.find((s) => s.id === selected) ?? worstFirst[0];

  const total = (p: Platform) => sites.filter((s) => s.platform === p).reduce((a, s) => a + s.current, 0);
  const flagged = sites.filter((s) => s.status !== 'ok');
  const [irc, setIrc] = useState(true);
  const openAll = data.incidents.filter((i) => i.state === 'Open');
  const open = openAll.filter((i) => i.ircManaged);
  const unassigned = openAll.filter((i) => !i.siteId && i.ircManaged === irc);

  return (
    <>
      <Box>
        <Typography sx={{ fontFamily: FONT.display, fontSize: '1.3rem', fontWeight: 650, lineHeight: 1.2 }}>Citrix Watch</Typography>
        <Typography variant="caption" color="text.secondary">
          Live session load for Citrix Cloud on AWS and Azure, region by region, set against Citrix incidents. {data.live ? '' : data.sampleRegions}
        </Typography>
      </Box>

      <Box sx={{ display: 'grid', gap: 1.25, gridTemplateColumns: { xs: 'repeat(2, minmax(0,1fr))', md: 'repeat(5, minmax(0,1fr))' }, '& > :last-child': { gridColumn: { xs: '1 / -1', md: 'auto' } } }}>
        <Tile label="Active sessions" value={fmt(total('AWS') + total('Azure'))} note={`Across ${sites.length} sites`} />
        <Tile label="Citrix Cloud AWS" value={fmt(total('AWS'))} note={`${sites.filter((s) => s.platform === 'AWS').length} regions`} />
        <Tile label="Citrix Cloud Azure" value={fmt(total('Azure'))} note={`${sites.filter((s) => s.platform === 'Azure').length} regions`} />
        <Tile label="Sites flagged" value={`${flagged.length}`} unit={`of ${sites.length}`}
          status={flagged.some((s) => s.status === 'critical') ? 'critical' : flagged.length ? 'warning' : 'ok'}
          note={flagged.length ? flagged.map((s) => `${s.platform} ${s.region}`).join(', ') : 'All sites in line with last week'} />
        <Tile label="Open major incidents" value={`${open.length}`} status={open.some((i) => i.priority === 'P1') ? 'critical' : open.length ? 'warning' : 'ok'}
          note={`${openAll.length - open.length} single-user ticket${openAll.length - open.length === 1 ? '' : 's'} open`} />
      </Box>

      {(['AWS', 'Azure'] as Platform[]).map((p) => (
        <Box key={p} component="section" aria-label={`Citrix Cloud ${p}`} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography variant="overline" color="text.secondary">Citrix Cloud {p}</Typography>
          <Box sx={{ display: 'grid', gap: 1.25, gridTemplateColumns: { xs: 'minmax(0,1fr)', sm: 'repeat(2, minmax(0,1fr))', lg: 'repeat(4, minmax(0,1fr))' } }}>
            {sites.filter((s) => s.platform === p).map((s) => <SiteCard key={s.id} s={s} selected={current?.id === s.id} onSelect={() => setSelected(s.id)} />)}
          </Box>
        </Box>
      ))}

      {current && <SiteDetail s={current} data={data} sites={sites} irc={irc} onIrc={setIrc} />}

      {unassigned.length > 0 && (
        <Panel title="Citrix incidents without a site" meta="Open incidents that mention Citrix but no platform and region">
          <IncidentList incidents={unassigned} asOf={data.asOf} sites={sites} empty="" />
        </Panel>
      )}
    </>
  );
}
