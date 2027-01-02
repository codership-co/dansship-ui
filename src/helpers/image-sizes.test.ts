import { describe, expect, it } from 'vitest';

import { sizedImage } from './image-sizes';

const sizes = { small: 's', medium: 'm', large: 'l' };

describe('sizedImage', () => {
  it('picks the size', () => expect(sizedImage('l', sizes, 'small')).toBe('s'));
  it('uses the single address without sizes', () => expect(sizedImage('old.jpeg', null, 'small')).toBe('old.jpeg'));
  it('is undefined without a picture', () => expect(sizedImage(null, undefined, 'small')).toBeUndefined());
});
