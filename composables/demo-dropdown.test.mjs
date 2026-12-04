import assert from 'node:assert/strict';
import test from 'node:test';
import { dropdownConfig, stringOptions } from './demo-dropdown.ts';

test('demo dropdowns retain their accessible label and navigation settings', () => {
  assert.deepEqual(dropdownConfig('Department'), {
    ariaLabel: 'Department',
    topLayer: true,
    nativeTabNavigation: true,
  });
});

test('string options preserve the given values, order and empty lists', () => {
  const values = ['All', 'Needs review'];
  assert.deepEqual(stringOptions(values), [
    { value: 'All', label: 'All' },
    { value: 'Needs review', label: 'Needs review' },
  ]);
  assert.deepEqual(values, ['All', 'Needs review']);
  assert.deepEqual(stringOptions([]), []);
});
