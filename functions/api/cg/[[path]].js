// Cloudflare Pages Function: /api/cg/<path> -> CoinGecko API.
// The API key lives in an environment variable on Cloudflare, never in the browser or the repo.
//   CG_API_KEY      -> any CoinGecko key; the plan (Pro or Demo) is detected on the first call
//   CG_PRO_API_KEY  -> https://pro-api.coingecko.com (Analyst plan and up)
//   CG_DEMO_API_KEY -> https://api.coingecko.com     (free Demo plan)
// Only the endpoints this app uses are forwarded, and responses are cached at the edge for 60 s.

const ALLOWED = [
  /^simple\/price$/,
  /^global$/,
  /^coins\/markets$/,
  /^onchain\/networks\/solana\/(trending_pools|pools|new_pools)$/,
  /^onchain\/simple\/networks\/solana\/token_price\/[1-9A-HJ-NP-Za-km-z,]{32,1500}$/,
  /^onchain\/networks\/solana\/tokens\/multi\/[1-9A-HJ-NP-Za-km-z,]{32,1500}$/,
];
const TTL = 60;
let detected = null; // remembered per isolate once a key's plan is known

const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...extra } });

export async function onRequestGet({ request, env, params, waitUntil }) {
  const path = [].concat(params.path || []).join('/');
  if (!ALLOWED.some(re => re.test(path))) return json({ error: 'Endpoint not allowed' }, 404);

  const PRO = { base: 'https://pro-api.coingecko.com/api/v3/', header: 'x-cg-pro-api-key' };
  const DEMO = { base: 'https://api.coingecko.com/api/v3/', header: 'x-cg-demo-api-key' };
  let plans, key;
  if (env.CG_PRO_API_KEY) { plans = [PRO]; key = env.CG_PRO_API_KEY; }
  else if (env.CG_DEMO_API_KEY) { plans = [DEMO]; key = env.CG_DEMO_API_KEY; }
  else if (env.CG_API_KEY) { plans = detected ? [detected] : [PRO, DEMO]; key = env.CG_API_KEY; }
  else return json({ error: 'No CoinGecko API key configured on the server (set CG_API_KEY)' }, 503);

  const query = new URL(request.url).searchParams;
  const cache = caches.default;
  const cacheKey = new Request('https://cache.local/cg/' + path + '?' + query.toString(), { method: 'GET' });
  const hit = await cache.match(cacheKey);
  if (hit) return hit;

  let upstream;
  for (const plan of plans) {
    const target = new URL(plan.base + path);
    query.forEach((v, k) => target.searchParams.set(k, v));
    upstream = await fetch(target, { headers: { accept: 'application/json', [plan.header]: key } });
    // A Demo key on the Pro host (or the reverse) is rejected with 400/401: try the other host.
    if (![400, 401, 403].includes(upstream.status)) { if (env.CG_API_KEY) detected = plan; break; }
  }
  const body = await upstream.text();
  const res = new Response(body, {
    status: upstream.status,
    headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${TTL}`, 'x-data-source': 'CoinGecko API' },
  });
  if (upstream.ok) waitUntil(cache.put(cacheKey, res.clone()));
  return res;
}
