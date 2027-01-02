import { LOGOTYPE_PATHS } from '@components/svg';

import type { MedalLevel, MedalShape } from '@core/api';

/** The standard medal, used when a level has no picture. Drawn in a 100 × 100 box. */
export const MEDAL_BOX = 100;

interface MedalColors {
  edge: string;
  face: string;
  light: string;
  ink: string;
}

/** Metals, not theme colors. `pending` is a medal not won yet. */
const COLORS: Record<MedalLevel | 'pending', MedalColors> = {
  bronze: { edge: '#7A431D', face: '#C98250', light: '#EBBB95', ink: '#4A2510' },
  silver: { edge: '#6C7683', face: '#C6CDD6', light: '#F3F6F9', ink: '#3A434F' },
  gold: { edge: '#9A6A00', face: '#F2C230', light: '#FFF0B3', ink: '#5E3F00' },
  pending: { edge: '#C4C8CE', face: '#EEF0F2', light: '#FFFFFF', ink: '#8A9099' },
};

/** A polygon around the centre. With `innerRadius` every other corner sits closer, as in a star. */
function polygon(corners: number, radius: number, innerRadius = radius): string {
  const points = Array.from({ length: corners }, (_, index) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / corners;
    const distance = index % 2 ? innerRadius : radius;

    return `${(50 + distance * Math.cos(angle)).toFixed(1)} ${(50 + distance * Math.sin(angle)).toFixed(1)}`;
  });

  return `M${points.join('L')}Z`;
}

const OUTLINES: Record<MedalShape, string> = {
  circle: 'M50 6A44 44 0 1 1 49.9 6Z',
  hexagon: polygon(6, 45),
  star: polygon(10, 46, 29),
};

interface MedalLayer {
  path: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  /** First moved, then scaled. */
  x: number;
  y: number;
  scale: number;
}

/** Layers from back to front, for the SVG of the screens and the canvas of the shared card. */
export function medalLayers(shape: MedalShape, look: MedalLevel | 'pending'): Array<MedalLayer> {
  const { edge, face, light, ink } = COLORS[look];
  const path = OUTLINES[shape];
  const centred = (scale: number) => ({ scale, x: 50 - 50 * scale, y: 50 - 50 * scale });
  const isStar = shape === 'star';
  const logoScale = isStar ? 0.46 : 0.66;

  return [
    { path, fill: edge, stroke: edge, strokeWidth: 6, ...centred(1) },
    { path, fill: face, stroke: face, strokeWidth: 2, ...centred(0.93) },
    { path, stroke: light, strokeWidth: 2.5, ...centred(0.8) },
    // The «D» of the logo.
    {
      path: LOGOTYPE_PATHS[0],
      fill: ink,
      scale: logoScale,
      x: 50 - 28.6 * logoScale,
      y: (isStar ? 51 : 50) - 29 * logoScale,
    },
  ];
}
