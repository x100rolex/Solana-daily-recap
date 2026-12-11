// Cloudflare Pages Function: /api/rpc -> Solana JSON-RPC, read-only.
// Only the two calls wallet mode needs are forwarded: getBalance and getTokenAccountsByOwner.
// Set SOLANA_RPC_URL (for example a free Helius or QuickNode endpoint). Without it this returns 503
// and the page reads balances from Jupiter's public API instead: the public mainnet RPC refuses cloud traffic.

const METHODS = new Set(['getBalance', 'getTokenAccountsByOwner']);
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export async function onRequestPost({ request, env }) {
  if (!env.SOLANA_RPC_URL) return json({ error: 'No Solana RPC configured (set SOLANA_RPC_URL)' }, 503);
  let body;
  try { body = await request.json(); } catch (_) { return json({ error: 'Invalid JSON' }, 400); }
  const calls = Array.isArray(body) ? body : [body];
  if (!calls.length || calls.length > 4) return json({ error: 'Send 1 to 4 calls' }, 400);
  for (const c of calls) {
    if (!c || c.jsonrpc !== '2.0' || !METHODS.has(c.method) || !Array.isArray(c.params) || !BASE58.test(String(c.params[0])))
      return json({ error: 'Call not allowed' }, 403);
  }
  const upstream = await fetch(env.SOLANA_RPC_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return new Response(await upstream.text(), { status: upstream.status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
