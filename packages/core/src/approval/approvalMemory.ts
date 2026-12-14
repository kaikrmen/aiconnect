// What a conversation remembers of its approvals from one question to the next: the kinds of call the visitor
// approved for the rest of it, and the blocks of the Auto classifier. As in Claude Code
// (https://code.claude.com/docs/en/permission-modes.md, read on 13 December 2026), 3 blocks in a row or 20 in the
// conversation switch Auto to Ask, a call the classifier allows ends a row, and the visitor's approval on the next
// card switches it back to Auto. The count of 20 starts again once it switched the conversation to Ask.

export const BLOCKS_IN_A_ROW = 3;
export const BLOCKS_IN_A_CONVERSATION = 20;

export interface ApprovalMemory {
  // The tools the visitor approved with "approve this kind" for the rest of the conversation.
  approvedKinds: Set<string>;
  blocksInRow: number;
  blocks: number;
  // True while Auto runs as Ask after too many blocks.
  fellBack: boolean;
}

export function createApprovalMemory(): ApprovalMemory {
  return { approvedKinds: new Set(), blocksInRow: 0, blocks: 0, fellBack: false };
}

export function noteBlock(memory: ApprovalMemory): void {
  memory.blocksInRow += 1;
  memory.blocks += 1;
  if (memory.blocksInRow >= BLOCKS_IN_A_ROW || memory.blocks >= BLOCKS_IN_A_CONVERSATION) {
    memory.fellBack = true;
  }
  if (memory.blocks >= BLOCKS_IN_A_CONVERSATION) {
    memory.blocks = 0;
  }
}

// A call the classifier allowed, or one the visitor approved, ends the row of blocks. An approval given while Auto
// runs as Ask switches it back to Auto.
export function noteApproval(memory: ApprovalMemory): void {
  memory.blocksInRow = 0;
  memory.fellBack = false;
}
