# Solana Daily Recap

![Solana Daily Recap: the Solana day, itemized.](public/brand/og.png)

**The Solana day, itemized.** One click turns CoinGecko market and on-chain data into a receipt you can read in a minute, a vertical video of a printer printing it, and an X thread. Hollow volume gets stamped VOID; every line links back to CoinGecko.

Built for the Long Tail hackathon (CoinGecko API × Superteam), track **Analytics, Data & Media**.

## Why

Daily crypto recaps repeat the price of SOL and the top gainers. The interesting part of Solana is the long tail: thousands of pools, most of them launched today. Looking at that data raw, two things stand out and nobody summarises them:

1. **Hollow volume.** Many of the biggest Solana pools by 24h volume have almost nothing behind the volume. On 10 Dec 2026, 6 of the 8 biggest pools by volume held under $1 of liquidity or were traded by fewer than 80 wallets: $194M of "volume", 64% of the total. A recap that ranks them by volume repeats that noise.
2. **Launch survival.** Of the newest pools on Solana, most are down more than 50% within minutes.

Solana Daily Recap leads with what the numbers mean, then packages it for the places people actually read: a 9:16 video and a thread.

## What it shows

| Section | What it says | Source |
| --- | --- | --- |
| Market mood | SOL price, total crypto market cap, Fear & Greed | `simple/price`, `global` |
| Volume reality check | Which of the top 20 Solana pools by 24h volume look hollow, and how much volume that is | `onchain/networks/solana/pools?sort=h24_volume_usd_desc` |
| Launch survival | Share of the latest ~100 Solana pools already down 50%+ or drained, median performance | `onchain/networks/solana/new_pools` (5 pages) |
| Ecosystem movers | Top 3 gainers and losers in the Solana ecosystem, filtered | `coins/markets?category=solana-ecosystem` |
| Trending on-chain | Top 5 trending Solana pools | `onchain/networks/solana/trending_pools` |
| Wall Street on Solana | Tokenized stocks (xStocks) traded on Solana | `coins/markets?category=solana-ecosystem` |
| Customer copy (your wallet) | Your bag priced live: value, 24h P/L, exit cost per token, cash-out value, and flags for tokens in today's hollow pools or dead launches | Solana RPC + `onchain/simple/networks/solana/token_price`, `onchain/networks/solana/tokens/multi` |

Every pool and coin links to its CoinGecko or GeckoTerminal page.

### Methodology

- **Hollow volume**: a pool is flagged when its liquidity (`reserve_in_usd`) is under $1,000, when its 24h volume is over 1,000× its liquidity, or when fewer than 150 wallets traded more than $500K. The reason is shown next to each flagged pool.
- **Dead launch**: a new pool is counted as dead when it is down 50% or more since it opened (`price_change_percentage.h24`, which covers the pool's whole life when it is under a day old) or holds under $100 of liquidity.
- **Exit cost** (wallet): selling a position worth V into pools holding R of liquidity (about R/2 on the other side of a constant-product pool) loses roughly V / (R/2 + V). It uses the token's total liquidity across pools and ignores fees, so the real cost can only be higher. A holding is flagged THIN at 5% or more.
- **Movers**: Solana-ecosystem coins with over $25M market cap and $1M 24h volume. Stablecoins, wrapped, staked and bridged assets and tokenized stocks are left out, because their moves are not the market's.

## How it uses CoinGecko API

CoinGecko data is the whole product: eight endpoints, about ten calls per refresh plus up to four per wallet check, cached for 60 seconds at the edge.

- Core market data: `simple/price`, `global` (including the Fear & Greed index), `coins/markets` with the `solana-ecosystem` category.
- On-chain data for the Solana network: `trending_pools`, `pools` sorted by 24h volume, and five pages of `new_pools`, all with `include=base_token,dex`.
- Wallet mode: on-chain `token_price` (price and 24h change, 30 tokens per call) for every token in the wallet, then `tokens/multi` (name, symbol, total liquidity) only for the holdings worth $1 or more.

## How it uses Solana

The recap is built on Solana on-chain data: DEX pools, their liquidity, trades, unique buyers and sellers, and pool creation times on the Solana network, read through CoinGecko's on-chain API. The two main insights, hollow volume and launch survival, only exist because that data is on chain.

**Wallet mode** reads a Solana wallet directly: press **Connect wallet** (Phantom, Solflare or Backpack; on a phone it opens the page inside the wallet app), paste any address, or print a sample bag (read-only, nothing to sign). The app calls Solana JSON-RPC `getBalance` and `getTokenAccountsByOwner` for both the SPL Token and Token-2022 programs, merges balances by mint, and prices them with CoinGecko's on-chain API. The calls go through `functions/api/rpc.js`, which forwards only those two read-only methods to `SOLANA_RPC_URL` (any Solana RPC, for example a free Helius endpoint). Without one, the page reads the same balances from Jupiter's public balances API, because the public mainnet RPC refuses cloud and browser traffic. The slip says which source it used.

## The receipt

- The receipt prints over the video's music: the calm dark-trap beat loops while it prints, and when REAL VOLUME prints the beat stops, one beat of silence, then Drift Phonk comes in on its drop. If the receipt is still printing when the phonk ends, the beat comes back. The speaker button on the printer turns it off.
- Each number is a line item. Hollow pools are struck through and stamped VOID, and the volume section totals up as GROSS VOLUME, VOID and REAL VOLUME.
- The receipt prints out of a printer on the page, block by block. A speed slider (0.5× to 4×), pause and **Skip** (straight to the finished receipt) sit on the printer.
- The room around it follows the market's mood: the Fear & Greed index sets the background tint and one accent colour, and a soft light follows the pointer.
- Hover the legend to see what it explains highlighted on the receipt; every launch dot links to its pool.
- Below it, a torn-off **customer copy** prints your own wallet against the day: each holding with its 24h change and liquidity, stamped HOLLOW, DEAD or THIN when it applies, and totals for BAG VALUE, 24H P/L, EXIT COST and CASH-OUT VALUE. In demo mode a sample bag (made-up balances, real snapshot prices) shows how it works.

## The video

- 1080×1920, about 20 seconds, cut for retention: the hook is on screen from frame 0 ("6 of the 8 biggest Solana pools are hollow", stamped VOID), then the open question *how much of $X was real?* stays pinned at the top with the answer scrambling and a countdown to it while the receipt prints, faster and faster. Half a second of silence, then the real volume lands full screen. The outro is the call to action: print your own wallet's receipt, on the site.
- Every frame is a pure function of time (`draw(t)`), with spring motion (`js/motion.js`). So the MP4 is **rendered frame by frame**, not recorded: WebCodecs H.264 + AAC at a constant 30 fps, muxed by [mediabunny](https://mediabunny.dev) (MPL-2.0, vendored in `public/js/vendor/`, loaded only on export). Faster than real time, works with the tab in the background, no dropped or frozen frames. Browsers with no AAC encoder (Firefox, Linux) get a WASM one on demand. Browsers with no H.264 encoder fall back to the old real-time recorder.
- **Soundtrack: a beat switch.** The receipt prints over a calm dark-trap beat (*Dark Trap Beat Atmosphere* by echoes_of_lumen). The print is scheduled on that track's tempo (89 BPM) and squeezed or stretched by a few percent so the music stops exactly on a bar line, picked where the song itself takes a breath. One beat of silence, then *Drift Phonk* by Sub_Clair comes in on its drop when the result appears. Both from Pixabay (Pixabay Content License: free for commercial use, credit not required). About −13.5 LUFS. The synthesised scores are still there to compare: `?score=night`, `terminal`, `paper`, `felt`, `air`, `countdown`, `heist`, `thermal`, `foley` or `none`.
- `video.html` shows the video alone and exposes `window.d3Motion = { duration, fps, width, height, renderAt(t, canvas) }` for frame-exact export on [d3motion.pro](https://d3motion.pro/web) at 60 or 120 fps (`?demo=1`, `?handle=@you`, `?fps=120`).
- Your X handle goes on the outro and in the last post of the thread.
- The preview has a timeline you can scrub, a speed slider and **Skip to result**.

## Run it

### 1. Demo mode, no API key

Any static server works. Demo mode loads a saved snapshot of real CoinGecko data from 10 Dec 2026, 08:45 UTC (`public/fixtures/`).

```bash
npx serve public        # or: python3 -m http.server -d public 8000
# open http://localhost:3000/?demo=1
```

### 2. Live data

```bash
npm install
cp .dev.vars.example .dev.vars    # then put your key in .dev.vars
npm run dev                       # http://localhost:8788
```

`.dev.vars` takes your CoinGecko key. Pro/Analyst or Demo, the proxy detects which host it belongs to:

```
CG_API_KEY=...
```

### 3. Deploy

Cloudflare Workers (recommended): import the repo in Workers & Pages, keep the deploy command `npx wrangler deploy` (it reads `wrangler.jsonc`: static files from `public/`, API routes from `worker.js`), then add `CG_API_KEY` as a Secret under Settings → Variables and Secrets.


Cloudflare Pages also works: connect the repo, set the build output directory to `public` (no build command), and add `CG_API_KEY` as an encrypted environment variable (Secret). Or run `npm run deploy`.

The key only exists on Cloudflare: `functions/api/cg/[[path]].js` adds it server-side, forwards only the endpoints listed above and caches responses for 60 seconds.

## Project structure

```
public/
  index.html, styles.css, fonts/ (IBM Plex Mono and Sans, Newsreader; OFL)
  js/api.js       data layer (live via /api/cg, or the demo snapshot)
  js/recap.js     analysis: hollow volume, launch survival, movers, formatting
  js/video.js     the printer video: layout, timing, frame-by-frame MP4 export, d3Motion hook
  js/score.js     the video's soundtrack, rendered offline against its timeline
  js/motion.js    springs (time-driven for the video, interactive for the page)
  js/vendor/      mediabunny MP4 muxer and its AAC encoder (MPL-2.0), loaded on export only
  js/sound.js     sound engine: loads public/audio, seamless music loop, effects
  js/brand.js     name, tagline, colours and the mark (SVG and canvas)
  js/mood.js      market mood palette and the mainnet day count
  js/printer.js   prints the receipt on the page: speed, pause, skip
  js/thread.js    X thread writer with X's character counting
  js/wallet.js    wallet mode: holdings, exit cost, flags, sample bag
  js/app.js       page: receipt, customer copy, video and thread controls
  fixtures/       real CoinGecko snapshot for demo mode
functions/api/cg/[[path]].js   Cloudflare Pages Function: key, allowlist, cache
functions/api/rpc.js           read-only Solana RPC proxy for wallet mode
tools/sound.py                 generates public/audio/*.mp3 (the Thermal sound design)
worker.js, wrangler.jsonc      Workers entry: static assets, the two API handlers, absolute share-image URLs
public/brand/                  mark, favicon, app icon, share image
tools/                         brand artboards and the script that renders them
BUILDLOG.md                    what was added and dropped, and why
```

Plain ES modules, no build step. The only runtime dependency is mediabunny, vendored and loaded when you export a video.

## Built during the hackathon

All code was written from 10 Dec 2026, inside the hackathon window (from 1 Dec). See [BUILDLOG.md](BUILDLOG.md).

## Brand

One mark, one tagline, one set of colours and type across the page, the receipt, the video, the thread and the share image. See [BRAND.md](BRAND.md). The share image, app icon and brand board are rendered from `tools/brand.html` with `tools/render-brand.mjs`.

## Attribution

Data provided by [CoinGecko](https://www.coingecko.com/en/api). Not financial advice.

Music in the video: [Dark Trap Beat Atmosphere](https://pixabay.com/music/trap-dark-trap-beat-atmosphere-583431/) by echoes_of_lumen and [Drift Phonk](https://pixabay.com/music/phonk-drift-phonk-633149/) by Sub_Clair, both from Pixabay under the Pixabay Content License. Both are registered in YouTube Content ID: a video posted on YouTube can get a claim, which the licence lets you dispute.

Fonts: IBM Plex Mono, IBM Plex Sans and Newsreader, self-hosted under the SIL Open Font License (see `public/fonts/`).

## License

MIT
