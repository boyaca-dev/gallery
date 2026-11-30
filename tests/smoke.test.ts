import { describe, expect, it } from 'vitest';
import { cx } from '@/utils/cx';

describe('cx', () => {
  it('merges conflicting tailwind classes', () => {
    expect(cx('p-2', 'p-4')).toBe('p-4');
  });
});
