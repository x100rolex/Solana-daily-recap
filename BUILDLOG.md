# Build log

What went in, what was dropped, and why. Newest first.


## 14 Dec 2026: sound and wallet
- New sound design, **Thermal**: an original 88 BPM loop (FM e-piano chords, round bass, soft kick, swung shaker, a receipt-tick and a kalimba motif) and real printer, stamp, tear and chime effects, synthesised by `tools/sound.py`. It replaces the Web Audio beeps in the page, the video preview and the exported MP4. Speaker buttons on the printer and the video turn it on or off; the choice is remembered.
- **Connect wallet** is now the first thing on the customer copy, in the header ("Your wallet's receipt") and under the market mood. It finds Phantom, Solflare or Backpack, lets you pick when there are several, and on a phone opens the page inside Phantom or Solflare. Pasting an address and the sample bag stay.

## 11 Dec 2026 (later): live

**Added**

- Live on Cloudflare Workers, with real CoinGecko data through the key on the server. First live receipt: No. 2,461.
- Wallet balances fall back to Jupiter's public balances API when no Solana RPC is configured. The slip says where the balances came from.

**Dropped**

- The public mainnet RPC as the default: it refuses requests from Cloudflare and from browsers (403), so wallet mode failed live. Found on the first live test.

## 11 Dec 2026: one brand across everything

**Added**

- A mark: a receipt with three lines, the last one voided. Used in the header, printed at the top of every receipt, on the printer and in the intro and outro of the video, as the favicon and app icon.
- A tagline, *The Solana day, itemized.*, and an issue number: every receipt is **No. N**, days since Solana mainnet beta. The thread and the video carry it too.
- A share image for X and other apps (`og:image`, `twitter:card`). The Worker makes its URL absolute so link cards work on any domain.
- BRAND.md and a brand board: colours, type, voice.
- Thread voice: one emoji (🧾) instead of five, VOID lines in the volume post, gross / void / real in one line, and a sign-off that points to tomorrow's receipt.

**Dropped**

- 🧵 👇 🟢 🔴 in the thread.
- The duplicated day count on the receipt header.

## 10 Dec 2026 (night): a quieter, more interactive look

**Added**

- New type: Newsreader (serif) for the voice, IBM Plex Mono for every number, IBM Plex Sans for the interface.
- A dark, quiet room whose tint and single accent colour follow Fear & Greed, with a soft light that follows the pointer.
- The receipt now **prints on the page** out of a printer: speed slider (0.5×–4×), pause, **Skip** to the finished receipt, print again. Your wallet's slip prints the same way.
- The video preview got a scrubbable timeline, a speed slider and **Skip to result**.
- Readings count up on load, the legend highlights what it explains on the receipt, and every launch dot links to its pool.

**Dropped**

- The rain, the sun and the bright skies: they fought with the data for attention.
- Geist and the stretched mono headlines: they read as a tech demo rather than a daily paper.
- The paper's tilt: the receipt now hangs straight from the printer.

## 10 Dec 2026 (evening): desktop fit and logos

**Added**

- On desktop the whole app fits the window: the receipt feeds out of a printer slot and scrolls inside its own column, the market weather and the tools stay in view.
- Token logos before every token name (pools, movers, trending, stocks, your wallet), with the first letter when a token has no logo.
- If live data can't be reached, the page falls back to the saved snapshot and says so in the status chip, instead of an error page.
- Cloudflare Workers deploy (`wrangler.jsonc` + `worker.js`) next to the Pages Functions.

**Dropped**

- Two separate cards for the video and the thread: one tabbed panel gives the video preview the full height of the screen.
- Scrolling the whole page on desktop.

## 10 Dec 2026 (late): wallet mode

**Added**

- **Customer copy**: a second slip under the receipt that prints your own wallet against the day. Paste an address or connect Phantom; nothing to sign.
- **Exit cost** per holding: how much of its value a token would lose to price impact if you sold it today, from its total pool liquidity. The totals end on CASH-OUT VALUE, the same idea as REAL VOLUME on the main receipt.
- Holdings that sit in today's hollow pools or dead launches are stamped HOLLOW or DEAD.
- `functions/api/rpc.js`: a read-only Solana RPC proxy that forwards only `getBalance` and `getTokenAccountsByOwner` (SPL Token and Token-2022).
- One `CG_API_KEY` variable: the proxy finds out on its own whether the key is Demo or Analyst.

**Dropped**

- Signing in with the wallet: a read-only address is all the feature needs, so there is nothing to approve.
- Token logos in the slip: the receipt is text-only on purpose.
- Pricing every dust token: tokens under $1 are folded into one line, and names and liquidity are only fetched for holdings that matter, to keep API calls low.

## 10 Dec 2026 (afternoon): redesign

**Added**

- The recap is now a **receipt**. Each number is a line item, hollow volume is struck through and stamped VOID, and the totals read GROSS VOLUME, VOID and REAL VOLUME. The receipt number is the day count since Solana mainnet beta (16 Mar 2020).
- **Market weather**: the sky behind the receipt follows the Fear & Greed index, from a rainy storm (extreme fear) to a heatwave (extreme greed).
- The video became a **thermal printer**: a hook line, then the receipt prints line by line, VOID stamps land with a thud, and the receipt is torn off at the end. About 40 seconds.
- Self-hosted Geist and Geist Mono fonts, so the page and the video look the same everywhere and need no third-party font requests.

**Dropped**

- The first design (dark dashboard cards, green and violet accents, slide-style video): clean but interchangeable with every other crypto dashboard.
- Story-style progress bars in the video: the paper coming out of the printer already shows progress.

## 10 Dec 2026

**Added**

- Data layer on six CoinGecko endpoints: `simple/price`, `global`, `coins/markets` (Solana ecosystem), and on-chain `trending_pools`, `pools` by 24h volume and `new_pools` for the Solana network.
- **Volume reality check** as the lead of the recap. The first look at the raw data changed the plan: the top Solana pools by 24h volume included pools with $0.02 of liquidity and $47M of "volume", and a pool where 75 wallets traded $32M. Ranking by volume repeats that noise, so the recap flags it instead, with the reason next to each pool.
- **Launch survival** from the newest pools: how many are already down 50%+ or drained.
- **Wall Street on Solana**: tokenized stocks (xStocks), which CoinGecko covers next to crypto.
- Vertical video (1080×1920, nine scenes) drawn on a canvas and recorded in the browser with MediaRecorder, MP4 in Chrome and Edge.
- Generated soundtrack with the Web Audio API: no music licensing.
- X thread writer that counts characters the way X does (emoji 2, links 23).
- Cloudflare Pages Function that keeps the API key on the server, forwards only the endpoints the app uses and caches for 60 s.
- Demo mode with a saved snapshot of real CoinGecko data, so the app runs without a key.

**Dropped**

- Ranking "top gainers" straight from the Solana ecosystem list: stablecoins, wrapped, staked and bridged assets crowded it. Replaced with a filter (market cap over $25M, volume over $1M, those assets excluded).
- ffmpeg.wasm for the video: about 25 MB to download for a feature the browser already has.
- A voice-over with the Web Speech API: it plays through the speakers but cannot be captured into the recording.
- Token logos in the video: images from other domains taint the canvas and break the recording. The design is typographic instead.
- A build step or framework: plain ES modules are easier for anyone to run from the README.

**Next**

- Wallet mode: connect a Solana wallet and add a "your bag today" scene, priced with CoinGecko's on-chain token price endpoint.
- Live run against the Analyst key, then the demo video.
