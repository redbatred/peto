import React from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { DOODLES } from '../wallpapers';

interface DoodleFieldProps {
  width: number;
  height: number;
  color: string;
  opacity: number;
  tile?: number;
  iconSize?: number;
}

/**
 * Tiles the pet doodles across an area in a staggered, slightly-rotated grid.
 * Shared by the full chat wallpaper and the small picker swatches.
 */
export const DoodleField: React.FC<DoodleFieldProps> = ({
  width,
  height,
  color,
  opacity,
  tile = 86,
  iconSize = 26,
}) => {
  const cols = Math.ceil(width / tile) + 1;
  const rows = Math.ceil(height / tile) + 1;
  const tiles: React.ReactNode[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const stagger = (r % 2) * (tile / 2);
      tiles.push(
        <MaterialCommunityIcons
          key={`${r}-${c}`}
          name={DOODLES[idx % DOODLES.length]}
          size={iconSize}
          color={color}
          style={{
            position: 'absolute',
            left: c * tile + stagger,
            top: r * tile,
            opacity,
            transform: [{ rotate: `${(idx % 4) * 12 - 18}deg` }],
          }}
        />,
      );
    }
  }
  return <>{tiles}</>;
};
