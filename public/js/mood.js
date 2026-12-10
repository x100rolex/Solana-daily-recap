// Market mood: the Fear & Greed index sets the tone of the page and the video.
// Dark, quiet backgrounds; the accent is the only thing that changes colour with the market.
export const MOODS = [
  { max: 25, word: ['Extreme', 'fear'], bg: ['#0A0F1C', '#17223A'], accent: '#8EA8FF', line: 'The market is in capitulation mode.' },
  { max: 45, word: ['', 'Fear'], bg: ['#0C111C', '#1A2436'], accent: '#9DB6E6', line: 'Cautious money, thin conviction.' },
  { max: 56, word: ['', 'Neutral'], bg: ['#0F1114', '#22262D'], accent: '#C9CED6', line: 'No clear direction today.' },
  { max: 76, word: ['', 'Greed'], bg: ['#120E09', '#2A2114'], accent: '#E7B866', line: 'Risk is back on the menu.' },
  { max: 101, word: ['Extreme', 'greed'], bg: ['#140C09', '#33190F'], accent: '#F08A5D', line: 'Euphoria. Mind the exits.' },
];
export const moodFor = v => MOODS.find(m => (v ?? 50) < m.max) || MOODS[2];

const MAINNET = Date.UTC(2020, 2, 16); // Solana mainnet beta launched on 16 Mar 2020
export const dayNo = d => Math.floor((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - MAINNET) / 864e5);
