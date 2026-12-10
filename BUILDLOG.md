# Build log

What went in, what was dropped, and why. Newest first.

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
