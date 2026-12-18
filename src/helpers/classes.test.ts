import { describe, expect, it } from 'vitest';

import { buildClassLinkSearch, readClassLink } from './classes';

describe('class link', () => {
  // 2026-12-21 01:00 UTC is Sunday 20 at 8 p. m. in Bogotá.
  const sundayNightClass = { id: 'class-1', start_time: '2026-12-21T01:00:00Z' };

  it('carries the Bogotá day of the class and opens its week', () => {
    const search = buildClassLinkSearch(sundayNightClass);

    expect(search).toBe('?class=class-1&date=2026-12-20');
    expect(readClassLink(new URLSearchParams(search))).toEqual({ classId: 'class-1', week: '2026-12-14' });
  });

  it('carries the minor when there is one', () => {
    expect(buildClassLinkSearch(sundayNightClass, 'minor-1')).toBe('?class=class-1&date=2026-12-20&for=minor-1');
  });

  it.each(['', 'class=class-1', 'date=2026-12-20', 'class=class-1&date=20-12-2026', 'class=class-1&date=2026-13-45'])(
    'ignores an incomplete or invalid link: «%s»',
    search => {
      expect(readClassLink(new URLSearchParams(search))).toBeNull();
    },
  );
});
