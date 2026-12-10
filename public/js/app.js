import { loadAll, isDemo } from './api.js';
import { buildRecap, fmtUsd, fmtPct, fmtAge } from './recap.js';
import { buildThread } from './thread.js';
import { RecapVideo } from './video.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cls = v => (v == null ? '' : v >= 0 ? 'up' : 'down');
const link = (href, label) => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(label)}</a>`;

let recap = null, video = null;

const store = {
  get(k, d = '') { try { return localStorage.getItem(k) ?? d; } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (_) {} },
};
const handle = () => { const h = $('handle').value.trim(); return h ? (h.startsWith('@') ? h : '@' + h) : ''; };

function setStatus(text, kind = '') { const s = $('status'); s.textContent = text; s.className = 'status ' + kind; }

function renderHero(r) {
  $('date').textContent = `${r.dateLabel} · data at ${r.timeLabel}${r.demo ? ' · saved snapshot (demo mode)' : ''}`;
  $('headline').innerHTML = `${r.volume.count ? '<em>' : ''}${esc(r.headline)}${r.volume.count ? '</em>' : ''}`;
  $('dek').textContent = r.dek;
  const st = [
    ['SOL', fmtUsd(r.sol.price, { compact: false }), r.sol.change],
    ['Crypto market cap', fmtUsd(r.mood.mcap), r.mood.mcapChange],
    r.mood.fng ? ['Fear & Greed', String(r.mood.fng.value), null, r.mood.fng.label] : null,
    ['Solana coins up / down', `${r.breadth.up} / ${r.breadth.down}`, null, `of ${r.breadth.total} tracked`],
  ].filter(Boolean);
  $('stats').innerHTML = st.map(([l, v, ch, note]) => `<div class="stat"><span>${esc(l)}</span><b>${esc(v)}</b>${ch != null ? `<i class="${cls(ch)}">${fmtPct(ch)}</i>` : ''}${note ? `<span class="small" style="margin:4px 0 0">${esc(note)}</span>` : ''}</div>`).join('');
}

function renderVolume(r) {
  const v = r.volume;
  $('volume').innerHTML = `
    <h2>Volume reality check</h2>
    <p class="sub">The ${v.total} biggest Solana pools by 24h volume, checked for liquidity and real traders behind the volume.</p>
    <div class="big ${v.count ? 'down' : 'up'}">${v.count}/${v.total} hollow · ${fmtUsd(v.hollowVolume)}</div>
    <div class="share" title="${Math.round(v.share * 100)}% of the volume is hollow"><div class="h" style="width:${(v.share * 100).toFixed(1)}%"></div><div class="r" style="width:${(100 - v.share * 100).toFixed(1)}%"></div></div>
    <p class="muted small">Red: volume in pools with under $1K of liquidity, volume over 1,000× liquidity, or fewer than 150 wallets trading over $500K. ${Math.round(v.share * 100)}% of the ${fmtUsd(v.topVolumeSum)} total.</p>
    <div class="scroll"><table>
      <thead><tr><th>Pool</th><th>DEX</th><th class="n">24h volume</th><th class="n">Liquidity</th><th class="n">Traders</th><th>Check</th></tr></thead>
      <tbody>${v.pools.map(p => `<tr>
        <td class="sym">${link(p.url, p.name)}</td><td><span class="tag">${esc(p.dex)}</span></td>
        <td class="n">${fmtUsd(p.volume)}</td><td class="n">${fmtUsd(p.liquidity)}</td><td class="n">${(p.buyers + p.sellers).toLocaleString('en-US')}</td>
        <td>${p.hollow ? `<span class="flag">${esc(p.reasons.join('; '))}</span>` : '<span class="ok">real liquidity</span>'}</td></tr>`).join('')}</tbody>
    </table></div>`;
}

function renderLaunch(r) {
  const L = r.launch;
  $('launch').innerHTML = `
    <h2>Launch survival</h2>
    <p class="sub">The latest ${L.count} pools created on Solana. Red: already down 50% or more since opening, or under $100 of liquidity.</p>
    <div class="big down">${L.dead} of ${L.count}</div>
    <div class="dots">${L.pools.map(p => `<i class="${(p.ch.h24 != null && p.ch.h24 <= -50) || p.liquidity < 100 ? 'dead' : ''}" title="${esc(p.symbol)} ${fmtPct(p.ch.h24)}"></i>`).join('')}</div>
    <p>Median launch <b class="${cls(L.medianChange)} mono">${fmtPct(L.medianChange)}</b> · median liquidity <b class="mono">${fmtUsd(L.medianLiquidity)}</b> · oldest ${fmtAge(L.windowMs)} old.</p>
    ${L.best ? `<p class="muted small">Best so far: ${link(L.best.url, '$' + L.best.symbol)} ${fmtPct(L.best.ch.h24)} on ${esc(L.best.dex)}.</p>` : ''}`;
}

function bars(list, color) {
  const max = Math.max(...list.map(c => Math.abs(c.change)), 1);
  return `<div class="bars">${list.map(c => `<div class="bar"><span class="sym">${link(c.url, '$' + c.symbol)}</span><div class="t"><div style="width:${(Math.abs(c.change) / max * 100).toFixed(1)}%;background:${color}"></div></div><span class="v ${cls(c.change)}">${fmtPct(c.change)}</span></div>`).join('') || '<p class="muted">None today.</p>'}</div>`;
}

function renderMovers(r) {
  $('movers').innerHTML = `<h2>Solana ecosystem movers</h2>
    <p class="sub">24h, coins with over $25M market cap and $1M volume. Stablecoins, wrapped, staked and tokenized assets left out.</p>
    <div class="cols"><div><h3>Gainers</h3>${bars(r.gainers, 'var(--teal)')}</div><div><h3>Losers</h3>${bars(r.losers, 'var(--red)')}</div></div>`;
}

function renderTrending(r) {
  $('trending').innerHTML = `<h2>Trending on-chain</h2><p class="sub">Solana pools trending on CoinGecko on-chain data, 24h.</p>
    <div class="scroll"><table><thead><tr><th>Token</th><th>DEX</th><th class="n">24h</th><th class="n">Volume</th><th class="n">Liquidity</th></tr></thead>
    <tbody>${r.trending.map(p => `<tr><td class="sym">${link(p.url, '$' + p.symbol)}</td><td><span class="tag">${esc(p.dex)}</span></td><td class="n ${cls(p.ch.h24)}">${fmtPct(p.ch.h24)}</td><td class="n">${fmtUsd(p.volume)}</td><td class="n">${fmtUsd(p.liquidity)}</td></tr>`).join('')}</tbody></table></div>`;
}

function renderStocks(r) {
  $('stocks').innerHTML = `<h2>Wall Street on Solana</h2><p class="sub">Tokenized stocks traded on Solana, by 24h volume.</p>
    <div class="scroll"><table><thead><tr><th>Stock</th><th class="n">Price</th><th class="n">24h</th><th class="n">Volume</th></tr></thead>
    <tbody>${r.stocks.map(s => `<tr><td class="sym">${link(s.url, s.symbol)} <span class="muted small">${esc(s.name)}</span></td><td class="n">${fmtUsd(s.price, { compact: false })}</td><td class="n ${cls(s.change)}">${fmtPct(s.change)}</td><td class="n">${fmtUsd(s.volume)}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">No tokenized stocks returned.</td></tr>'}</tbody></table></div>`;
}

function renderThread(r) {
  const tw = buildThread(r, handle());
  $('tweets').innerHTML = tw.map((t, i) => `<li><pre>${esc(t.text)}</pre><div class="tf"><span class="cnt ${t.length > 280 ? 'over' : ''}">${i + 1}/${tw.length} · ${t.length}/280</span><button class="btn" data-copy="${i}">Copy</button></div></li>`).join('');
  $('tweets').onclick = async e => {
    const b = e.target.closest('[data-copy]'); if (!b) return;
    await copy(tw[+b.dataset.copy].text, b);
  };
  $('copyAll').onclick = () => copy(tw.map(t => t.text).join('\n\n———\n\n'), $('copyAll'));
  $('openX').href = `https://x.com/intent/post?text=${encodeURIComponent(tw[0].text)}`;
}

async function copy(text, btn) {
  const label = btn.textContent;
  try { await navigator.clipboard.writeText(text); btn.textContent = 'Copied'; }
  catch (_) { btn.textContent = 'Select and copy'; }
  setTimeout(() => (btn.textContent = label), 1600);
}

function renderAll() {
  renderHero(recap); renderVolume(recap); renderLaunch(recap); renderMovers(recap); renderTrending(recap); renderStocks(recap); renderThread(recap);
  if (!video) video = new RecapVideo($('canvas'), recap, handle()); else video.setRecap(recap, handle());
  $('vdur').textContent = `${Math.round(video.duration)} s · 1080×1920`;
  window.__video = video;
}

async function load() {
  $('refresh').disabled = true;
  try {
    setStatus('Loading…');
    const raw = await loadAll(step => setStatus(step + '…'));
    recap = buildRecap(raw);
    renderAll();
    setStatus(isDemo() ? 'Demo snapshot' : `Live · ${recap.timeLabel}`, isDemo() ? 'demo' : 'live');
  } catch (e) {
    setStatus('Data error', 'err');
    $('headline').innerHTML = `<span class="err-box">${esc(e.message)}. Check that the CoinGecko API key is set (see README), or open <a href="?demo=1">demo mode</a>.</span>`;
  } finally { $('refresh').disabled = false; }
}

// --- video controls ---------------------------------------------------------
$('play').onclick = () => {
  if (!video) return;
  if (video.playing) { video.stop(); $('play').textContent = 'Play preview'; video.draw(2.5); }
  else { video.preview(); $('play').textContent = 'Stop preview'; }
};
$('record').onclick = async () => {
  if (!video) return;
  const btn = $('record'), bar = $('progress'); btn.disabled = true; $('play').disabled = true; $('play').textContent = 'Play preview';
  bar.hidden = false; btn.textContent = 'Recording…';
  try {
    const { blob, ext } = await video.record(p => (bar.firstElementChild.style.width = `${Math.min(100, p * 100).toFixed(1)}%`));
    const url = URL.createObjectURL(blob), name = `solana-daily-recap-${recap.date.toISOString().slice(0, 10)}.${ext}`;
    $('vout').innerHTML = `<video src="${url}" controls playsinline></video><div class="row"><a class="btn primary" href="${url}" download="${name}">Download ${ext.toUpperCase()}</a><span class="muted small">${(blob.size / 1e6).toFixed(1)} MB</span></div>${ext === 'webm' ? '<p class="muted small">This browser saved WebM. X needs MP4: record in Chrome or Edge for MP4.</p>' : ''}`;
  } catch (e) {
    $('vout').innerHTML = `<p class="err-box">${esc(e.message)}</p>`;
  } finally { btn.disabled = false; $('play').disabled = false; btn.textContent = 'Record video'; bar.hidden = true; }
};
$('cover').onclick = async () => {
  if (!video) return;
  const blob = await video.cover(), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `solana-daily-recap-cover-${recap.date.toISOString().slice(0, 10)}.png`; a.click();
};

$('handle').value = store.get('sdr-handle', '');
$('handle').addEventListener('input', () => { store.set('sdr-handle', $('handle').value.trim()); if (recap) { renderThread(recap); video.setRecap(recap, handle()); } });
$('refresh').onclick = load;

document.fonts.ready.then(load);
