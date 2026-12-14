// The fallback thresholds of Auto: 3 blocks in a row or 20 in a conversation switch it to Ask, an allowed call ends a
// row, and an approval switches Ask back to Auto.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApprovalMemory, noteApproval, noteBlock } from './approvalMemory.ts';

test('3 blocks in a row switch Auto to Ask', () => {
  const memory = createApprovalMemory();
  noteBlock(memory);
  noteBlock(memory);
  assert.equal(memory.fellBack, false);
  noteBlock(memory);
  assert.equal(memory.fellBack, true);
});

test('an allowed call ends the row, so 2 blocks, an allow and 2 blocks stay in Auto', () => {
  const memory = createApprovalMemory();
  noteBlock(memory);
  noteBlock(memory);
  noteApproval(memory);
  noteBlock(memory);
  noteBlock(memory);
  assert.equal(memory.fellBack, false);
  assert.equal(memory.blocks, 4);
});

test('20 blocks in a conversation switch Auto to Ask, and the count starts again', () => {
  const memory = createApprovalMemory();
  for (let n = 0; n < 19; n += 1) {
    noteBlock(memory);
    noteApproval(memory);
  }
  assert.equal(memory.fellBack, false);
  noteBlock(memory);
  assert.equal(memory.fellBack, true);
  assert.equal(memory.blocks, 0);
  noteApproval(memory);
  assert.equal(memory.fellBack, false, 'the visitor\'s approval switches the conversation back to Auto');
});
