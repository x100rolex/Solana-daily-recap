# Build log

What went in, what was dropped, and why. Newest first.


## 14 Dec 2026: the receipt plays the video's music

- The page receipt printed over the Thermal loop while the video had its own soundtrack. It now uses the video's two tracks: the calm dark-trap beat loops while the receipt prints; when REAL VOLUME prints, the beat stops, one beat of silence, and Drift Phonk comes in on its drop, as in the video. If printing goes on after the phonk ends, the beat comes back; if the receipt finishes during the phonk, the phonk plays out. Pause and the speaker button stop it.
- Then trimmed to the music alone: the printer clicks, stamps, tear and chime played on top of the tracks and muddied them. The calm beat now loops over five full bars (the whole song had quiet bars in it), and the phonk comes in one beat after the receipt finishes.
- `js/sound.js` gets one `music()` player for any track; the Thermal `bed()` loop stays for `?score=thermal`.

## 14 Dec 2026: phones first

A design review of the page rendered at 375, 768 and 1440 px, in demo mode.

**Fixed**

- On a phone the receipt started on the third screen, under the header, the market mood and the legend: someone opening the link from X saw everything but the product first. The receipt now prints right under the header; the market mood and the legend follow it as context. The "print your wallet" card under the mood is hidden there, because the customer copy is already right under the receipt.
- The X handle field moved from the header into the Video / X thread panel, next to what it changes (the outro and the last post). The header on a phone is one row shorter.
- VOID stamps covered the end of the pair name on narrow phones. Under 480 px the stamp sits at the right of the reason line instead.
- Small grey text (labels, hints, the footer) measured 3.1–3.3:1 against the background. The muted colour is now 4.8:1 or better on every mood tint.
- Touch screens: every button is at least 44 px high (the printer's sound, reprint and Skip buttons were 28 px). The printer's speed slider is hidden under 480 px, so its status label no longer truncates.


## 14 Dec 2026 (later): the video, rebuilt for retention

**Fixed**

- Exported MP4s froze around 10 s while the sound kept playing. The video was recorded in real time with `MediaRecorder`: frames come from `requestAnimationFrame`, which stops or stutters when the tab loses focus or the main thread is busy, while the audio clock keeps going. The export is now rendered frame by frame (`draw(i / 30)`) and encoded with WebCodecs, H.264 + AAC, through mediabunny. Checked: 614 frames at constant 30 fps, video and audio durations equal (20.47 s / 20.48 s), the whole file decodes, ffmpeg `freezedetect` finds no frozen stretch. Renders in about 16 s.
- The video preview on desktop cropped the bottom of the frame (the printer). It now letterboxes the whole 9:16 frame.

**Changed: the video, for watch time and clicks, not looks**

- 41 s → 20 s. The hook is composed on frame 0 (no fade from black), so a muted autoplay or a thumbnail already reads. The receipt header prints under the hook, so there is no empty screen at 3 s.
- Open loop: the question and a scrambling answer with a countdown stay pinned while the receipt prints. The printer speeds up from ×1 to ×2.1, and the video edit puts the totals at the bottom (volume check and VOID stamps last), so it builds toward the answer.
- The result: half a second of dark and silence, then the real volume full screen with a real/void bar. Slow push-ins during holds: nothing sits still for more than half a second.
- Outro: a call to action card (print your wallet's receipt, the site address), the next issue number and the handle. It overlaps the tear, so no empty frame.
- Springs (`js/motion.js`, from rest, deterministic) for the stamps, the hook, the counter, the reveal and the outro.

**Sound tests.** Five scores rendered against the same 20 s timeline, normalised to −14 LUFS, then measured: loudness build before the result, brightness, events per second, depth of the silence before the result, and the hit against the build.

| Score | Build (dB/s) | Events/s, 1st → 2nd half | Silence before the result | Hit vs build |
| --- | --- | --- | --- | --- |
| none | – | – | – | – |
| foley (printer + stamps) | +0.54 | 3.0 → 5.2 | full | +9.0 dB |
| thermal (old loop) | +0.20 | 1.8 → 3.9 | none (0.5 dB) | +5.5 dB |
| **countdown** | +0.45 | 3.9 → 6.8 | full (60 dB) | +5.7 dB |
| heist (minor arpeggio) | +0.41 | 5.4 → 7.1 | partial (37 dB) | +6.2 dB |

Picked **countdown**: it speeds up the most, its silence before the result is clean, and a heartbeat with a clock says "wait for it", which matches the countdown on screen. Thermal is flat (it never builds) and foley alone is thin. Without sound, the story still reads from the frames: hook, counter, result, call to action.

**Sound, second round.** Countdown was too much in practice: the printer noise and the heartbeat with the clock wore the listener out. Three softer scores, all with the same idea (a harmony that stays unresolved while the receipt prints and resolves on the result), measured against the first two on what makes sound tiring:

| Score | Sharpness (acum) | Energy at 2–5 kHz | Hard hits/s | Build (dB/s) | Quiet before the result | Result vs build |
| --- | --- | --- | --- | --- | --- | --- |
| thermal | 1.38 | 4.6% | 0.1 | +0.18 | none | +4.4 dB |
| countdown | 1.54 | 8.7% | 2.4 | +0.41 | full | +5.1 dB |
| **paper** (a bell per printed line) | 0.64 | 0.1% | 0 | +0.30 | 22 dB | +4.3 dB |
| felt (felt-piano arpeggio) | 0.64 | 0.0% | 0 | +0.40 | 18 dB | +3.0 dB |
| air (pad and a low pulse) | 0.53 | 0.0% | 0.1 | +0.20 | 22 dB | +2.2 dB |

Paper is the default: half the sharpness of the earlier scores, no hard hits, and it ties the sound to the picture (the receipt plays the music). The print is now scheduled on the music's 16th-note grid and the result lands on a beat.

**Sound, third round.** Paper was the right shape but sounded like a music box, not like crypto. Two scores in D minor with the same structure: **night** (dark plucks per printed line, dark pad, soft 808, half-time trap hats with a roll into the result) and **terminal** (data blips, a pumping pad, a soft kick on the beat). Measured the same way: night 0.96 acum sharpness, 0.1% at 2–5 kHz, 1.3 hard hits/s, +0.35 dB/s build, 39 dB of quiet before the result and the result +7.2 dB over the build (the strongest payoff of every score); terminal 0.99 acum, 1.7 hits/s, +6.6 dB. Night is the default.

**Sound, fourth round: real music.** Every synthesised score still sounded synthesised. The video now uses two produced tracks from Pixabay, picked by people-made (no tracks marked "AI generated"), downloads and likes: a calm dark-trap beat for the print and a phonk track for the result. Measured offline: tempo, beat grid and downbeats, loudness of every bar, and the phonk drop (+4.4 dB at 11.65 s, located on its transient). The print now runs on the calm track's tempo and lands on a bar line, chosen where the song has a quiet bar next, so the stop sounds intended; the phonk's drop meets the result within 5 ms. The clips in `public/audio/track-*.mp3` hold only the bars used.

**Added (page)**

- Spring easing in CSS (`--ease-settle`, `--ease-pop`, sampled from `motion.js` into `linear()`): buttons give under the finger, VOID stamps land and settle.
- The Video / X thread pill slides between tabs on two springs (leading edge fast, trailing edge slow), and the room's light follows the pointer on a no-overshoot spring.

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

