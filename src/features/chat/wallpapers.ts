import { MaterialCommunityIcons } from '@expo/vector-icons';

export type DoodleIcon = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

/** The friendly pet doodles tiled across every wallpaper. */
export const DOODLES: DoodleIcon[] = ['paw', 'bone', 'cat', 'dog', 'fish', 'heart', 'food-drumstick', 'rabbit'];

export interface WallpaperPreset {
  id: string;
  label: string;
  /** Fixed background; omitted for 'default' which follows the app theme. */
  background?: string;
  /** Two-stop diagonal gradient background (overrides `background`). */
  gradient?: [string, string];
  /** Doodle colour; omitted for 'default'. */
  doodleColor?: string;
  doodleOpacity?: number;
}

/** Built-in wallpaper themes shown in the picker (solids, gradients, light + dark). */
export const WALLPAPER_PRESETS: WallpaperPreset[] = [
  { id: 'default',  label: 'Default'  },
  { id: 'mint',     label: 'Mint',     background: '#E9F7EF', doodleColor: '#3FA66A', doodleOpacity: 0.11 },
  { id: 'sky',      label: 'Sky',      background: '#E7F1FB', doodleColor: '#3E84C8', doodleOpacity: 0.11 },
  { id: 'blush',    label: 'Blush',    background: '#FBE9F0', doodleColor: '#D6608E', doodleOpacity: 0.11 },
  { id: 'sand',     label: 'Sand',     background: '#FBF1DE', doodleColor: '#D49A3A', doodleOpacity: 0.13 },
  { id: 'lavender', label: 'Lavender', background: '#EFEAF8', doodleColor: '#7E63C0', doodleOpacity: 0.11 },
  { id: 'peach',    label: 'Peach',    background: '#FCEDE6', doodleColor: '#E0794B', doodleOpacity: 0.12 },
  { id: 'midnight', label: 'Midnight', background: '#16202B', doodleColor: '#7FA0BC', doodleOpacity: 0.12 },
  { id: 'forest',   label: 'Forest',   background: '#132A20', doodleColor: '#5FB389', doodleOpacity: 0.12 },
  { id: 'noir',     label: 'Noir',     background: '#0E1116', doodleColor: '#6B7785', doodleOpacity: 0.14 },
  // Cute gradients
  { id: 'sunset',   label: 'Sunset',   gradient: ['#FFE7C7', '#FFC9D6'], doodleColor: '#E07A8B', doodleOpacity: 0.12 },
  { id: 'cottoncandy', label: 'Candy',  gradient: ['#FFE3F1', '#E7DBFF'], doodleColor: '#C964A6', doodleOpacity: 0.12 },
  { id: 'lagoon',   label: 'Lagoon',   gradient: ['#CFF3F0', '#D7E7FF'], doodleColor: '#3E9CC8', doodleOpacity: 0.12 },
  { id: 'matcha',   label: 'Matcha',   gradient: ['#E8F6DE', '#D5F0E6'], doodleColor: '#5AA15A', doodleOpacity: 0.12 },
  { id: 'bubblegum', label: 'Bubblegum', gradient: ['#FFD9E8', '#D9ECFF'], doodleColor: '#E06595', doodleOpacity: 0.12 },
  { id: 'twilight', label: 'Twilight', gradient: ['#1E2A4A', '#3A2350'], doodleColor: '#9AA8E0', doodleOpacity: 0.13 },
  { id: 'aurora',   label: 'Aurora',   gradient: ['#102A2E', '#1A2B44'], doodleColor: '#5FB6B0', doodleOpacity: 0.13 },
];

export const getPreset = (id: string): WallpaperPreset =>
  WALLPAPER_PRESETS.find((p) => p.id === id) ?? WALLPAPER_PRESETS[0];
