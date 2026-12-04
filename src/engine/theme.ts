export interface Theme {
  id: 'classic' | 'warm' | 'night';
  paper: string;
  grid?: string;
  ink: string;
  head: string;
  accent: string;
  soft: string;
  captionBg: string;
  captionFg: string;
  finish?: 'tv';
}

export const THEME_MAP: Record<Theme['id'], Theme> = {
  classic: { id: 'classic', paper: '#F7F7F4', grid: '#E6E6E1', ink: '#1B1B1B', head: '#FFFFFF', accent: '#E5484D', soft: '#FFE0A3', captionBg: 'rgba(17,17,17,0.86)', captionFg: '#FFFFFF' },
  warm: { id: 'warm', paper: '#F6E7CB', ink: '#4A2E1A', head: '#FFF6E8', accent: '#E07A3F', soft: '#F2C27B', captionBg: 'rgba(255,248,235,0.95)', captionFg: '#3B2416' },
  night: { id: 'night', paper: '#1C2028', ink: '#E9EBEE', head: '#2A2F38', accent: '#8FB8FF', soft: '#3A4458', captionBg: 'rgba(0,0,0,0.6)', captionFg: '#FFFFFF', finish: 'tv' },
};

export const KINETIC_PALETTES: Record<string, { bg: string; fg: string; sub: string; mark: string }> = {
  yellow: { bg: '#FFD23F', fg: '#111111', sub: '#3F3F46', mark: '#FF5A36' },
  coral: { bg: '#FF6B5A', fg: '#FFFFFF', sub: '#FFE4DF', mark: '#111111' },
  ink: { bg: '#121212', fg: '#FFFFFF', sub: '#A1A1AA', mark: '#F5A524' },
  mint: { bg: '#B8F2D6', fg: '#0B3B2A', sub: '#1F5C46', mark: '#FF5A36' },
  sky: { bg: '#CFE6FF', fg: '#0B2440', sub: '#2B4C72', mark: '#FF5A36' },
};
