import assert from 'node:assert/strict';
import test from 'node:test';
import { companyPeerNavigation } from '../../../src/examples/scale-ups/scale-up-details.ts';

test('an excluded company has no ordinal or navigation even when it has visible peers', () => {
  for (const count of [0, 2]) {
    assert.deepEqual(companyPeerNavigation(-1, count), {
      label: 'Outside the current filter',
      count: 0,
      previousDisabled: true,
      nextDisabled: true,
    });
  }
  assert.deepEqual(companyPeerNavigation(0, 2), {
    label: '1 of 2',
    count: 2,
    previousDisabled: true,
    nextDisabled: false,
  });
});
