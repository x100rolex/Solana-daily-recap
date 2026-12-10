// Market weather: the Fear & Greed index decides the sky behind the receipt and the video.
export const MOODS = [
  { max: 25, word: 'Extreme fear', sky: ['#121A55', '#4E63CF'], rain: 46, line: 'Storm over the market.' },
  { max: 45, word: 'Fear', sky: ['#1F3A78', '#7895D6'], rain: 20, line: 'Grey skies, light rain.' },
  { max: 56, word: 'Neutral', sky: ['#3A4658', '#97A3B4'], rain: 0, line: 'Overcast, no clear direction.' },
  { max: 76, word: 'Greed', sky: ['#E9853A', '#FFD893'], sun: true, light: true, line: 'Sunny, and getting warm.' },
  { max: 101, word: 'Extreme greed', sky: ['#EC4E2A', '#FFC468'], sun: true, light: true, line: 'Heatwave. Stay hydrated.' },
];
export const moodFor = v => MOODS.find(m => (v ?? 50) < m.max) || MOODS[2];

const MAINNET = Date.UTC(2020, 2, 16); // Solana mainnet beta launched on 16 Mar 2020
export const dayNo = d => Math.floor((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - MAINNET) / 864e5);
