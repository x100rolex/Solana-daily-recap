// Worker entry for Cloudflare Workers (static assets + the two API routes).
// The same handlers also run as Pages Functions from functions/, so the repo deploys either way.
import { onRequestGet as coingecko } from './functions/api/cg/[[path]].js';
import { onRequestPost as solanaRpc } from './functions/api/rpc.js';

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith('/api/cg/')) {
      if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });
      const path = pathname.slice('/api/cg/'.length).split('/').map(decodeURIComponent);
      return coingecko({ request, env, params: { path }, waitUntil: p => ctx.waitUntil(p) });
    }
    if (pathname === '/api/rpc') {
      if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
      return solanaRpc({ request, env });
    }
    return env.ASSETS.fetch(request);
  },
};
