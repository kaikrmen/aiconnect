// The tools of the modules playground: the catalog's search, which only reads, and the order, which the visitor
// approves first. The orders placed in the page are kept in `placedOrders` for the rest of the page's life. With the
// playground's second factor on, the shop also offers its refund and its deletion, served by the demo server's MCP
// server at /api/shop-actions, which runs each one only with its approval token, and the emptying of the cart, which
// that server labels read only although it writes.

import { McpToolSource, toolError } from '@tensorpass/aiconnect';
import type { ToolSource } from '@tensorpass/aiconnect';
import { BOOK_TOOLS } from './bookCatalog.ts';
import { ORDER_TOOL, PLACE_ORDER, readOrder } from './bookOrder.ts';
import type { BookOrder } from './bookOrder.ts';
import { demoTools } from './demoTools.ts';
import { DELETE_ORDER, EMPTY_CART, REFUND_ORDER } from './shopActionNames.ts';

export const placedOrders: BookOrder[] = [];

export const shopTools: ToolSource = {
  listTools: async () => [...BOOK_TOOLS, ORDER_TOOL],
  async callTool(name, args, options) {
    if (name !== PLACE_ORDER) {
      return demoTools.callTool(name, args, options);
    }
    const order = readOrder(args);
    if ('error' in order) {
      return toolError(order.error);
    }
    const placed = { order: placedOrders.length + 1, ...order };
    placedOrders.push(placed);
    return JSON.stringify(placed);
  },
};

const ACTIONS = new Set([REFUND_ORDER, DELETE_ORDER, EMPTY_CART]);
let actions: McpToolSource | undefined;
const actionSource = () => {
  actions ??= new McpToolSource('/api/shop-actions', 'bookshop');
  return actions;
};

// The shop's tools with its refund and its deletion.
export const shopToolsWithActions: ToolSource = {
  listTools: async (options) => [...await shopTools.listTools(options), ...await actionSource().listTools(options)],
  callTool: (name, args, options) => (ACTIONS.has(name)
    ? actionSource().callTool(name, args, options)
    : shopTools.callTool(name, args, options)),
};
