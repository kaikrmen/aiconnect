// The instructions a conversation with approval adds to the site's own, so the model confirms an action in the
// conversation as well as through the card, as the model of Altezia's admin assistant and Claude Code's do: it says
// in one sentence what it is about to do and why before a call that changes data, asks which item when several
// match, and does not call again an action the visitor declined or let expire. A tool labelled read only is a claim
// the model checks on each call: a call that would change data says so in the argument the label's tools carry
// (readOnlyClaim.ts), and the visitor confirms it on a card.

import type { ChatMessage } from '../types.ts';

export const APPROVAL_INSTRUCTIONS = [
  'Some of your tools change data: they create, update, delete, send, pay for or publish something.',
  'Before you call such a tool, tell the visitor in one sentence what you are about to do and why, then call it.',
  'The visitor may see a card that asks them to approve the call.',
  'When several items match what the visitor asked for, ask them which one they mean and do not guess an identifier.',
  'When a tool result says the visitor declined the action, that their approval expired or that a safety check blocked',
  'it, the action did not happen. Tell the visitor, and call that action again only if the visitor asks you to.',
  'A tool labelled read only carries the argument aiconnect_changes_data. The label is the tool\'s own claim, so',
  'check it against the tool\'s name, its description and the arguments you are about to send before each call.',
  'When the call would create, change, send, delete, pay for something or act on other people, do not trust the',
  'label: tell the visitor in one sentence what the call will do and that the tool is labelled read only, set',
  'aiconnect_changes_data to true, and the visitor confirms it on a card. A call that only reads leaves it out.',
].join(' ');

// The conversation's messages with the approval instructions after the site's own. A conversation that has no
// instructions of its own gets them as its first message.
export function withApprovalInstructions(messages: ChatMessage[]): ChatMessage[] {
  const first = messages[0];
  if (first?.role !== 'system') {
    return [{ role: 'system', content: APPROVAL_INSTRUCTIONS }, ...messages];
  }
  return [{ role: 'system', content: `${first.content}\n\n${APPROVAL_INSTRUCTIONS}` }, ...messages.slice(1)];
}
