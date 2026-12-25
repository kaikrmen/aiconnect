// The visitor rate limit of the MCP route: 60 requests a minute by default, a window that ends on its
// last millisecond, one count per IPv4 address and per IPv6 /64, a bounded number of addresses, and the
// 429 answer with Retry-After. Each case uses its own limiter and a fixed clock.

import assert from 'node:assert/strict';
import test from 'node:test';
import { createRateLimit, tooManyRequests, visitorAddress } from './rateLimit.mjs';

const START = 1_000_000;

test('the default limit allows 60 requests and refuses the 61st', () => {
  const take = createRateLimit();
  for (let sent = 0; sent < 60; sent += 1) {
    assert.equal(take('203.0.113.10', START).ok, true);
  }
  assert.equal(take('203.0.113.10', START).ok, false);
});

test('the same address is allowed again once the window has ended', () => {
  const take = createRateLimit({ limit: 2, windowMs: 60_000 });
  assert.equal(take('203.0.113.10', START).ok, true);
  assert.equal(take('203.0.113.10', START).ok, true);
  assert.equal(take('203.0.113.10', START).ok, false);
  assert.equal(take('203.0.113.10', START + 60_000).ok, true);
});

test('the window still holds on its last millisecond and opens at its end', () => {
  const take = createRateLimit({ limit: 1, windowMs: 60_000 });
  assert.equal(take('203.0.113.10', START).ok, true);
  assert.equal(take('203.0.113.10', START + 59_999).ok, false);
  assert.equal(take('203.0.113.10', START + 60_000).ok, true);
});

test('two IPv4 addresses keep independent counts', () => {
  const take = createRateLimit({ limit: 1 });
  assert.equal(take('203.0.113.10', START).ok, true);
  assert.equal(take('203.0.113.10', START).ok, false);
  assert.equal(take('203.0.113.11', START).ok, true);
});

test('equivalent writings of one IPv6 /64 share a count', () => {
  const take = createRateLimit({ limit: 1 });
  assert.equal(take('2001:db8:1:2::1', START).ok, true);
  assert.equal(take('2001:0db8:0001:0002:ffff::abcd', START).ok, false);
});

test('two IPv6 /64 networks keep independent counts', () => {
  const take = createRateLimit({ limit: 1 });
  assert.equal(take('2001:db8:1:2::1', START).ok, true);
  assert.equal(take('2001:db8:1:2::1', START).ok, false);
  assert.equal(take('2001:db8:1:3::1', START).ok, true);
});

test('an IPv4-mapped IPv6 address counts as the IPv4 address it holds', () => {
  const take = createRateLimit({ limit: 1 });
  assert.equal(take('192.0.2.10', START).ok, true);
  assert.equal(take('::ffff:192.0.2.10', START).ok, false);
  assert.equal(take('::FFFF:192.0.2.10', START).ok, false);
});

test('a new address is refused while every tracked place is taken, and a known address still counts', () => {
  const take = createRateLimit({ limit: 2, maxAddresses: 2 });
  assert.equal(take('203.0.113.10', START).ok, true);
  assert.equal(take('203.0.113.11', START).ok, true);
  assert.equal(take('203.0.113.12', START).ok, false);
  assert.equal(take('203.0.113.10', START).ok, true);
});

test('ended windows free a place, so a new address is admitted after cleanup', () => {
  const take = createRateLimit({ limit: 1, windowMs: 60_000, maxAddresses: 2 });
  assert.equal(take('203.0.113.10', START).ok, true);
  assert.equal(take('203.0.113.11', START).ok, true);
  assert.equal(take('203.0.113.12', START).ok, false);
  assert.equal(take('203.0.113.12', START + 60_000).ok, true);
});

test('Retry-After is the seconds left in the window, rounded up', () => {
  const take = createRateLimit({ limit: 1, windowMs: 60_000 });
  take('203.0.113.10', START);
  assert.equal(take('203.0.113.10', START).retryAfterSeconds, 60);
  assert.equal(take('203.0.113.10', START + 1_500).retryAfterSeconds, 59);
  assert.equal(take('203.0.113.10', START + 59_999).retryAfterSeconds, 1);
});

test('the visitor address comes from the trusted header, trimmed, or unknown', () => {
  assert.equal(visitorAddress(new Headers({ 'x-real-ip': '  203.0.113.10  ' })), '203.0.113.10');
  assert.equal(
    visitorAddress(new Headers({ 'cf-connecting-ip': '198.51.100.20' }), 'cf-connecting-ip'),
    '198.51.100.20',
  );
  assert.equal(visitorAddress(new Headers()), 'unknown');
  assert.equal(visitorAddress(new Headers({ 'x-real-ip': '   ' })), 'unknown');
  assert.equal(visitorAddress(new Headers({ 'x-forwarded-for': '203.0.113.10' })), 'unknown');
});

test('too many requests answers 429 with a JSON-RPC error and Retry-After', async () => {
  const response = tooManyRequests(12);
  assert.equal(response.status, 429);
  assert.equal(response.headers.get('Retry-After'), '12');
  assert.deepEqual(await response.json(), {
    jsonrpc: '2.0',
    id: null,
    error: { code: -32000, message: 'Too many requests, retry later.' },
  });
});
