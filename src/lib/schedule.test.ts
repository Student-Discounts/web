import { describe, expect, it } from 'vitest';
import { formatScheduleDays } from './schedule';

describe('schedule day labels', () => {
  it.each([
    [[1, 2, 3, 4, 5], 'Пн–Пт'],
    [[6, 7], 'Сб–Вс'],
    [[1, 3, 5], 'Пн, Ср, Пт'],
    [[5, 1, 3, 2, 1, 4], 'Пн–Пт'],
    [[1, 2, 3, 4, 5, 6, 7], 'Ежедневно'],
    [[3], 'Ср'],
    [[], ''],
  ] as const)('formats %j as %s', (days, expected) => {
    expect(formatScheduleDays(days)).toBe(expected);
  });
});
