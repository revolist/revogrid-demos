import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { createWorkbenchHeaderSlots } from '../src/shared/workbench-header-slots.ts';

test('header slots preserve the demo h1 and place the add button on the left', () => {
  const document = new JSDOM(
    '<header><div><h1>Campaigns</h1><p>Summary</p></div><button class="demo-shell__add">Add</button></header>',
  ).window.document;
  const heading = document.querySelector('header');
  const title = heading.querySelector('h1');
  const slots = createWorkbenchHeaderSlots(heading);
  assert.equal(heading.querySelector('h1'), title);
  assert.equal(title.textContent, 'Campaigns');
  assert.equal(slots.titleSuffix.previousElementSibling, title);
  assert.equal(
    heading.firstElementChild,
    heading.querySelector('.demo-shell__add'),
  );
  assert.equal(heading.lastElementChild, slots.actions);
  assert.equal(heading.querySelector('p').textContent, 'Summary');
});

test('header slots reject headers without a title', () => {
  const heading = new JSDOM('<header></header>').window.document.querySelector(
    'header',
  );
  assert.throws(
    () => createWorkbenchHeaderSlots(heading),
    /must contain an h1/,
  );
});
