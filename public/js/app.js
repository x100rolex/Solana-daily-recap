import { loadAll, isDemo, useSnapshot } from './api.js';
import { buildRecap, fmtUsd, fmtPct, fmtAge } from './recap.js';
import { buildThread } from './thread.js';
import { RecapVideo } from './video.js';
import { moodFor, dayNo } from './mood.js';
import { loadBag, sampleBag, isAddress } from './wallet.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d = '') { try { return localStorage.getItem(k) ?? d; } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (_) {} },
};
const handle = () => { const h = $('handle').value.trim(); return h ? (h.startsWith('@') ? h : '@' + h) : ''; };
let recap = null, video = null;

// --- market weather -----------------------------------------------------------
function applyMood(r) {
  const v = r.mood.fng?.value ?? 50;
  const m = moodFor(v);
  document.documentElement.style.setProperty('--sky1', m.sky[0]);
  document.documentElement.style.setProperty('--sky2', m.sky[1]);
  document.body.classList.toggle('light', !!m.light);
  const w = document.querySelector('.weather');
  w.innerHTML = m.sun ? '<b></b>' : Array.from({ length: m.rain }, (_, i) => `<i style="left:${(i * 137.5) % 112 - 6}%;animation-delay:${-(i * 0.37) % 1.3}s;animation-duration:${1 + (i % 5) * 0.12}s"></i>`).join('');
  $('moodWord').textContent = m.word;
  const dir = r.mood.mcapChange >= 0 ? 'up' : 'down';
  $('moodSub').textContent = `${m.line} The crypto market is ${dir} ${fmtPct(Math.abs(r.mood.mcapChange)).replace('+', '')} in 24 hours${r.mood.fng ? ` and Fear & Greed reads ${r.mood.fng.value}` : ''}.`;
  const rd = [
    ['SOL', fmtUsd(r.sol.price, { compact: false }), fmtPct(r.sol.change)],
    ['Crypto market cap', fmtUsd(r.mood.mcap), fmtPct(r.mood.mcapChange)],
    r.mood.fng ? ['Fear & Greed', `${r.mood.fng.value}/100`, r.mood.fng.label] : null,
    ['Solana coins up · down', `${r.breadth.up} · ${r.breadth.down}`, `of ${r.breadth.total}`],
  ].filter(Boolean);
  $('readings').innerHTML = rd.map(([k, v, s]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}<small>${esc(s)}</small></dd></div>`).join('');
}

// --- receipt ----------------------------------------------------------------
// pre: trusted HTML put before the label (a sign, a rank, a token logo).
const line = (label, value, href, extra = '', pre = '') => href
  ? `<a class="line" href="${esc(href)}" target="_blank" rel="noopener"${extra}><span class="l">${pre}${esc(label)}</span><span class="lead"></span><span class="v">${esc(value)}</span></a>`
  : `<div class="line"${extra}><span class="l">${pre}${esc(label)}</span><span class="lead"></span><span class="v">${esc(value)}</span></div>`;
// Token logo: the image when there is one, otherwise (or if it fails to load) the first letter.
const logo = (src, sym) => `<span class="logo" data-l="${esc(String(sym || '?').replace(/^\$/, '').charAt(0).toUpperCase())}">${src ? `<img src="${esc(src)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ''}</span>`;
document.addEventListener('error', e => { if (e.target.tagName === 'IMG' && e.target.parentElement?.classList.contains('logo')) e.target.remove(); }, true);
const rule = (solid = false) => `<hr class="r-rule${solid ? ' solid' : ''}">`;
const sec = (title, note = '') => `<p class="r-sec">${esc(title)}<span>${esc(note)}</span></p>`;
const tot = (k, v, cls = '') => `<p class="tot ${cls}"><span>${esc(k)}</span><span>${esc(v)}</span></p>`;

function meter(v) { const n = Math.round((v ?? 0) / 10); return '■'.repeat(n) + '□'.repeat(10 - n); }

function barcode(seedStr) {
  let s = [...seedStr].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483647, 7) || 7;
  const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  let x = 0, bars = '';
  while (x < 400) { const w = 1 + Math.floor(rnd() * 4); if (rnd() > 0.42) bars += `<rect x="${x}" width="${w}" height="58"/>`; x += w + 1 + Math.floor(rnd() * 2); }
  return `<svg class="barcode" viewBox="0 0 400 58" preserveAspectRatio="none" aria-hidden="true"><g fill="#1A1A1E">${bars}</g></svg>`;
}

function renderReceipt(r) {
  const v = r.volume, L = r.launch, day = dayNo(r.date);
  const stampAt = i => `style="right:${90 + (i * 23) % 40}px;transform:rotate(${-9 + (i * 5) % 8}deg)"`;
  const vol = v.pools.map((p, i) => `<div class="item${p.hollow ? ' void' : ''}">
      ${line(p.name, fmtUsd(p.volume), p.url, '', logo(p.image, p.symbol))}
      <p class="sub">${p.hollow ? esc(p.reasons[0]) : `liquidity ${fmtUsd(p.liquidity)} · ${(p.buyers + p.sellers).toLocaleString('en-US')} wallets`} · ${esc(p.dex)}</p>
      ${p.hollow ? `<span class="stamp" ${stampAt(i)}>VOID</span>` : ''}
    </div>`).join('');
  const isDead = p => (p.ch.h24 != null && p.ch.h24 <= -50) || p.liquidity < 100;
  const dots = L.pools.map(p => isDead(p) ? '<span class="d">✕</span>' : '●').join('');

  $('receipt').innerHTML = `
    <p class="r-center r-big">SOLANA DAILY RECAP</p>
    <p class="r-center r-dim">RECEIPT #${day} · DAY ${day.toLocaleString('en-US')} OF MAINNET</p>
    <p class="r-center r-dim">${esc(r.dateLabel.toUpperCase())} · ${esc(r.timeLabel)}${r.demo ? ' · SNAPSHOT' : ''}</p>
    <p class="r-center r-dim">CASHIER: COINGECKO API</p>
    ${rule()}
    <p class="r-center r-dim">TODAY'S LEAD</p>
    <p class="r-huge">${v.count ? `${v.count} OF ${v.total} TOP POOLS ARE HOLLOW` : `ALL ${v.total} TOP POOLS ARE REAL`}</p>
    <p class="r-center r-dim">${esc(r.dek)}</p>
    ${rule()}
    ${sec('MARKET', '24H')}
    ${line('SOL', `${fmtUsd(r.sol.price, { compact: false })}  ${fmtPct(r.sol.change)}`, r.sol.url, '', logo(r.sol.image, 'S'))}
    ${line('CRYPTO MARKET CAP', `${fmtUsd(r.mood.mcap)}  ${fmtPct(r.mood.mcapChange)}`)}
    ${r.mood.fng ? line('FEAR & GREED', `${r.mood.fng.value} ${r.mood.fng.label.toUpperCase()}`) + `<p class="sub meter">${meter(r.mood.fng.value)}</p>` : ''}
    ${rule()}
    ${sec('VOLUME CHECK', `TOP ${v.total} POOLS · 24H`)}
    ${vol}
    ${rule()}
    ${tot('GROSS VOLUME', fmtUsd(v.topVolumeSum))}
    ${tot('VOID', `−${fmtUsd(v.hollowVolume)}`, 'red')}
    ${rule(true)}
    ${tot('REAL VOLUME', fmtUsd(v.topVolumeSum - v.hollowVolume), 'big')}
    ${rule()}
    ${sec('LAUNCH SURVIVAL', `LAST ${L.count} POOLS`)}
    <p class="dotrow">${dots}</p>
    ${line('STILL ALIVE', String(L.count - L.dead))}
    ${line('DEAD OR DRAINED', String(L.dead))}
    ${line('MEDIAN SINCE OPENING', fmtPct(L.medianChange))}
    ${line('OLDEST LAUNCH', `${fmtAge(L.windowMs)} AGO`)}
    ${L.best && L.best.ch.h24 > 0 ? line(`$${L.best.symbol}`, fmtPct(L.best.ch.h24), L.best.url, '', 'BEST: ' + logo(L.best.image, L.best.symbol)) : ''}
    ${rule()}
    ${sec('MOVERS', 'SOLANA · MCAP > $25M')}
    ${r.gainers.map(c => line(`$${c.symbol}`, fmtPct(c.change), c.url, '', '<span class="sign">+</span>' + logo(c.image, c.symbol))).join('')}
    ${r.losers.map(c => line(`$${c.symbol}`, fmtPct(c.change), c.url, '', '<span class="sign">−</span>' + logo(c.image, c.symbol))).join('')}
    ${rule()}
    ${sec('TRENDING ON-CHAIN', '24H')}
    ${r.trending.map((p, i) => line(`$${p.symbol}`, fmtPct(p.ch.h24), p.url, '', `<span class="sign">${i + 1}</span>` + logo(p.image, p.symbol)) + `<p class="sub">${fmtUsd(p.volume)} volume · ${fmtUsd(p.liquidity)} liquidity · ${esc(p.dex)}</p>`).join('')}
    ${r.stocks.length ? rule() + sec('WALL STREET ON SOLANA', 'TOKENIZED') + r.stocks.map(s => line(s.symbol, `${fmtUsd(s.price, { compact: false })}  ${fmtPct(s.change)}`, s.url, '', logo(s.image, s.symbol))).join('') : ''}
    ${rule()}
    ${tot('COINS TRACKED', String(r.breadth.total))}
    ${tot('UP · DOWN', `${r.breadth.up} · ${r.breadth.down}`)}
    ${rule()}
    ${barcode(r.dateLabel + v.count + L.dead)}
    <p class="r-center r-dim">${day}${String(v.count).padStart(2, '0')}${String(L.dead).padStart(3, '0')}${r.date.getUTCHours()}</p>
    <p class="thanks">THANK YOU FOR TRADING ON SOLANA</p>
    <p class="r-center r-dim">Not financial advice · Data: CoinGecko API</p>`;
}

// --- customer copy (wallet mode) ------------------------------------------------
const money = v => `${v < 0 ? '−' : '+'}$${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const usd2 = v => `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
function fmtAmt(a) {
  if (a >= 1e9) return (a / 1e9).toFixed(2) + 'B';
  if (a >= 1e6) return (a / 1e6).toFixed(2) + 'M';
  if (a >= 1e4) return (a / 1e3).toFixed(1) + 'K';
  if (a >= 1) return a.toLocaleString('en-US', { maximumFractionDigits: 2 });
  return a.toPrecision(3);
}
const FLAG_NOTE = { HOLLOW: "in today's hollow-volume pools", DEAD: 'launch already down 50%+' };

function renderBag(b) {
  $('bagWho').textContent = b.sample ? 'SAMPLE BAG' : b.ownerShort;
  if (!b.items.length && !b.dust.count) {
    $('bagOut').innerHTML = `${rule()}<p class="r-center r-dim">${b.unpriced ? `${b.unpriced} tokens, none with a market on CoinGecko.` : 'Empty wallet. Nothing to print.'}</p>`;
    return;
  }
  const rows = b.items.map((x, i) => {
    const liq = x.liquidity === Infinity ? '' : ` · ${fmtUsd(x.liquidity)} liquidity`;
    const exit = x.flags.includes('THIN') ? ` · ≈ −${Math.round(x.impact * 100)}% to sell` : '';
    const note = x.flags.filter(f => FLAG_NOTE[f]).map(f => ' · ' + FLAG_NOTE[f]).join('');
    return `<div class="item${x.flags.length ? ' flag' : ''}">
      ${line(`${x.symbol} ${fmtAmt(x.amount)}`, usd2(x.value), x.url, '', logo(x.image, x.symbol))}
      <p class="sub">${x.change == null ? 'no 24h change' : fmtPct(x.change) + ' today'}${liq}${exit}${note}</p>
      ${x.flags.length ? `<span class="stamp" style="right:${96 + (i * 19) % 30}px">${x.flags[0]}</span>` : ''}
    </div>`;
  }).join('');
  const pct = b.total ? Math.round((b.exitCost / b.total) * 100) : 0;
  const note = b.flagged
    ? `${b.flagged} of ${b.items.length} holdings flagged. Selling it all today would lose about ${usd2(b.exitCost)} (${pct}%) to price impact, before fees.`
    : `Nothing flagged: every holding has enough liquidity behind it to sell at about its price.`;
  $('bagOut').innerHTML = `${rule()}${rows}
    ${b.dust.count ? line(`+ ${b.dust.count} dust tokens`, usd2(b.dust.value)) : ''}
    ${b.unpriced ? `<p class="sub">+ ${b.unpriced} tokens with no market on CoinGecko (often spam airdrops)</p>` : ''}
    ${rule(true)}
    ${tot('BAG VALUE', usd2(b.total))}
    ${tot('24H P/L', `${money(b.pnl24)} (${fmtPct(b.pnlPct)})`)}
    ${tot('EXIT COST', b.exitCost >= 0.005 ? '−' + usd2(b.exitCost) : '$0.00', b.exitCost >= 0.005 ? 'red' : '')}
    ${rule(true)}
    ${tot('CASH-OUT VALUE', usd2(b.cashOut), 'big')}
    <p class="bag-note">${esc(note)}</p>
    ${b.sample ? '<p class="r-dim tiny">Sample bag: made-up balances, priced with the snapshot\'s real pools.</p>' : ''}`;
}

async function printBag(owner) {
  if (!recap) return;
  const btn = $('printBag');
  if (!isAddress(owner)) { $('bagOut').innerHTML = '<p class="bag-err">That is not a Solana address.</p>'; return; }
  btn.disabled = true;
  try {
    $('bagOut').innerHTML = '<p class="r-dim">Printing…</p>';
    renderBag(await loadBag(owner, recap, step => (btn.textContent = step + '…')));
    store.set('sdr-wallet', owner);
  } catch (e) {
    $('bagOut').innerHTML = `<p class="bag-err">PAPER JAM: ${esc(e.message)}</p>`;
  } finally { btn.disabled = false; btn.textContent = 'Print'; }
}

const phantom = () => window.phantom?.solana || (window.solana?.isPhantom ? window.solana : null);
$('bagForm').onsubmit = e => { e.preventDefault(); printBag($('wallet').value.trim()); };
$('wallet').value = store.get('sdr-wallet', '');
if (phantom()) $('phantom').hidden = false;
$('phantom').onclick = async () => {
  try { const { publicKey } = await phantom().connect(); $('wallet').value = publicKey.toString(); printBag($('wallet').value); }
  catch (_) { $('bagOut').innerHTML = '<p class="bag-err">Phantom did not connect.</p>'; }
};
$('sample').onclick = () => recap && renderBag(sampleBag(recap));

// --- thread -----------------------------------------------------------------
function renderThread(r) {
  const tw = buildThread(r, handle());
  $('tweets').innerHTML = tw.map((t, i) => `<li><pre>${esc(t.text)}</pre><div class="tf"><span class="${t.length > 280 ? 'over' : ''}">${i + 1}/${tw.length} · ${t.length}/280</span><button data-copy="${i}">Copy</button></div></li>`).join('');
  $('tweets').onclick = e => { const b = e.target.closest('[data-copy]'); if (b) copy(tw[+b.dataset.copy].text, b); };
  $('copyAll').onclick = () => copy(tw.map(t => t.text).join('\n\n———\n\n'), $('copyAll'));
  $('openX').href = `https://x.com/intent/post?text=${encodeURIComponent(tw[0].text)}`;
}
async function copy(text, btn) {
  const label = btn.textContent;
  try { await navigator.clipboard.writeText(text); btn.textContent = 'Copied'; } catch (_) { btn.textContent = 'Select & copy'; }
  setTimeout(() => (btn.textContent = label), 1500);
}

function setStatus(text, kind = '') { const s = $('status'); s.textContent = text; s.className = 'chip ' + kind; }

function renderAll() {
  applyMood(recap); renderReceipt(recap); renderThread(recap);
  $('dayno').textContent = `#${dayNo(recap.date)}`;
  if (!video) video = new RecapVideo($('canvas'), recap, handle()); else video.setRecap(recap, handle());
  $('vdur').textContent = `${Math.round(video.duration)} s · 1080×1920`;
  window.__video = video;
}

async function load() {
  $('refresh').disabled = true;
  try {
    setStatus('Loading…');
    try {
      recap = buildRecap(await loadAll(step => setStatus(step + '…')));
    } catch (e) {
      if (isDemo()) throw e;
      console.warn('Live data unavailable, showing the saved snapshot:', e.message);
      useSnapshot();
      recap = buildRecap(await loadAll());
    }
    renderAll();
    setStatus(isDemo() ? 'Snapshot · 10 Dec' : `Live · ${recap.timeLabel}`, isDemo() ? 'demo' : 'live');
    $('sample').hidden = !isDemo();
  } catch (e) {
    setStatus('Data error', 'err');
    $('receipt').innerHTML = `<p class="r-center r-big">PAPER JAM</p><p class="r-center">${esc(e.message)}.</p><p class="r-center r-dim">Check the CoinGecko API key (see README).</p>`;
  } finally { $('refresh').disabled = false; }
}

// --- tool tabs (video / thread) ---------------------------------------------
document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
  document.querySelectorAll('[data-tab]').forEach(x => x.setAttribute('aria-selected', String(x === b)));
  document.querySelectorAll('[data-pane]').forEach(p => (p.hidden = p.dataset.pane !== b.dataset.tab));
});

// --- video controls ---------------------------------------------------------
$('play').onclick = () => {
  if (!video) return;
  if (video.playing) { video.stop(); $('play').textContent = 'Preview'; video.draw(2.5); }
  else { video.preview(); $('play').textContent = 'Stop'; }
};
$('record').onclick = async () => {
  if (!video) return;
  const btn = $('record'), bar = $('progress');
  btn.disabled = $('play').disabled = true; $('play').textContent = 'Preview'; bar.hidden = false; btn.textContent = 'Recording…';
  try {
    const { blob, ext } = await video.record(p => (bar.firstElementChild.style.width = `${Math.min(100, p * 100).toFixed(1)}%`));
    const url = URL.createObjectURL(blob), name = `solana-daily-recap-${recap.date.toISOString().slice(0, 10)}.${ext}`;
    $('vout').innerHTML = `<video src="${url}" controls playsinline></video><div class="row"><a class="pill solid" href="${url}" download="${name}">Download ${ext.toUpperCase()}</a><span class="hint">${(blob.size / 1e6).toFixed(1)} MB</span></div>${ext === 'webm' ? '<p class="hint">This browser can only save WebM, which X does not take. Record in Chrome or Edge for MP4.</p>' : ''}`;
  } catch (e) { $('vout').innerHTML = `<p class="err-box">${esc(e.message)}</p>`; }
  finally { btn.disabled = $('play').disabled = false; btn.textContent = 'Record MP4'; bar.hidden = true; }
};
$('cover').onclick = async () => {
  if (!video) return;
  const blob = await video.cover(), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `solana-daily-recap-cover-${recap.date.toISOString().slice(0, 10)}.png`; a.click();
};

$('handle').value = store.get('sdr-handle', '');
$('handle').addEventListener('input', () => { store.set('sdr-handle', $('handle').value.trim()); if (recap) { renderThread(recap); video.setRecap(recap, handle()); } });
$('refresh').onclick = load;
Promise.all(['800 40px "Geist Mono"', '500 40px "Geist Mono"', '700 40px "Geist"', '500 40px "Geist"'].map(x => document.fonts.load(x))).catch(() => {}).then(load);
