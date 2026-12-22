import assert from 'node:assert/strict';
import test from 'node:test';
import { makeSheet } from '../src/model';
import { sourceLink } from '../src/presentation';

test('a worksheet reference inside a formula string does not create a source link', () => {
  const budget = makeSheet(
    'Budget',
    [
      ['Literal', '="Expenses!A2"'],
      ['Conditional link', "=IF(B1=\"Expenses!A2\",'Team''s costs'!$D$15,0)"],
    ],
    ['input', 'input'],
  );
  const expenses = makeSheet('Expenses', [[]], ['input']);
  const costs = makeSheet("Team's costs", [[]], ['input']);
  const sheets = [budget, expenses, costs];

  assert.equal(sourceLink(budget, budget.rows[0], sheets), undefined);
  assert.deepEqual(sourceLink(budget, budget.rows[1], sheets), {
    worksheet: "Team's costs",
    id: "Team's costs",
    address: 'D15',
    hidden: false,
  });
});
