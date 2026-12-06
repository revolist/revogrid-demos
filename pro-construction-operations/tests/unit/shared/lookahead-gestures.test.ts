import { describe, expect, it } from 'vitest';
import { DEFAULT_LOOK_AHEAD } from '../../../src/shared/data/projections';
import { allowsLookAheadGesture } from '../../../src/shared/services/task-change';

describe('Look-Ahead context days', () => {
  it.each([
    ['move', '2026-08-14', '2026-08-17', false],
    ['move', '2026-08-28', '2026-08-31', false],
    ['move', '2026-08-17', '2026-08-30', true],
    ['resize', '2026-08-24', '2026-08-31', false],
    ['resize', '2026-08-24', '2026-08-30', true],
  ] as const)('%s from %s to %s is allowed: %s', (action, startDate, endDate, allowed) => {
    const changes = action === 'move' ? { startDate } : { startDate, endDate };
    expect(
      allowsLookAheadGesture(
        {
          action,
          taskId: 'task',
          changes,
          previousValues: {},
          timelineRange: action === 'move' ? { startDate, endDate } : undefined,
        },
        DEFAULT_LOOK_AHEAD,
      ),
    ).toBe(allowed);
  });
});
