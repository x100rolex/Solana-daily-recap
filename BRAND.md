# Solana Daily Recap · brand

![Brand board](docs/brand-board.png)

## Idea

Every day is a receipt. The product reads the Solana day the way you read a bill: line by line, with the totals at the bottom and anything fake stamped **VOID**. Everything we make looks like it came out of the same printer.

## Name and tagline

- **Solana Daily Recap**. Never shortened in public copy.
- Tagline: **The Solana day, itemized.**
- Each day is an issue: **No. 2,460** = days since Solana mainnet beta (16 Mar 2020). The receipt, the video and the thread all carry it.

## Mark

A receipt with three printed lines; the last one is red, voided. It is the product in one glyph.

| Use | File |
| --- | --- |
| On dark backgrounds | `public/brand/mark.svg` |
| Printed on paper (ink only) | `public/brand/mark-printed.svg` |
| Favicon / app icon | `public/brand/favicon.svg`, `public/brand/apple-touch-icon.png` |
| Share image (X, Telegram, Discord) | `public/brand/og.png` |

Code: `public/js/brand.js` (`markSVG`, `drawMark`). Don't redraw it, recolour it or add a background behind it other than Night or Paper.

## Colour

| Name | Hex | Use |
| --- | --- | --- |
| Night | `#0B0F1A` | the room behind everything |
| Paper | `#FAF8F3` | the receipt, solid buttons |
| Ink | `#1B1B1F` | everything printed |
| Stamp | `#B8322A` | VOID, losses, flags. Nothing else is red |
| Marker | `#F4E3A1` | highlighter on hover |

The market mood (Fear & Greed) only changes the room's tint and one accent colour, from blue (extreme fear) to orange (extreme greed). Paper, ink and stamp never change.

## Type

- **Newsreader**: the voice. Headlines, the lead, totals, the tagline (italic for the emphasis word).
- **IBM Plex Mono**: every number and every printed line.
- **IBM Plex Sans**: the interface.

All three are self-hosted (SIL Open Font License).

## Voice

- Numbers first. Every figure has a source and a time.
- Receipt words: *print, reprint, void, itemized, customer copy, skip, tear*.
- No hype words (moon, gem, 100x), no calls to buy or sell. Every piece ends with *Not financial advice*.
- One emoji, the receipt 🧾, once per thread.
- Threads open with `Solana Daily Recap · No. N 🧾` and close with *That's the Solana day, itemized.* and *Tomorrow: receipt No. N+1.*
