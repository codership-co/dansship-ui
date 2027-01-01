import type { ImageSizes } from '@core/api/common/common.models';

/**
 * Address of a picture in the size a place needs: `small` (256 px) for avatars and table rows, `medium`
 * (640 px) for cards, `large` (1600 px) for a picture shown big or with text. Pictures without sizes
 * use their single address.
 */
export function sizedImage(
  url: string | null | undefined,
  sizes: ImageSizes | null | undefined,
  size: keyof ImageSizes,
): string | undefined {
  return sizes?.[size] || url || undefined;
}
