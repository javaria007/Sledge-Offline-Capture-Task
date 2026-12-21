import { Dimensions, PixelRatio } from 'react-native';
import type { SyncState } from './types';

// Sizes are dp, scaled gently with screen width (375dp phone = 1x, capped at 1.4x).
const { width, height } = Dimensions.get('window');
const ratio = Math.min(Math.min(width, height) / 375, 1.4);
export const ms = (size: number, factor = 0.5): number =>
  PixelRatio.roundToNearestPixel(size + (size * ratio - size) * factor);

type Tone = { bg: string; fg: string };

export const colors = {
  // surfaces: warm off-white, like the Sledge site
  background: '#f3f0ea',
  surface: '#fdfcfa',
  border: '#ece6da',
  placeholder: '#ece8e0',

  // brand: charcoal (Sign in button) + amber (logo, "Build")
  primary: '#17171c',
  primaryDark: '#17171c',
  primarySoft: '#fbf0d4',
  accent: '#e9b949',
  onPrimary: '#ffffff',
  onDarkMuted: 'rgba(255,255,255,0.72)',
  onDarkTrack: 'rgba(255,255,255,0.18)',
  hero: '#f3bd3f',
  onHero: '#17171c',
  onHeroMuted: 'rgba(23,23,28,0.68)',
  onHeroTrack: 'rgba(23,23,28,0.14)',
  heroPill: 'rgba(23,23,28,0.10)',
  text: '#17171c',
  textMuted: '#6b6b70',
  textSubtle: '#9a9aa0',

  blue: '#4f86e8', // the "02" step badge
  mint: '#6fd08c', // schedule bar green
  coral: '#ff8a80',
  danger: '#e5484d', // the red "today" line

  online: { bg: '#ddf3e3', fg: '#2e9e5b' } as Tone,
  offline: { bg: '#fce1e1', fg: '#e5484d' } as Tone,
  state: {
    pending: { bg: '#fbefd0', fg: '#a87a10' },
    syncing: { bg: '#dce6fa', fg: '#3d6fd1' },
    synced: { bg: '#ddf3e3', fg: '#2e9e5b' },
    error: { bg: '#fce1e1', fg: '#e5484d' },
  } as Record<SyncState, Tone>,
};

export const spacing = { xs: ms(4), sm: ms(8), md: ms(12), lg: ms(16), xl: ms(24), xxl: ms(40) };
export const radius = { sm: ms(8), md: ms(12), lg: ms(16), xl: ms(28), pill: 999 };
export const fontSize = { xs: ms(11), sm: ms(12), md: ms(14), lg: ms(16), xl: ms(22), xxl: ms(30) };
export const fontWeight = { medium: '600', bold: '700' } as const;
export const sizes = { thumb: ms(64, 0.7) };

export const shadow = {
  shadowColor: '#000000',
  shadowOpacity: 0.06,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 2 },
  elevation: 2,
};