// The tools of the modules playground: the catalog's search, which only reads, and the order, which the visitor
// approves first. The orders placed in the page are kept in `placedOrders` for the rest of the page's life.

import { toolError } from '@tensorpass/aiconnect';
import type { ToolSource } from '@tensorpass/aiconnect';
import { BOOK_TOOLS } from './bookCatalog.ts';
import { ORDER_TOOL, PLACE_ORDER, readOrder } from './bookOrder.ts';
import type { BookOrder } from './bookOrder.ts';
import { demoTools } from './demoTools.ts';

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
