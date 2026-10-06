import { Box, Typography, useTheme } from '@mui/material';
import type { AppLogin } from '../data/types';
import { fmt, loginStatus } from '../lib/status';
import { FONT } from '../theme';
import type { AppFilter } from './FilterBar';
import { Panel, StatusIcon } from './ui';

const NOTE = { ok: 'Active', warning: 'Nearly idle', idle: 'Inactive', critical: '' };

export function LoginSummary({ logins, selected, onSelect }: { logins: AppLogin[]; selected: AppFilter; onSelect: (a: AppFilter) => void }) {
  const { ops } = useTheme();
  const total = logins.reduce((a, l) => a + l.users, 0);
  const max = Math.max(1, ...logins.map((l) => l.users));
  const inactive = logins.filter((l) => l.users === 0).length;
  return (
    <Panel title="Application logins" meta={`${fmt(total)} workstation users · ${inactive} of ${logins.length} applications inactive`}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
        {logins.map((l) => {
          const s = loginStatus(l);
          const on = selected === l.app;
          return (
            <Box key={l.app} component="button" type="button" aria-pressed={on} onClick={() => onSelect(on ? 'All' : l.app)}
              title={on ? 'Clear application filter' : `Filter the dashboard to ${l.app}`}
              sx={{
                font: 'inherit', color: 'inherit', textAlign: 'left', cursor: 'pointer', border: `1px solid ${on ? ops.accent : 'transparent'}`,
                bgcolor: on ? ops.accentSoft : 'transparent', borderRadius: 1, px: 1, py: 0.9,
                display: 'grid', gridTemplateColumns: '18px minmax(0,1fr) auto', columnGap: 1, rowGap: 0.6, alignItems: 'center',
                transition: 'background-color .15s', '&:hover': { bgcolor: on ? ops.accentSoft : ops.raised },
              }}>
              <StatusIcon status={s} />
              <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, minWidth: 0 }}>
                <Typography noWrap sx={{ fontWeight: 600, fontSize: '0.8125rem' }}>{l.app}</Typography>
                <Typography variant="caption" sx={{ color: s === 'ok' ? 'text.secondary' : ops.status[s] }}>{NOTE[s]}</Typography>
              </Box>
              <Typography sx={{ fontFamily: FONT.mono, fontVariantNumeric: 'tabular-nums', fontSize: '1rem', fontWeight: 500, color: l.users ? 'text.primary' : 'text.secondary' }}>{fmt(l.users)}</Typography>
              <Box sx={{ gridColumn: '2 / 4', height: 4, borderRadius: 2, bgcolor: ops.raised }}>
                <Box sx={{ height: '100%', width: `${(l.users / max) * 100}%`, minWidth: l.users ? 3 : 0, borderRadius: 2, bgcolor: s === 'warning' ? ops.status.warning : ops.accent, transition: 'width .4s ease' }} />
              </Box>
            </Box>
          );
        })}
      </Box>
    </Panel>
  );
}
