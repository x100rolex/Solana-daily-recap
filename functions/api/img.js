// /api/img?u=<url>: token logos from CoinGecko's and GeckoTerminal's image hosts, served from our origin
// so a canvas (the video) can draw them. Only those two hosts, only images, cached for a day.
const HOSTS = new Set(['coin-images.coingecko.com', 'assets.coingecko.com', 'assets.geckoterminal.com']);

export async function onRequestGet({ request }) {
  let u;
  try { u = new URL(new URL(request.url).searchParams.get('u')); } catch (_) { return new Response('Bad url', { status: 400 }); }
  if (u.protocol !== 'https:' || !HOSTS.has(u.hostname)) return new Response('Host not allowed', { status: 403 });
  const r = await fetch(u, { cf: { cacheTtl: 86400, cacheEverything: true } });
  const type = r.headers.get('content-type') || '';
  if (!r.ok || !type.startsWith('image/')) return new Response('Not an image', { status: 502 });
  return new Response(r.body, { headers: { 'content-type': type, 'cache-control': 'public, max-age=86400', 'access-control-allow-origin': '*' } });
}
