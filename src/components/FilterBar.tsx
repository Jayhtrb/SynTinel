import { Box, FormControl, InputAdornment, InputLabel, MenuItem, OutlinedInput, Select, useTheme } from '@mui/material';
import { Search } from 'lucide-react';
import { DATE_OPTIONS } from '../data/snapshot';
import type { AppLogin, AppName } from '../data/types';

export type AppFilter = AppName | 'All';

export function FilterBar({ app, onApp, date, onDate, query, onQuery, logins }: {
  app: AppFilter; onApp: (a: AppFilter) => void;
  date: string; onDate: (d: string) => void;
  query: string; onQuery: (q: string) => void;
  logins: AppLogin[];
}) {
  const { ops } = useTheme();
  const field = { minWidth: 190, flex: { xs: '1 1 160px', md: '0 0 auto' } };
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.25, alignItems: 'center' }}>
      <FormControl size="small" sx={field}>
        <InputLabel id="f-app-l">Application</InputLabel>
        <Select labelId="f-app-l" id="f-app" label="Application" value={app} onChange={(e) => onApp(e.target.value as AppFilter)}>
          <MenuItem value="All">All applications</MenuItem>
          {logins.map((l) => (
            <MenuItem key={l.app} value={l.app} sx={{ justifyContent: 'space-between', gap: 3 }}>
              {l.app}
              <Box component="span" sx={{ color: l.users ? 'text.secondary' : ops.status.idle, fontSize: '0.75rem' }}>
                {l.users ? `${l.users} logged in` : 'inactive'}
              </Box>
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      <FormControl size="small" sx={field}>
        <InputLabel id="f-date-l">Date</InputLabel>
        <Select labelId="f-date-l" id="f-date" label="Date" value={date} onChange={(e) => onDate(e.target.value)}>
          {DATE_OPTIONS.map((d) => <MenuItem key={d.key} value={d.key}>{d.label}{d.offset === 0 ? ' · latest' : ''}</MenuItem>)}
        </Select>
      </FormControl>
      <OutlinedInput
        id="f-search" size="small" placeholder="Find a client or queue" value={query}
        onChange={(e) => onQuery(e.target.value)} inputProps={{ 'aria-label': 'Find a client or queue' }}
        startAdornment={<InputAdornment position="start"><Search size={15} /></InputAdornment>}
        sx={{ flex: '1 1 200px', maxWidth: { md: 300 } }}
      />
    </Box>
  );
}
