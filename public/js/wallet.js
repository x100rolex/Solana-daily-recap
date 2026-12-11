// Wallet mode: the "customer copy". Your bag priced against today's receipt.
// Exit cost is a constant-product estimate: selling V into pools holding R of liquidity
// (about R/2 on the other side) loses roughly V / (R/2 + V). It ignores fees and routing,
// so the real number can only be worse.

import { walletHoldings, tokenPrices, tokenInfo, WSOL, isDemo } from './api.js';

const MAX_TOKENS = 90;      // three price calls at most
const MIN_LINE = 1;         // holdings under $1 are folded into one dust line
const THIN = 0.05;          // flag a holding that would lose 5%+ to price impact

export const shortAddr = a => `${a.slice(0, 4)}…${a.slice(-4)}`;
export const isAddress = a => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a);
export const exitImpact = (value, liquidity) => (liquidity > 0 ? value / (liquidity / 2 + value) : 1);

// holdings: [{mint, amount}] (SOL as WSOL); prices: {mint: {price, change}}; info: {mint: {symbol, name, liquidity, coinId}}
export function buildBag({ owner, holdings, prices, info, recap, sample = false }) {
  const hollow = new Set(recap.volume.hollow.map(p => p.tokenAddress));
  const dead = new Set(recap.launch.deadTokens || []);
  const items = [], dust = { count: 0, value: 0 };
  let unpriced = 0;
  for (const h of holdings) {
    const p = prices[h.mint];
    if (!p || p.price == null || !(p.price > 0)) { unpriced++; continue; }
    const value = h.amount * p.price;
    if (value < MIN_LINE) { dust.count++; dust.value += value; continue; }
    const i = info[h.mint] || {};
    const isSol = h.mint === WSOL;
    const liquidity = isSol ? Infinity : i.liquidity ?? 0;
    const impact = isSol ? 0 : exitImpact(value, liquidity);
    const change = p.change;
    const pnl = change == null ? 0 : value - value / (1 + change / 100);
    const flags = [];
    if (hollow.has(h.mint)) flags.push('HOLLOW');
    if (dead.has(h.mint)) flags.push('DEAD');
    if (impact >= THIN) flags.push('THIN');
    const symbol = isSol ? 'SOL' : (i.symbol || shortAddr(h.mint));
    items.push({
      mint: h.mint, symbol, name: isSol ? 'Solana' : i.name || '', image: isSol ? recap.sol.image : i.image || null, amount: h.amount, price: p.price, value, change, pnl,
      liquidity, impact, exitCost: value * impact, flags,
      url: isSol ? 'https://www.coingecko.com/en/coins/solana' : i.coinId ? `https://www.coingecko.com/en/coins/${i.coinId}` : `https://www.geckoterminal.com/solana/tokens/${h.mint}`,
    });
  }
  items.sort((a, b) => b.value - a.value);
  const total = items.reduce((s, x) => s + x.value, 0) + dust.value;
  const pnl24 = items.reduce((s, x) => s + x.pnl, 0);
  const exitCost = items.reduce((s, x) => s + x.exitCost, 0);
  return {
    owner, ownerShort: owner ? shortAddr(owner) : 'SAMPLE', sample, items, dust, unpriced,
    total, pnl24, pnlPct: total - pnl24 > 0 ? (pnl24 / (total - pnl24)) * 100 : 0,
    exitCost, cashOut: total - exitCost, flagged: items.filter(x => x.flags.length).length,
  };
}

// Live: read the wallet, price everything in one pass, fetch names and liquidity only for what matters.
export async function loadBag(owner, recap, onStep = () => {}) {
  onStep('Reading wallet');
  const { sol, tokens, source } = await walletHoldings(owner);
  const list = tokens.slice(0, MAX_TOKENS);
  onStep('Pricing tokens');
  const prices = list.length ? await tokenPrices(list.map(t => t.mint)) : {};
  prices[WSOL] = { price: recap.sol.price, change: recap.sol.change };
  const worth = list.filter(t => prices[t.mint]?.price * t.amount >= MIN_LINE)
    .sort((a, b) => prices[b.mint].price * b.amount - prices[a.mint].price * a.amount).slice(0, 30);
  onStep('Checking liquidity');
  const info = worth.length ? await tokenInfo(worth.map(t => t.mint)) : {};
  const holdings = [...(sol > 0 ? [{ mint: WSOL, amount: sol }] : []), ...list];
  const bag = buildBag({ owner, holdings, prices, info, recap });
  bag.unpriced += tokens.length - list.length;
  bag.source = source;
  return bag;
}

// Demo: a clearly labelled sample bag built from the snapshot's own pools, so the feature runs with no wallet.
export function sampleBag(recap) {
  const holdings = [{ mint: WSOL, amount: 3.2 }], prices = { [WSOL]: { price: recap.sol.price, change: recap.sol.change } }, info = {};
  const add = (p, usd) => {
    if (!p || !p.price || !p.tokenAddress || prices[p.tokenAddress]) return;
    holdings.push({ mint: p.tokenAddress, amount: usd / p.price });
    prices[p.tokenAddress] = { price: p.price, change: p.ch.h24 };
    info[p.tokenAddress] = { symbol: p.symbol, name: p.tokenName, liquidity: p.liquidity, image: p.image };
  };
  add(recap.trending[0], 180);
  add(recap.volume.hollow[0], 120);
  add(recap.launch.pools.find(p => (recap.launch.deadTokens || []).includes(p.tokenAddress)), 45);
  add(recap.launch.best, 60);
  return buildBag({ owner: '', holdings, prices, info, recap, sample: true });
}

export const demoMode = isDemo;
