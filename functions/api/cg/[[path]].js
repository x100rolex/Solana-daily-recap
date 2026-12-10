// Cloudflare Pages Function: /api/cg/<path> -> CoinGecko API.
// The API key lives in an environment variable on Cloudflare, never in the browser or the repo.
//   CG_PRO_API_KEY  -> https://pro-api.coingecko.com (Analyst plan and up)
//   CG_DEMO_API_KEY -> https://api.coingecko.com     (free Demo plan)
// Only the endpoints this app uses are forwarded, and responses are cached at the edge for 60 s.

const ALLOWED = [
  /^simple\/price$/,
  /^global$/,
  /^coins\/markets$/,
  /^onchain\/networks\/solana\/(trending_pools|pools|new_pools)$/,
  /^onchain\/simple\/networks\/solana\/token_price\/[1-9A-HJ-NP-Za-km-z,]{32,1500}$/,
];
const TTL = 60;

const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...extra } });

export async function onRequestGet({ request, env, params, waitUntil }) {
  const path = [].concat(params.path || []).join('/');
  if (!ALLOWED.some(re => re.test(path))) return json({ error: 'Endpoint not allowed' }, 404);

  let base, header;
  if (env.CG_PRO_API_KEY) { base = 'https://pro-api.coingecko.com/api/v3/'; header = ['x-cg-pro-api-key', env.CG_PRO_API_KEY]; }
  else if (env.CG_DEMO_API_KEY) { base = 'https://api.coingecko.com/api/v3/'; header = ['x-cg-demo-api-key', env.CG_DEMO_API_KEY]; }
  else return json({ error: 'No CoinGecko API key configured on the server (set CG_PRO_API_KEY or CG_DEMO_API_KEY)' }, 503);

  const target = new URL(base + path);
  new URL(request.url).searchParams.forEach((v, k) => target.searchParams.set(k, v));

  const cache = caches.default;
  const cacheKey = new Request(target.toString(), { method: 'GET' });
  const hit = await cache.match(cacheKey);
  if (hit) return hit;

  const upstream = await fetch(target, { headers: { accept: 'application/json', [header[0]]: header[1] } });
  const body = await upstream.text();
  const res = new Response(body, {
    status: upstream.status,
    headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${TTL}`, 'x-data-source': 'CoinGecko API' },
  });
  if (upstream.ok) waitUntil(cache.put(cacheKey, res.clone()));
  return res;
}
