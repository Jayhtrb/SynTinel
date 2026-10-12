import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, IconButton, InputAdornment, OutlinedInput, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, ToggleButton, ToggleButtonGroup, Tooltip, Typography, useTheme } from '@mui/material';
import { ArrowRight, ExternalLink, Search, X } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip as ChartTip, XAxis, YAxis } from 'recharts';
import { Tile } from '../components/KpiRow';
import { IrcToggle, Num, Panel, Sparkline, StatusIcon, StatusPill } from '../components/ui';
import { connectorName } from '../connectors/registry';
import { duration, portfolioCode, PORTFOLIO_LABEL, sev, SVC_LABEL, summarise, toStatus, trend, type HealthData, type Incident, type PortfolioHealth, type ServiceHealth } from '../data/health';
import { FONT } from '../theme';

const PERIODS = [{ days: 1, label: '24 hours' }, { days: 7, label: '7 days' }, { days: 30, label: '30 days' }];
const within = (list: Incident[], asOf: string, days: number) => {
  const from = new Date(asOf).getTime() - days * 86400000;
  return list.filter((i) => new Date(i.openedAt).getTime() >= from);
};
const when = (iso: string) => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });

/* ---------- portfolio card ---------- */

function PortfolioCard({ p, selected, onSelect, spark }: { p: PortfolioHealth; selected: boolean; onSelect: () => void; spark: number[] }) {
  const { ops } = useTheme();
  const empty = p.total === 0;
  const s = empty ? 'idle' : toStatus(p.status);
  const code = portfolioCode(p.name);
  const healthy = p.total - p.affected.length;
  return (
    <Box component="button" type="button" onClick={onSelect} aria-pressed={selected}
      aria-label={`${p.name}: ${PORTFOLIO_LABEL[p.status]}, ${p.affected.length} of ${p.total} services affected. Show details`}
      sx={{
        font: 'inherit', color: 'inherit', textAlign: 'left', cursor: 'pointer', position: 'relative', overflow: 'hidden', minWidth: 0,
        bgcolor: ops.surface, backgroundImage: ops.sheen, borderRadius: 1.5, p: 2, pl: 2.5,
        border: `1px solid ${selected ? ops.status[s] : ops.line}`,
        boxShadow: selected ? `0 0 0 1px ${ops.status[s]}, ${ops.shadow}` : ops.shadow,
        display: 'flex', flexDirection: 'column', gap: 1.25,
        transition: 'transform .16s ease, border-color .16s ease, box-shadow .16s ease',
        '&:hover': { transform: 'translateY(-2px)', borderColor: ops.status[s] },
        '&::before': { content: '""', position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, bgcolor: ops.status[s] },
      }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75, minWidth: 0 }}>
          <Typography sx={{ fontFamily: FONT.display, fontWeight: 650, fontSize: '0.98rem', lineHeight: 1.25 }}>{p.name}</Typography>
          {code && <Box component="span" sx={{ fontFamily: FONT.mono, fontSize: '0.68rem', fontWeight: 600, color: 'text.secondary', border: `1px solid ${ops.lineStrong}`, borderRadius: 0.75, px: 0.5, lineHeight: 1.5 }}>{code}</Box>}
        </Box>
        <StatusPill status={s} label={empty ? 'Not mapped' : PORTFOLIO_LABEL[p.status]} />
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75 }}>
          <Typography sx={{ fontFamily: FONT.display, fontVariantNumeric: 'tabular-nums', fontSize: '2rem', fontWeight: 650, lineHeight: 1, color: p.affected.length ? ops.status[s] : 'text.primary' }}>
            {p.affected.length}
          </Typography>
          <Typography variant="caption" color="text.secondary">{empty ? 'services mapped' : `of ${p.total} ${p.total === 1 ? 'service' : 'services'} affected`}</Typography>
        </Box>
        <Box sx={{ width: 96, flexShrink: 0 }} title="Incidents opened per day, last 14 days">
          <Sparkline values={spark} color={p.affected.length ? ops.status[s] : ops.muted} />
        </Box>
      </Box>

      {/* Health split: down, degraded, healthy */}
      <Box role="img" aria-label={`${p.down} down, ${p.degraded} degraded, ${healthy} healthy`}
        sx={{ display: 'flex', gap: '2px', height: 6, borderRadius: 3, overflow: 'hidden' }}>
        {empty && <Box sx={{ flex: 1, bgcolor: ops.raised }} />}
        {p.down > 0 && <Box sx={{ flex: `${p.down} 0 6px`, bgcolor: ops.status.critical }} />}
        {p.degraded > 0 && <Box sx={{ flex: `${p.degraded} 0 6px`, bgcolor: ops.status.warning }} />}
        <Box sx={{ flex: `${healthy} 0 0`, bgcolor: ops.status.ok, opacity: 0.55 }} />
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, minHeight: 34 }}>
        <Typography variant="caption" color="text.secondary" sx={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          {p.headline}
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.4, color: selected ? ops.status[s] : ops.accent, fontSize: '0.75rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
          {selected ? 'Showing' : 'Details'} <ArrowRight size={13} aria-hidden />
        </Box>
      </Box>
    </Box>
  );
}

/* ---------- incident trend ---------- */

function IncidentTrend({ incidents, asOf, days, scope, onClearService, irc, onIrc }: {
  incidents: Incident[]; asOf: string; days: number; scope: { label: string; isService: boolean }; onClearService: () => void;
  irc: boolean; onIrc: (v: boolean) => void;
}) {
  const { ops } = useTheme();
  const data = useMemo(() => trend(incidents, asOf, days), [incidents, asOf, days]);
  const recent = within(incidents, asOf, days);
  const open = recent.filter((i) => i.state === 'Open').length;
  const tick = { fill: ops.muted, fontSize: 11, fontFamily: FONT.mono };
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25, minWidth: 0 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Typography variant="overline" color="text.secondary">Incident trend</Typography>
        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, px: 1, py: 0.2, borderRadius: 10, bgcolor: scope.isService ? ops.accentSoft : ops.raised, color: scope.isService ? ops.accent : ops.text, fontSize: '0.75rem', fontWeight: 600 }}>
          {scope.label}
          {scope.isService && (
            <IconButton size="small" onClick={onClearService} aria-label="Show the whole portfolio" sx={{ p: 0.1, color: 'inherit' }}><X size={12} /></IconButton>
          )}
        </Box>
        <Box sx={{ ml: 'auto' }}><IrcToggle value={irc} onChange={onIrc} /></Box>
      </Box>
      <Typography variant="caption" color="text.secondary">
        <Num>{recent.length}</Num> {irc ? 'major' : 'single-user'} incidents · <Num>{open}</Num> open
      </Typography>
      <Box sx={{ height: 170 }} role="img" aria-label={`${recent.length} incidents for ${scope.label} in the selected period`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: -22 }}>
            <CartesianGrid stroke={ops.line} vertical={false} />
            <XAxis dataKey="t" tick={tick} tickLine={false} axisLine={{ stroke: ops.lineStrong }} minTickGap={28} />
            <YAxis tick={tick} tickLine={false} axisLine={false} allowDecimals={false} width={48} />
            <ChartTip cursor={{ fill: ops.accentSoft }}
              contentStyle={{ background: ops.raised, border: `1px solid ${ops.lineStrong}`, borderRadius: 6, fontSize: 12, color: ops.text }}
              labelStyle={{ color: ops.muted }} itemStyle={{ color: ops.text, padding: 0 }}
              formatter={(v: number) => [v, irc ? 'Major incidents opened' : 'Single-user incidents opened']} />
            <Bar dataKey="incidents" fill={irc ? ops.accent : ops.series[1]} radius={[3, 3, 0, 0]} maxBarSize={22} animationDuration={300} />
          </BarChart>
        </ResponsiveContainer>
      </Box>
      <Box sx={{ borderTop: `1px solid ${ops.line}`, pt: 1 }}>
        <Typography variant="overline" color="text.secondary">Recent incidents</Typography>
        {recent.length === 0 && <Typography variant="caption" color="text.secondary" component="div" sx={{ py: 1 }}>{irc ? 'No major incidents in this period.' : 'No single-user incidents in this period.'}</Typography>}
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, maxHeight: 212, overflowY: 'auto' }}>
          {recent.slice(0, 12).map((i) => (
            <Box component="li" key={i.id + i.serviceId} sx={{ display: 'grid', gridTemplateColumns: 'auto minmax(0,1fr) auto', columnGap: 1, alignItems: 'baseline', py: 0.6, borderBottom: `1px solid ${ops.line}`, '&:last-of-type': { borderBottom: 0 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
                <StatusIcon status={i.state === 'Open' ? (i.priority <= 'P2' ? 'critical' : 'warning') : 'idle'} size={12} />
                <Box sx={{ fontFamily: FONT.mono, fontSize: '0.72rem', fontWeight: 600 }}>{i.priority}</Box>
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography noWrap sx={{ fontSize: '0.78rem' }} title={i.summary}>{i.summary}</Typography>
                <Typography variant="caption" color="text.secondary" noWrap component="div">
                  {i.url ? <Box component="a" href={i.url} target="_blank" rel="noreferrer" sx={{ color: ops.accent }}>{i.id} <ExternalLink size={10} /></Box> : i.id}
                  {' · '}{i.service} · {connectorName(i.source)}
                </Typography>
              </Box>
              <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                {when(i.openedAt)}<br />{i.state === 'Open' ? <Box component="span" sx={{ color: ops.status.warning, fontWeight: 600 }}>open {duration(i.openedAt, asOf)}</Box> : `resolved in ${duration(i.openedAt, i.resolvedAt ?? asOf)}`}
              </Typography>
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}

/* ---------- drill-down ---------- */

function DrillDown({ p, data, days, onClose, irc, onIrc }: { p: PortfolioHealth; data: HealthData; days: number; onClose: () => void; irc: boolean; onIrc: (v: boolean) => void }) {
  const { ops } = useTheme();
  const [show, setShow] = useState<'affected' | 'all'>(p.affected.length ? 'affected' : 'all');
  const [query, setQuery] = useState('');
  const [svcId, setSvcId] = useState<string | null>(null);
  useEffect(() => { setShow(p.affected.length ? 'affected' : 'all'); setSvcId(null); setQuery(''); }, [p.name, p.affected.length]);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of within(data.incidents, data.asOf, days)) m.set(i.serviceId, (m.get(i.serviceId) ?? 0) + 1);
    return m;
  }, [data, days]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (show === 'affected' ? p.affected : p.services)
      .filter((s) => !q || `${s.name} ${s.capability} ${s.description}`.toLowerCase().includes(q))
      .sort((a, b) => sev(b.status) - sev(a.status) || (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || a.name.localeCompare(b.name));
  }, [p, show, query, counts]);

  const svc: ServiceHealth | undefined = p.services.find((s) => s.id === svcId);
  const incidents = data.incidents.filter((i) => (svc ? i.serviceId === svc.id : i.portfolio === p.name));

  return (
    <Panel pad={false} title={p.name}
      meta={p.total === 0 ? 'No services are mapped to this portfolio yet. Add them to src/data/catalog.json.' : p.affected.length ? `${p.down} down · ${p.degraded} degraded · ${p.total - p.affected.length} healthy` : `All ${p.total} services healthy`}
      action={
        <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <StatusPill status={toStatus(p.status)} label={PORTFOLIO_LABEL[p.status]} />
          <ToggleButtonGroup size="small" exclusive value={show} onChange={(_, v) => v && setShow(v)} aria-label="Services shown">
            <ToggleButton value="affected" disabled={!p.affected.length}>Affected {p.affected.length}</ToggleButton>
            <ToggleButton value="all">All {p.total}</ToggleButton>
          </ToggleButtonGroup>
          <OutlinedInput id="svc-search" size="small" placeholder="Find a service" value={query} onChange={(e) => setQuery(e.target.value)}
            inputProps={{ 'aria-label': 'Find a service' }} startAdornment={<InputAdornment position="start"><Search size={14} /></InputAdornment>}
            sx={{ width: 180, height: 30, fontSize: '0.8rem' }} />
          <Tooltip title="Close details"><IconButton size="small" onClick={onClose} aria-label="Close details"><X size={16} /></IconButton></Tooltip>
        </Box>
      }>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', lg: 'minmax(0,1.7fr) minmax(0,1fr)' }, borderTop: `1px solid ${ops.line}` }}>
        <TableContainer sx={{ overflow: 'auto', maxHeight: 470 }}>
          <Table size="small" stickyHeader sx={{ minWidth: 640 }} aria-label={`${p.name} services`}>
            <TableHead>
              <TableRow>
                <TableCell sx={{ width: 112 }}>Health</TableCell>
                <TableCell>Service</TableCell>
                <TableCell>Impact</TableCell>
                <TableCell align="right">Since</TableCell>
                <TableCell align="right">{irc ? 'Major incidents' : 'Single-user'}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((s) => {
                const on = s.id === svcId;
                return (
                  <TableRow key={s.id} hover selected={on} onClick={() => setSvcId(on ? null : s.id)} tabIndex={0}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSvcId(on ? null : s.id); } }}
                    aria-selected={on} title="Show this service's incident trend"
                    sx={{ cursor: 'pointer', '&.Mui-selected, &.Mui-selected:hover': { bgcolor: ops.accentSoft }, '& td': { verticalAlign: 'top' } }}>
                    <TableCell><StatusPill status={toStatus(s.status)} label={SVC_LABEL[s.status]} /></TableCell>
                    <TableCell sx={{ minWidth: 170 }}>
                      <Typography sx={{ fontWeight: 600, fontSize: '0.8125rem', lineHeight: 1.3, fontFamily: FONT.mono }}>{s.name}</Typography>
                      <Typography variant="caption" color="text.secondary">{s.capability}</Typography>
                    </TableCell>
                    <TableCell sx={{ minWidth: 220 }}>
                      {s.status === 'healthy'
                        ? <Typography variant="caption" color="text.secondary">{s.description}</Typography>
                        : <>
                            <Typography sx={{ fontSize: '0.8rem', lineHeight: 1.35 }}>{s.impact ?? `${s.name} is ${SVC_LABEL[s.status].toLowerCase()}.`}</Typography>
                            <Typography variant="caption" color="text.secondary">{s.description}{s.sources.length ? ` · via ${s.sources.map(connectorName).join(', ')}` : ''}</Typography>
                          </>}
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      {s.since ? <><Num>{duration(s.since, data.asOf)}</Num><Typography variant="caption" color="text.secondary" component="div">{when(s.since)}</Typography></> : <Num dim>–</Num>}
                    </TableCell>
                    <TableCell align="right"><Num dim={!counts.get(s.id)}>{counts.get(s.id) ?? 0}</Num></TableCell>
                  </TableRow>
                );
              })}
              {rows.length === 0 && (
                <TableRow><TableCell colSpan={5} sx={{ py: 4, textAlign: 'center', color: 'text.secondary', borderBottom: 0 }}>No services match. Clear the search or switch to All.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
        <Box sx={{ p: 2.25, borderLeft: { lg: `1px solid ${ops.line}` }, borderTop: { xs: `1px solid ${ops.line}`, lg: 0 }, minWidth: 0 }}>
          <IncidentTrend incidents={incidents} asOf={data.asOf} days={days} irc={irc} onIrc={onIrc}
            scope={{ label: svc ? svc.name : `All ${p.name} services`, isService: !!svc }} onClearService={() => setSvcId(null)} />
        </Box>
      </Box>
    </Panel>
  );
}

/* ---------- view ---------- */

export function ServiceHealthView({ data }: { data: HealthData }) {
  const { ops } = useTheme();
  const [days, setDays] = useState(7);
  const [irc, setIrc] = useState(true);
  const portfolios = useMemo(() => summarise(data), [data]);
  // Health comes from the full data; every incident view follows the IRC-Managed toggle.
  const shown = useMemo(() => ({ ...data, incidents: data.incidents.filter((i) => i.ircManaged === irc) }), [data, irc]);
  const [selected, setSelected] = useState<string | null>(() => portfolios.find((p) => p.status !== 'healthy')?.name ?? null);
  const drillRef = useRef<HTMLDivElement>(null);

  const affected = data.services.filter((s) => s.status !== 'healthy');
  const impactedPortfolios = portfolios.filter((p) => p.status !== 'healthy').length;
  const caps = new Map<string, { down: number; degraded: number }>();
  for (const s of affected) {
    const c = caps.get(s.capability) ?? { down: 0, degraded: 0 };
    c[s.status === 'down' ? 'down' : 'degraded']++;
    caps.set(s.capability, c);
  }
  const capList = [...caps.entries()].sort((a, b) => b[1].down + b[1].degraded - (a[1].down + a[1].degraded));
  const capMax = Math.max(1, ...capList.map(([, c]) => c.down + c.degraded));
  const openAll = data.incidents.filter((i) => i.state === 'Open');
  const open = openAll.filter((i) => i.ircManaged);
  const singleOpen = openAll.length - open.length;
  const major = open.filter((i) => i.priority === 'P1').length;
  const healthyPct = ((data.services.length - affected.length) / data.services.length) * 100;
  const current = portfolios.find((p) => p.name === selected) ?? null;

  const pick = (name: string) => {
    const next = selected === name ? null : name;
    setSelected(next);
    if (next) window.requestAnimationFrame(() => drillRef.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' }));
  };

  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
        <Box sx={{ mr: 'auto' }}>
          <Typography sx={{ fontFamily: FONT.display, fontSize: '1.3rem', fontWeight: 650, lineHeight: 1.2 }}>Service Watch</Typography>
          <Typography variant="caption" color="text.secondary">Middleware health for every Workstation portfolio. Select a portfolio to see what is affected, why, and how often it breaks.</Typography>
        </Box>
        <ToggleButtonGroup size="small" exclusive value={days} onChange={(_, v) => v && setDays(v)} aria-label="Incident period">
          {PERIODS.map((p) => <ToggleButton key={p.days} value={p.days}>{p.label}</ToggleButton>)}
        </ToggleButtonGroup>
      </Box>

      <Box sx={{ display: 'grid', gap: 1.25, gridTemplateColumns: { xs: 'repeat(2, minmax(0,1fr))', md: 'repeat(5, minmax(0,1fr))' }, '& > :last-child': { gridColumn: { xs: '1 / -1', md: 'auto' } } }}>
        <Tile label="Portfolios affected" value={`${impactedPortfolios}`} unit={`of ${portfolios.length}`}
          status={portfolios.some((p) => p.status === 'down') ? 'critical' : impactedPortfolios ? 'warning' : 'ok'}
          note={impactedPortfolios ? portfolios.filter((p) => p.status !== 'healthy').map((p) => p.name).join(', ') : 'No portfolio impact'} />
        <Tile label="Services affected" value={`${affected.length}`} unit={`of ${data.services.length}`}
          status={affected.some((s) => s.status === 'down') ? 'critical' : affected.length ? 'warning' : 'ok'}
          note={`${affected.filter((s) => s.status === 'down').length} down · ${affected.filter((s) => s.status === 'degraded').length} degraded`} />
        <Tile label="Capabilities affected" value={`${caps.size}`} status={caps.size ? 'warning' : 'ok'} note={capList[0] ? `Most affected: ${capList[0][0]}` : 'None'} />
        <Tile label="Open major incidents" value={`${open.length}`} status={major ? 'critical' : open.length ? 'warning' : 'ok'} note={`${major} at P1 · ${singleOpen} single-user open`} />
        <Tile label="Services healthy" value={healthyPct.toFixed(1)} unit="%" status="ok" note={`${data.services.length - affected.length} of ${data.services.length} monitored`} />
      </Box>

      <Box sx={{ display: 'grid', gap: 1.25, gridTemplateColumns: { xs: 'minmax(0,1fr)', sm: 'repeat(2, minmax(0,1fr))', md: 'repeat(3, minmax(0,1fr))', xl: `repeat(${Math.min(6, portfolios.length)}, minmax(0,1fr))` } }}>
        {portfolios.map((p) => (
          <PortfolioCard key={p.name} p={p} selected={selected === p.name} onSelect={() => pick(p.name)}
            spark={trend(shown.incidents.filter((i) => i.portfolio === p.name), data.asOf, 14).map((b) => b.incidents)} />
        ))}
      </Box>

      <Box ref={drillRef} sx={{ scrollMarginTop: 72 }}>
        {current ? <DrillDown p={current} data={shown} days={days} irc={irc} onIrc={setIrc} onClose={() => setSelected(null)} /> : (
          <Box sx={{ border: `1px dashed ${ops.lineStrong}`, borderRadius: 1.5, py: 3, textAlign: 'center', color: 'text.secondary' }}>
            Select a portfolio above to see its services, impact and incident trend.
          </Box>
        )}
      </Box>

      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0,1fr)', lg: 'minmax(0,1.7fr) minmax(0,1fr)' } }}>
        <Panel title="Incident trend, all portfolios" meta={irc ? 'Major incidents opened across every monitored service' : 'Single-user incidents opened across every monitored service'}
          action={<IrcToggle value={irc} onChange={setIrc} />}>
          <IncidentTrendAll data={shown} days={days} irc={irc} />
        </Panel>
        <Panel title="Affected capabilities" meta={capList.length ? 'Services down or degraded, by Workstation capability' : 'Nothing affected right now'}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {capList.map(([name, c]) => (
              <Box key={name} sx={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', rowGap: 0.4, columnGap: 1, alignItems: 'baseline' }}>
                <Typography noWrap sx={{ fontSize: '0.8rem' }} title={name}>{name}</Typography>
                <Typography variant="caption" color="text.secondary"><Num>{c.down + c.degraded}</Num></Typography>
                <Box sx={{ gridColumn: '1 / 3', display: 'flex', gap: '2px', height: 6 }} role="img" aria-label={`${name}: ${c.down} down, ${c.degraded} degraded`}>
                  {c.down > 0 && <Box sx={{ width: `${(c.down / capMax) * 100}%`, bgcolor: ops.status.critical, borderRadius: 3 }} />}
                  {c.degraded > 0 && <Box sx={{ width: `${(c.degraded / capMax) * 100}%`, bgcolor: ops.status.warning, borderRadius: 3 }} />}
                </Box>
              </Box>
            ))}
            {capList.length > 0 && (
              <Box sx={{ display: 'flex', gap: 2, pt: 0.5 }}>
                {(['critical', 'warning'] as const).map((k) => (
                  <Box key={k} sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
                    <StatusIcon status={k} size={12} /><Typography variant="caption" color="text.secondary">{k === 'critical' ? 'Down' : 'Degraded'}</Typography>
                  </Box>
                ))}
              </Box>
            )}
          </Box>
        </Panel>
      </Box>
    </>
  );
}

function IncidentTrendAll({ data, days, irc }: { data: HealthData; days: number; irc: boolean }) {
  const { ops } = useTheme();
  const points = useMemo(() => trend(data.incidents, data.asOf, days), [data, days]);
  const tick = { fill: ops.muted, fontSize: 11, fontFamily: FONT.mono };
  return (
    <Box sx={{ height: 220 }} role="img" aria-label={`Incidents opened over the last ${days === 1 ? '24 hours' : `${days} days`}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={points} margin={{ top: 6, right: 4, bottom: 0, left: -22 }}>
          <CartesianGrid stroke={ops.line} vertical={false} />
          <XAxis dataKey="t" tick={tick} tickLine={false} axisLine={{ stroke: ops.lineStrong }} minTickGap={28} />
          <YAxis tick={tick} tickLine={false} axisLine={false} allowDecimals={false} width={48} />
          <ChartTip cursor={{ fill: ops.accentSoft }} contentStyle={{ background: ops.raised, border: `1px solid ${ops.lineStrong}`, borderRadius: 6, fontSize: 12, color: ops.text }}
            labelStyle={{ color: ops.muted }} itemStyle={{ color: ops.text, padding: 0 }} formatter={(v: number) => [v, irc ? 'Major incidents opened' : 'Single-user incidents opened']} />
          <Bar dataKey="incidents" fill={irc ? ops.accent : ops.series[1]} radius={[3, 3, 0, 0]} maxBarSize={26} animationDuration={300} />
        </BarChart>
      </ResponsiveContainer>
    </Box>
  );
}
