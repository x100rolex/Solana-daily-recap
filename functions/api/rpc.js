// Cloudflare Pages Function: /api/rpc -> Solana JSON-RPC, read-only.
// Only the two calls wallet mode needs are forwarded: getBalance and getTokenAccountsByOwner.
// SOLANA_RPC_URL can point at your own RPC; the public mainnet endpoint is the default.

const METHODS = new Set(['getBalance', 'getTokenAccountsByOwner']);
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export async function onRequestPost({ request, env }) {
  let body;
  try { body = await request.json(); } catch (_) { return json({ error: 'Invalid JSON' }, 400); }
  const calls = Array.isArray(body) ? body : [body];
  if (!calls.length || calls.length > 4) return json({ error: 'Send 1 to 4 calls' }, 400);
  for (const c of calls) {
    if (!c || c.jsonrpc !== '2.0' || !METHODS.has(c.method) || !Array.isArray(c.params) || !BASE58.test(String(c.params[0])))
      return json({ error: 'Call not allowed' }, 403);
  }
  const upstream = await fetch(env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return new Response(await upstream.text(), { status: upstream.status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
