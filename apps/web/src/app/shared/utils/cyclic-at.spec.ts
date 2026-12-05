import { cyclicAt } from './cyclic-at';

describe('cyclicAt', () => {
  const palette = ['a', 'b', 'c'] as const;

  it.each([
    [0, 'a'],
    [2, 'c'],
    [3, 'a'],
    [7, 'b'],
  ] as const)('index %i → %s (reboucle sur la liste)', (index, expected) => {
    expect(cyclicAt(palette, index)).toBe(expected);
  });
});
