import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { reduceImage } from './reduce-image';

const photo = (bytes: number, type = 'image/jpeg') => new File([new Uint8Array(bytes)], 'photo.jpg', { type });
const MB = 1024 * 1024;

describe('reduceImage', () => {
  const close = vi.fn();
  const drawImage = vi.fn();
  let blob: Blob | null;

  beforeEach(() => {
    blob = new Blob([new Uint8Array(1000)], { type: 'image/jpeg' });
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({ width: 4000, height: 3000, close })),
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage } as never);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(callback => callback(blob));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    drawImage.mockClear();
  });

  it('scales a heavy photo to 2000 px on its longest side', async () => {
    const result = await reduceImage(photo(5 * MB));

    expect(result.size).toBe(1000);
    expect(result.type).toBe('image/jpeg');
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 2000, 1500);
  });

  it('leaves a light file as it is', async () => {
    const file = photo(1000);

    expect(await reduceImage(file)).toBe(file);
    expect(createImageBitmap).not.toHaveBeenCalled();
  });

  it('takes the type the browser really wrote', async () => {
    blob = new Blob([new Uint8Array(1000)], { type: 'image/png' });

    expect((await reduceImage(photo(5 * MB, 'image/webp'))).type).toBe('image/png');
  });

  it('keeps the original when the result is heavier', async () => {
    blob = new Blob([new Uint8Array(3 * MB)], { type: 'image/jpeg' });

    const file = photo(2 * MB);

    expect(await reduceImage(file)).toBe(file);
  });

  it('keeps the original when the browser cannot read it', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('unreadable')));

    const file = photo(5 * MB);

    expect(await reduceImage(file)).toBe(file);
  });
});
