// Unit tests of the Anthropic Messages protocol on its own: the tool choices the wallet refuses, the images of a tool
// result, and the errors in Anthropic's shape. The SDKs that speak the protocol are tested through the fetch in
// sdkCompatibility.test.ts and sdkToolImages.test.ts.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WalletRequestError } from '../walletProvider.ts';
import { anthropicMessages } from './anthropicMessages.ts';

const URL_MESSAGES = new URL('https://api.anthropic.com/v1/messages');
const QUESTION = [{ role: 'user', content: 'Weather in Paris?' }];

function read(body: Record<string, unknown>) {
  return anthropicMessages.read(body, URL_MESSAGES);
}

test('a tool choice Anthropic would refuse is refused with a 400, where it read as no choice', () => {
  const refused: [Record<string, unknown>, string][] = [
    [{ type: 'tool' }, 'a tool choice of type tool without a name'],
    [{ type: 'tool', name: '' }, 'a tool choice of type tool without a name'],
    [{ type: 'function', name: 'weather' }, 'a function tool choice'],
    [{ type: 'constructor' }, 'a constructor tool choice'],
  ];
  for (const [toolChoice, what] of refused) {
    const refusal = { name: 'WalletRequestError', status: 400, message: `AI Wallet does not take ${what}` };
    assert.throws(() => read({ messages: QUESTION, tool_choice: toolChoice }), refusal, JSON.stringify(toolChoice));
  }
});

test('an error has Anthropic\'s shape and type for its status, and a stream reports it as an error event', () => {
  const types: [number, string][] = [
    [400, 'invalid_request_error'], [401, 'authentication_error'], [402, 'billing_error'], [403, 'permission_error'],
    [404, 'not_found_error'], [409, 'conflict_error'], [413, 'request_too_large'], [429, 'rate_limit_error'],
    [500, 'api_error'], [502, 'api_error'], [504, 'timeout_error'], [529, 'overloaded_error'],
  ];
  for (const [status, type] of types) {
    const error = new WalletRequestError('No account answers', status);
    assert.deepEqual(anthropicMessages.error(error), { type: 'error', error: { type, message: 'No account answers' } });
  }
  const error = new WalletRequestError('Overloaded', 529);
  assert.deepEqual(anthropicMessages.streamError?.(error), {
    event: 'error',
    data: { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } },
  });
});

const COVER_CALL = { role: 'assistant', content: [{ type: 'tool_use', id: 'c1', name: 'cover', input: {} }] };
const IMAGE = { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'iVBO' } };

test('a tool result carries its text and its images as parts, and one marked as an error leads with the error', () => {
  const result = (block: Record<string, unknown>) => {
    const answer = { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'c1', ...block }] };
    return read({ messages: [...QUESTION, COVER_CALL, answer] }).request.messages.at(-1);
  };
  const parts = [{ type: 'text', text: 'The cover' }, IMAGE];
  assert.deepEqual(result({ content: parts }), {
    role: 'tool', toolCallId: 'c1', name: 'cover',
    content: [{ type: 'text', text: 'The cover' }, { type: 'image', url: 'data:image/png;base64,iVBO' }],
  });
  assert.deepEqual(result({ content: [IMAGE, { type: 'text', text: 'No such cover' }], is_error: true }), {
    role: 'tool', toolCallId: 'c1', name: 'cover',
    content: [
      { type: 'text', text: 'Tool error: No such cover' }, { type: 'image', url: 'data:image/png;base64,iVBO' },
    ],
  });
  const pdf = { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: 'JVBERi0' } };
  assert.throws(() => result({ content: [pdf] }), {
    status: 400, message: 'AI Wallet does not take files inside tool results',
  });
});

test('MCP servers are refused with a 400, where the model answered without their tools', () => {
  const server = { type: 'url', url: 'https://mcp.example/sse', name: 'shop' };
  assert.throws(() => read({ messages: QUESTION, max_tokens: 100, mcp_servers: [server] }), {
    status: 400, message: 'AI Wallet does not take the field mcp_servers',
  });
  assert.deepEqual(read({ messages: QUESTION, max_tokens: 100, mcp_servers: [] }).request.messages, [
    { role: 'user', content: 'Weather in Paris?' },
  ]);
});

test('an output format other than json_schema is refused with a 400, as Anthropic refuses it', () => {
  const schema = { type: 'object', properties: { city: { type: 'string' } } };
  const formatOf = (extra: Record<string, unknown>) => (
    read({ messages: QUESTION, ...extra }).request.options?.responseFormat
  );
  for (const format of [{ output_config: { format: { type: 'text' } } }, { output_format: { type: 'text' } }]) {
    assert.throws(() => formatOf(format), { status: 400, message: 'AI Wallet does not take the text output format' });
  }
  assert.equal(formatOf({ output_config: { format: null } }), undefined);
  assert.deepEqual(formatOf({ output_config: { format: { type: 'json_schema', schema } } }), { type: 'json', schema });
  assert.deepEqual(formatOf({ output_format: { type: 'json_schema', schema } }), { type: 'json', schema });
});

test('a tool result\'s text blocks reach the model a block to a line, as the SDK\'s own tool loop gives them', () => {
  const result = (block: Record<string, unknown>) => {
    const answer = { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'c1', ...block }] };
    return read({ messages: [...QUESTION, COVER_CALL, answer] }).request.messages.at(-1);
  };
  const blocks = [{ type: 'text', text: 'open orders: 42' }, { type: 'text', text: 'closed orders: 17' }];
  assert.deepEqual(result({ content: blocks }), {
    role: 'tool', toolCallId: 'c1', name: 'cover', content: 'open orders: 42\nclosed orders: 17',
  });
  assert.deepEqual(result({ content: blocks, is_error: true }), {
    role: 'tool', toolCallId: 'c1', name: 'cover', content: 'Tool error: open orders: 42\nclosed orders: 17',
  });
  assert.deepEqual(result({ content: [blocks[0], IMAGE, blocks[1]], is_error: true }), {
    role: 'tool', toolCallId: 'c1', name: 'cover',
    content: [
      { type: 'text', text: 'Tool error: open orders: 42\nclosed orders: 17' },
      { type: 'image', url: 'data:image/png;base64,iVBO' },
    ],
  });
});
