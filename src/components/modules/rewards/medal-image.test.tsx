import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { MedalImage } from './medal-image';

afterEach(cleanup);

it('shows the standard medal when the picture does not load, and tries a new picture', () => {
  const medal = { shape: 'star', level: 'silver', image_url: 'https://cdn.test/a.webp' } as const;
  const { container, rerender } = render(<MedalImage medal={medal} className='size-10' />);

  expect(container.querySelector('svg')).toBeNull();
  fireEvent.error(container.querySelector('img')!);
  expect(container.querySelector('img')).toBeNull();
  expect(container.querySelector('svg')).not.toBeNull();

  rerender(<MedalImage medal={{ ...medal, image_url: 'https://cdn.test/b.webp' }} className='size-10' />);
  expect(container.querySelector('img')).toHaveProperty('src', 'https://cdn.test/b.webp');
});
