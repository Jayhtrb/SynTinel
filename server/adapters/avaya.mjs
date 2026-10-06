// Avaya CMS has no standard REST API, so this reads a JSON feed you expose from your CMS
// export job or integration layer. Expected shape:
//   { "asOf": "...", "activeUsers": 3,
//     "clients": [{ "name": "PayPal", "queue": "PAYPAL_ALL", "app": "Customer Service",
//                   "callsQueued": 1, "callsActive": 9, "slaToday": 80.8 }],
//     "logins":  [{ "app": "Customer Service", "users": 219 }] }
import { env, has, getJson, num } from './_util.mjs';

export const id = 'avaya';
export const configured = () => has('AVAYA_CMS_FEED_URL');

export async function contactCentre({ date }) {
  const url = new URL(env('AVAYA_CMS_FEED_URL'));
  if (date) url.searchParams.set('date', date);
  const feed = await getJson(url, { headers: env('AVAYA_CMS_TOKEN') ? { Authorization: `Bearer ${env('AVAYA_CMS_TOKEN')}` } : {} });
  const clients = (feed.clients ?? []).map((c) => ({
    id: String(c.name).toLowerCase().replace(/[^a-z0-9]+/g, '-'), name: c.name, queue: c.queue, app: c.app ?? 'Customer Service',
    callsQueued: num(c.callsQueued), callsActive: num(c.callsActive), slaToday: num(c.slaToday),
    staffActual: null, staffForecast: null, absencePct: null, ahtActual: null, ahtForecast: null, volActual: null, volForecast: null,
  }));
  const withSla = clients.filter((c) => c.slaToday !== null);
  return {
    asOf: feed.asOf, activeUsers: feed.activeUsers, logins: feed.logins,
    clients: clients.length ? clients : undefined,
    overall: clients.length ? {
      callsQueued: clients.reduce((a, c) => a + (c.callsQueued ?? 0), 0),
      callsActive: clients.reduce((a, c) => a + (c.callsActive ?? 0), 0),
      slaToday: feed.slaToday ?? (withSla.length ? Math.round((withSla.reduce((a, c) => a + c.slaToday, 0) / withSla.length) * 10) / 10 : 0),
    } : undefined,
  };
}
