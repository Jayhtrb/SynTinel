// Verint workforce data from a JSON feed. If your Verint figures are only published through
// Tableau, leave this unset and configure the Tableau adapter instead. Expected shape:
//   { "workforce": { "associatesLoggedIn": 1442, "avgAht": 316.3, "totalCallVolume": 1037,
//                    "understaffedClients": 26, "totalClients": 30, "largestGap": { "client": "Fraud", "gap": 67 } },
//     "hubs": [{ "name": "Cebu PH", "group": "International", "employees": 1955, "shrinkagePct": 8.59, "adherencePct": 80.0 }] }
import { env, has, getJson } from './_util.mjs';

export const id = 'verint';
export const configured = () => has('VERINT_FEED_URL') || has('VERINT_SUMMARY_URL');

export async function contactCentre({ date }) {
  if (!process.env.VERINT_FEED_URL) return null;
  const url = new URL(env('VERINT_FEED_URL'));
  if (date) url.searchParams.set('date', date);
  const feed = await getJson(url, { headers: env('VERINT_TOKEN') ? { Authorization: `Bearer ${env('VERINT_TOKEN')}` } : {} });
  return { workforce: feed.workforce, hubs: feed.hubs };
}

// Contact Centre Watch reads the Real-Time Operations Summary from VERINT_SUMMARY_URL, a JSON feed
// shaped like VerintData in src/data/verint.ts (kpis, hubs, clients, weekly, unmapped). Any section
// left out falls back to the sample in the UI.
export async function verint() {
  if (!process.env.VERINT_SUMMARY_URL) return null;
  return getJson(env('VERINT_SUMMARY_URL'), { headers: env('VERINT_TOKEN') ? { Authorization: `Bearer ${env('VERINT_TOKEN')}` } : {} });
}
