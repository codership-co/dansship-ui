import { useState } from 'react';

import { MEDAL_BOX, medalLayers } from './medal-art';

import { cn, sizedImage } from '@helpers';

import type { MedalLevel, MedalShape } from '@core/api';
import type { ImageSizes } from '@core/api/common/common.models';

export interface MedalLook {
  shape: MedalShape;
  level: MedalLevel;
  image_url?: string | null;
  image_sizes?: ImageSizes | null;
}

interface MedalImageProps {
  medal: MedalLook;
  /** Not won yet: in grey. */
  isPending?: boolean;
  /** Its size. */
  className: string;
}

/** A medal: the picture of its level or, without one or if it doesn't load, the standard medal. The level is always written next to it. */
export function MedalImage({ medal, isPending = false, className }: MedalImageProps) {
  const { shape, level, image_url: imageUrl, image_sizes: sizes } = medal;
  const picture = sizedImage(imageUrl, sizes, 'medium');
  const [failedPicture, setFailedPicture] = useState<string>();

  if (picture && picture !== failedPicture) {
    return (
      <img
        src={picture}
        onError={() => setFailedPicture(picture)}
        alt=''
        className={cn('flex-none object-contain', isPending && 'opacity-50 grayscale', className)}
      />
    );
  }

  return (
    <svg aria-hidden='true' viewBox={`0 0 ${MEDAL_BOX} ${MEDAL_BOX}`} className={cn('flex-none', className)}>
      {medalLayers(shape, isPending ? 'pending' : level).map(({ path, fill, stroke, strokeWidth, x, y, scale }) => (
        <path
          key={`${path}-${scale}`}
          d={path}
          fill={fill ?? 'none'}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin='round'
          transform={`translate(${x} ${y}) scale(${scale})`}
        />
      ))}
    </svg>
  );
}
