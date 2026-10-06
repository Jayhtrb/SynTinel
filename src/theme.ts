import { createTheme, type Theme } from '@mui/material/styles';
import type { Status } from './lib/status';

export type Mode = 'dark' | 'light';

export interface Ops {
  bg: string; surface: string; raised: string; line: string; lineStrong: string;
  text: string; muted: string; accent: string; accentSoft: string; brand: string; shadow: string; sheen: string;
  status: Record<Status, string>;
  statusSoft: Record<Status, string>;
  series: string[];
}

declare module '@mui/material/styles' {
  interface Theme { ops: Ops }
  interface ThemeOptions { ops?: Ops }
}

// Layout: one scrolling column. Slim sticky header, filter bar, KPI band, then full-width
// performance table, trend + logins, and platform detail. Colour is reserved for state.
const TOKENS: Record<Mode, Ops> = {
  dark: {
    bg: '#0A0F13', surface: '#11181E', raised: '#18222A',
    line: 'rgba(158,188,208,0.13)', lineStrong: 'rgba(158,188,208,0.26)',
    text: '#E7EEF2', muted: '#92A3AE', accent: '#7DB9F3', accentSoft: 'rgba(125,185,243,0.14)', brand: '#FBC600',
    shadow: '0 1px 0 rgba(255,255,255,0.03) inset, 0 12px 28px -18px rgba(0,0,0,0.7)', sheen: 'linear-gradient(180deg, rgba(255,255,255,0.028), rgba(255,255,255,0) 120px)',
    status: { critical: '#F2705A', warning: '#E6AA42', ok: '#4DBA8E', idle: '#7C8E9A' },
    statusSoft: { critical: 'rgba(242,112,90,0.15)', warning: 'rgba(230,170,66,0.14)', ok: 'rgba(77,186,142,0.13)', idle: 'rgba(124,142,154,0.14)' },
    series: ['#7DB9F3', '#C9A2F0', '#4DBA8E'],
  },
  light: {
    bg: '#F2F4F5', surface: '#FFFFFF', raised: '#F6F8F9',
    line: 'rgba(18,40,56,0.12)', lineStrong: 'rgba(18,40,56,0.24)',
    text: '#14212A', muted: '#566975', accent: '#1C6CB8', accentSoft: 'rgba(28,108,184,0.10)', brand: '#FBC600',
    shadow: '0 1px 2px rgba(18,40,56,0.05), 0 14px 30px -22px rgba(18,40,56,0.35)', sheen: 'none',
    status: { critical: '#C2371F', warning: '#96640A', ok: '#17794F', idle: '#5E707C' },
    statusSoft: { critical: 'rgba(194,55,31,0.10)', warning: 'rgba(150,100,10,0.12)', ok: 'rgba(23,121,79,0.10)', idle: 'rgba(94,112,124,0.12)' },
    series: ['#1C6CB8', '#7B45B5', '#17794F'],
  },
};

export const FONT = {
  display: '"Archivo", "IBM Plex Sans", "Segoe UI", system-ui, sans-serif',
  body: '"IBM Plex Sans", "Segoe UI", system-ui, -apple-system, sans-serif',
  mono: '"IBM Plex Mono", ui-monospace, "SF Mono", Consolas, monospace',
};

export function buildTheme(mode: Mode): Theme {
  const o = TOKENS[mode];
  return createTheme({
    ops: o,
    palette: {
      mode,
      primary: { main: o.accent },
      background: { default: o.bg, paper: o.surface },
      text: { primary: o.text, secondary: o.muted },
      divider: o.line,
      error: { main: o.status.critical }, warning: { main: o.status.warning }, success: { main: o.status.ok },
    },
    shape: { borderRadius: 8 },
    typography: {
      fontFamily: FONT.body, fontSize: 13,
      h1: { fontFamily: FONT.display, fontSize: '1.05rem', fontWeight: 700, letterSpacing: '0.01em' },
      h2: { fontFamily: FONT.display, fontSize: '1rem', fontWeight: 650, letterSpacing: '0.005em' },
      overline: { fontSize: '0.68rem', fontWeight: 600, letterSpacing: '0.09em', lineHeight: 1.4 },
      caption: { fontSize: '0.75rem', lineHeight: 1.4 },
      button: { textTransform: 'none', fontWeight: 600 },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          ':root': { colorScheme: mode },
          body: { backgroundColor: o.bg, color: o.text },
          '*:focus-visible': { outline: `2px solid ${o.accent}`, outlineOffset: 2 },
          '@media (prefers-reduced-motion: reduce)': { '*': { animation: 'none !important', transition: 'none !important' } },
        },
      },
      MuiTab: { styleOverrides: { root: { minHeight: 36, padding: '6px 14px', fontSize: '0.8125rem', fontWeight: 600, textTransform: 'none' } } },
      MuiTabs: { styleOverrides: { root: { minHeight: 36 } } },
      MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiTableCell: {
        styleOverrides: {
          root: { borderBottom: `1px solid ${o.line}`, padding: '7px 12px', fontSize: '0.8125rem' },
          head: { color: o.muted, fontSize: '0.68rem', fontWeight: 600, letterSpacing: '0.07em', textTransform: 'uppercase', background: o.surface, whiteSpace: 'nowrap' },
        },
      },
      MuiOutlinedInput: { styleOverrides: { notchedOutline: { borderColor: o.lineStrong } } },
      MuiToggleButton: { styleOverrides: { root: { padding: '3px 10px', fontSize: '0.75rem', borderColor: o.lineStrong, color: o.muted } } },
      MuiTooltip: { styleOverrides: { tooltip: { background: o.raised, color: o.text, border: `1px solid ${o.lineStrong}`, fontSize: '0.75rem' } } },
    },
  });
}
