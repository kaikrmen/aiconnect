// The key under which an MCP tool call carries its one time approval token in the call's `_meta`, as MCP keeps a
// client's own data there (https://modelcontextprotocol.io/specification/2025-06-18/basic/index#meta). The client
// writes it (mcpToolSource.ts) and the tool's endpoint reads it before it verifies the token (approvalToken.ts).
export const APPROVAL_TOKEN_META = 'app.tensorpass/approvalToken';
