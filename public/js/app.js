import { loadAll, isDemo, useSnapshot } from './api.js';
import { buildRecap, fmtUsd, fmtPct, fmtAge } from './recap.js';
import { buildThread } from './thread.js';
import { RecapVideo } from './video.js';
import { moodFor, dayNo } from './mood.js';
import { loadBag, sampleBag, isAddress } from './wallet.js';
import { PagePrinter } from './printer.js';
import { BRAND, issue, markSVG } from './brand.js';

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
  const m = moodFor(v), root = document.documentElement.style;
  root.setProperty('--bg1', m.bg[0]); root.setProperty('--bg2', m.bg[1]); root.setProperty('--accent', m.accent);
  $('moodWord').innerHTML = `${m.word[0] ? esc(m.word[0]) + ' ' : ''}<em>${esc(m.word[1])}</em>`;
  const dir = r.mood.mcapChange >= 0 ? 'up' : 'down';
  $('moodSub').textContent = `${m.line} The crypto market is ${dir} ${fmtPct(Math.abs(r.mood.mcapChange)).replace('+', '')} in 24 hours${r.mood.fng ? ` and Fear & Greed reads ${r.mood.fng.value}` : ''}.`;
  const rd = [
    ['SOL', r.sol.price, v => fmtUsd(v, { compact: false }), fmtPct(r.sol.change)],
    ['Crypto market cap', r.mood.mcap, v => fmtUsd(v), fmtPct(r.mood.mcapChange)],
    r.mood.fng ? ['Fear & Greed', r.mood.fng.value, v => `${Math.round(v)}/100`, r.mood.fng.label] : null,
    ['Solana coins up · down', null, () => `${r.breadth.up} · ${r.breadth.down}`, `of ${r.breadth.total}`],
  ].filter(Boolean);
  $('readings').innerHTML = rd.map(([k, , f, sub], i) => `<div><dt>${esc(k)}</dt><dd><span data-i="${i}">${esc(f(0))}</span><small>${esc(sub)}</small></dd></div>`).join('');
  // count the readings up once, like a display warming up
  const t0 = performance.now(), D = 900;
  const step = now => {
    const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3);
    rd.forEach(([, val, f], i) => { const el = $('readings').querySelector(`[data-i="${i}"]`); if (el) el.textContent = val == null ? f() : f(val * e); });
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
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
  const dots = L.pools.map(p => `<a href="${esc(p.url)}" target="_blank" rel="noopener" class="${isDead(p) ? 'd' : 'a'}" title="$${esc(p.symbol)} · ${fmtPct(p.ch.h24)} · ${fmtAge(p.ageMs)} old · ${fmtUsd(p.liquidity)} liquidity">${isDead(p) ? '✕' : '●'}</a>`).join('');

  $('receipt').innerHTML = `
    <p class="r-mark">${markSVG({ size: 40, printed: true })}</p>
    <p class="r-center r-big">${BRAND.name}</p>
    <p class="r-center r-tag">${BRAND.tagline}</p>
    <p class="r-center r-dim">RECEIPT ${issue(day).toUpperCase()}</p>
    <p class="r-center r-dim">${esc(r.dateLabel.toUpperCase())} · ${esc(r.timeLabel)}${r.demo ? ' · SNAPSHOT' : ''}</p>
    <p class="r-center r-dim">CASHIER: COINGECKO API</p>
    ${rule()}
    <p class="r-center r-dim">TODAY'S LEAD</p>
    <p class="r-huge">${v.count ? `${v.count} of ${v.total} top pools are <em>hollow</em>` : `All ${v.total} top pools are real`}</p>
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
    <p class="thanks">Thank you for trading on Solana.</p>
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
    ${b.source ? `<p class="r-dim tiny">BALANCES: ${esc(b.source.toUpperCase())} · PRICES: COINGECKO</p>` : ''}
    ${b.sample ? '<p class="r-dim tiny">Sample bag: made-up balances, priced with the snapshot\'s real pools.</p>' : ''}`;
  printer.print($('bagOut'));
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
  $('slip').classList.add('waiting');
  $('paper').scrollTop = 0;
  printer.print($('receipt'), { done: () => $('slip').classList.remove('waiting') });
  $('dayno').textContent = issue(dayNo(recap.date));
  if (!video) { video = new RecapVideo($('canvas'), recap, handle()); setVSpeed(); setPlayIcon(); } else { video.stop(); video.setRecap(recap, handle()); setPlayIcon(); }
  $('vdur').textContent = `${Math.round(video.duration)} s · 1080×1920`;
  $('scrub').max = video.duration.toFixed(2); showTime(video.t, video.duration);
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

// --- printer controls (the receipt on the page) ------------------------------
const ICON = {
  play: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" fill="currentColor"/></svg>',
  again: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.5-3.6M13 2.5v3h-3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
const speedLabel = v => `${Number(v).toFixed(v % 1 ? 2 : 0).replace(/0$/, '')}×`;
const printer = new PagePrinter({
  scroller: $('paper'),
  onState: st => {
    $('pled').className = 'led' + (st.printing && !st.paused ? ' on' : '');
    $('pstat').textContent = st.printing ? (st.paused ? `Paused · ${Math.round(st.progress * 100)}%` : `Printing · ${Math.round(st.progress * 100)}%`) : 'Printed';
    $('ppause').innerHTML = st.printing ? (st.paused ? ICON.play : ICON.pause) : ICON.again;
    $('ppause').setAttribute('aria-label', st.printing ? (st.paused ? 'Resume' : 'Pause') : 'Print again');
    $('pskip').disabled = !st.printing;
    $('pbar').style.transform = `scaleX(${st.progress})`;
  },
});
$('ppause').onclick = () => printer.toggle();
$('pskip').onclick = () => printer.skip();
$('pspeed').value = store.get('sdr-pspeed', '1');
const setPSpeed = () => { printer.setRate(+$('pspeed').value); $('pspeedv').textContent = speedLabel($('pspeed').value); store.set('sdr-pspeed', $('pspeed').value); };
$('pspeed').oninput = setPSpeed; setPSpeed();

// --- video controls -------------------------------------------------------------
const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function showTime(t, d) {
  $('vtime').textContent = `${clock(t)} / ${clock(d)}`;
  if (document.activeElement !== $('scrub')) $('scrub').value = t.toFixed(2);
  $('scrub').style.setProperty('--p', `${(t / d) * 100}%`);
}
function setPlayIcon() { $('play').innerHTML = video?.playing ? ICON.pause : ICON.play; $('play').setAttribute('aria-label', video?.playing ? 'Pause' : 'Play'); }
$('play').onclick = () => {
  if (!video) return;
  if (video.playing) video.stop(); else video.play((t, d) => { showTime(t, d); if (!video.playing) setPlayIcon(); });
  setPlayIcon();
};
$('scrub').oninput = () => { if (!video) return; video.seek(+$('scrub').value); showTime(video.t, video.duration); };
$('vskip').onclick = () => { if (!video) return; video.stop(); video.seek(video.resultTime); showTime(video.t, video.duration); setPlayIcon(); };
$('vspeed').value = store.get('sdr-vspeed', '1');
const setVSpeed = () => { if (video) video.rate = +$('vspeed').value; $('vspeedv').textContent = speedLabel($('vspeed').value); store.set('sdr-vspeed', $('vspeed').value); };
$('vspeed').oninput = setVSpeed;

$('record').onclick = async () => {
  if (!video) return;
  const btn = $('record'), bar = $('progress');
  video.stop(); setPlayIcon(); btn.disabled = $('play').disabled = $('scrub').disabled = $('vskip').disabled = true; bar.hidden = false; btn.textContent = 'Recording…';
  try {
    const { blob, ext } = await video.record(p => (bar.firstElementChild.style.width = `${Math.min(100, p * 100).toFixed(1)}%`));
    const url = URL.createObjectURL(blob), name = `solana-daily-recap-${recap.date.toISOString().slice(0, 10)}.${ext}`;
    $('vout').innerHTML = `<video src="${url}" controls playsinline></video><div class="row"><a class="pill solid" href="${url}" download="${name}">Download ${ext.toUpperCase()}</a><span class="hint">${(blob.size / 1e6).toFixed(1)} MB</span></div>${ext === 'webm' ? '<p class="hint">This browser can only save WebM, which X does not take. Record in Chrome or Edge for MP4.</p>' : ''}`;
  } catch (e) { $('vout').innerHTML = `<p class="err-box">${esc(e.message)}</p>`; }
  finally { btn.disabled = $('play').disabled = $('scrub').disabled = $('vskip').disabled = false; btn.textContent = 'Record MP4'; bar.hidden = true; video.seek(video.t); }
};
$('cover').onclick = async () => {
  if (!video) return;
  const blob = await video.cover(), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `solana-daily-recap-cover-${recap.date.toISOString().slice(0, 10)}.png`; a.click();
};

$('handle').value = store.get('sdr-handle', '');
$('handle').addEventListener('input', () => { store.set('sdr-handle', $('handle').value.trim()); if (recap) { renderThread(recap); video.setRecap(recap, handle()); } });
$('refresh').onclick = load;

// a soft light that follows the pointer
addEventListener('pointermove', e => {
  document.documentElement.style.setProperty('--mx', `${(e.clientX / innerWidth) * 100}%`);
  document.documentElement.style.setProperty('--my', `${(e.clientY / innerHeight) * 100}%`);
}, { passive: true });
// hovering the legend points at what it explains on the receipt
document.querySelectorAll('[data-hl]').forEach(el => {
  el.onmouseenter = () => document.body.classList.add('hl-' + el.dataset.hl);
  el.onmouseleave = () => document.body.classList.remove('hl-' + el.dataset.hl);
});
Promise.all(['500 40px "IBM Plex Mono"', '700 40px "IBM Plex Mono"', '600 40px "Newsreader"', 'italic 400 40px "Newsreader"', '500 40px "IBM Plex Sans"'].map(x => document.fonts.load(x))).catch(() => {}).then(load);
