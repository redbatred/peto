export interface PetoIconProps {
  /** Width and height in pixels. Scales cleanly from 16 to 64. */
  size?: number;
  /** Main stroke / outline color. Defaults to navy (#0D1B2A) in light, white in dark. */
  color?: string;
  /** Primary accent color. Defaults to teal (#16B3A6). */
  accentColor?: string;
  /** Alert/overdue accent color. Defaults to coral (#FF8A65). */
  alertColor?: string;
  /** Stroke width. Defaults to 1.5. */
  strokeWidth?: number;
  /** Determines default colors when `color` is omitted. */
  variant?: 'light' | 'dark';
}

export type PetoIconComponent = React.FC<PetoIconProps>;

/** Default color constants */
export const ICON_DEFAULTS = {
  navy:   '#0D1B2A',
  white:  '#FFFFFF',
  teal:   '#16B3A6',
  coral:  '#FF8A65',
  purple: '#7B6DFF',
} as const;
