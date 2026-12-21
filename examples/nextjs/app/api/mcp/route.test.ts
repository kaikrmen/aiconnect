// The MCP route as the page's McpToolSource meets it: each POST is answered on its own with an event stream, the list
// holds the one read only tool, a call returns the books as JSON, a page limit written as text still filters, and GET
// and DELETE get 405.

import assert from 'node:assert/strict';
import test from 'node:test';
import { McpToolSource } from '@tensorpass/aiconnect';
import { DELETE, GET, POST } from './route.ts';

const MCP_URL = 'http://localhost:3000/api/mcp';
let nextId = 1;

// Sends one JSON-RPC request and returns its result, read from the event stream the transport answers with.
async function rpc(method: string, params: Record<string, unknown> = {}) {
  const response = await POST(new Request(MCP_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: nextId++, method, params }),
  }));
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type') ?? '', /^text\/event-stream/);
  assert.equal(response.headers.get('mcp-session-id'), null);
  const data = (await response.text()).split('\n').find((line) => line.startsWith('data: '));
  assert.ok(data, 'the stream carries the answer');
  return JSON.parse(data.slice('data: '.length)).result;
}

const callSearch = (args: Record<string, unknown>) => rpc('tools/call', { name: 'search_books', arguments: args });
const titlesOf = (json: string) => JSON.parse(json).map((book: { title: string }) => book.title);

test('initialize answers with the bookshop server and no session', async () => {
  const result = await rpc('initialize', {
    protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '0' },
  });
  assert.equal(result.serverInfo.name, 'bookshop');
});

test('the list holds one tool, marked as reading only', async () => {
  const { tools } = await rpc('tools/list');
  assert.deepEqual(tools.map((tool: { name: string }) => tool.name), ['search_books']);
  assert.deepEqual(tools[0].annotations, { readOnlyHint: true, openWorldHint: false });
  assert.ok(tools[0].inputSchema.properties.mood.enum.includes('cosy'));
});

test('a call returns the matching books as JSON, and a limit written as text still filters', async () => {
  const calm = await callSearch({ mood: 'calm' });
  assert.equal(calm.isError, false);
  assert.deepEqual(titlesOf(calm.content[0].text), ['Piranesi', 'Gilead']);
  const short = await callSearch({ maxPages: '250' });
  assert.deepEqual(titlesOf(short.content[0].text), ['Gilead']);
});

test('a limit that is no number is a tool error the model can read', async () => {
  const result = await callSearch({ maxPages: 'three hundred' });
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /maxPages/);
});

test('the McpToolSource the panel builds lists the tool and calls it through the route', async () => {
  const tools = new McpToolSource(MCP_URL, 'test', {
    // The route's handler stands in for the network, so the test needs no server.
    fetch: (url, init) => POST(new Request(url, init)),
    announce: false,
  });
  const listed = await tools.listTools();
  assert.deepEqual(listed.map((tool) => tool.name), ['search_books']);
  const answer = await tools.callTool('search_books', { mood: 'cosy' });
  assert.equal(typeof answer, 'string');
  assert.deepEqual(titlesOf(answer as string), ['The Hobbit']);
});

test('GET and DELETE get 405', () => {
  assert.equal(GET().status, 405);
  assert.equal(DELETE().status, 405);
});
