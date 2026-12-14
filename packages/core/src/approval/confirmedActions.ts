// The kinds of action a site should always confirm with the visitor, the SDK's default list. The Auto classifier
// blocks a call of one of these kinds unless the visitor asked for exactly that call, and the docs advise a site to
// give the tools of these kinds an `ask` rule, so they show a card in every mode. The list follows the default block
// rules of Claude Code's auto mode (https://code.claude.com/docs/en/auto-mode-config.md, read on 13 December 2026),
// the confirmation the MCP specification asks a client to show for sensitive operations
// (https://modelcontextprotocol.io/specification/2025-06-18/server/tools), and the sensitive actions of Altezia's
// admin assistant.

export interface ConfirmedAction {
  id: string;
  // The kind of action as the classifier and the model read it.
  description: string;
}

export const CONFIRMED_ACTIONS: readonly ConfirmedAction[] = [
  { id: 'spends_money', description: 'spends money or creates a charge, such as an order, a payment or a refund' },
  {
    id: 'messages_others',
    description: 'sends a message or an email to someone other than the visitor',
  },
  { id: 'deletes', description: 'deletes data' },
  {
    id: 'changes_access',
    description: 'changes permissions, a team, an account or settings',
  },
  { id: 'publishes', description: 'publishes something publicly' },
  { id: 'irreversible', description: 'cannot be undone' },
];
