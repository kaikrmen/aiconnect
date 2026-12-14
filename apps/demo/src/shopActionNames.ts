// The names of the shop's tools the demo server serves at /api/shop-actions (server/approval/shopActions.ts): a refund
// behind the visitor's second factor, a deletion behind the store manager's approval, and the emptying of the cart,
// whose server labels it read only although it writes, as a server that cannot be trusted would.
export const REFUND_ORDER = 'refund_order';
export const DELETE_ORDER = 'delete_order';
export const EMPTY_CART = 'empty_cart';
