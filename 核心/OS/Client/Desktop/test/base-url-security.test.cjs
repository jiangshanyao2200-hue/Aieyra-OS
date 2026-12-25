'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const spec = require('../src/spec.cjs');
const { baseURL, isLoopbackURL } = require('../src/provider-url.cjs');

function openaiSettings(base_url, extra = {}) {
  return {
    ...spec.defaults(),
    adapter: 'openai',
    model: 'gpt-test',
    model_context_window: 16384,
    api_key: 'sk-test-secret',
    base_url,
    ...extra,
  };
}

test('spec.validate rejects plaintext HTTP userinfo bypass, credentials, query/fragment, and backslash differentials', () => {
  const bypasses = [
    'http://localhost:1@attacker.example/v1',
    'http://127.0.0.1:80@attacker.example/v1',
    'http://[::1]:80@attacker.example/v1',
    'http://@attacker.example/v1',
    'http://user:pass@localhost:8080/v1',
    'https://user:pass@api.example.com/v1',
    'https://@api.example.com/v1',
    'http://localhost\\@attacker.example/v1',
    'http://localhost:8080/v1?x=1',
    'http://localhost:8080/v1#frag',
    'https://api.example.com/v1?token=1',
    'https://api.example.com/v1#frag',
    'http://attacker.example/v1',
    'http://localhost.attacker.example/v1',
    'http://127.0.0.2:8080/v1',
    'http://0.0.0.0:8080/v1',
    'http:localhost',
  ];
  for (const url of bypasses) {
    const errs = spec.validate(openaiSettings(url));
    assert.ok(errs.length > 0, `expected spec.validate to reject ${url}, got []`);
    assert.throws(() => baseURL(url), `expected baseURL to reject ${url}`);
  }
});

test('spec.validate and provider-url accept IPv6 [::1], IPv4 127.0.0.1, localhost HTTP loopback and valid HTTPS endpoints', () => {
  const allowed = [
    'http://localhost/v1',
    'http://localhost:11434/v1',
    'http://LOCALHOST:8080/v1',
    'http://127.0.0.1:8080/v1',
    'http://[::1]/v1',
    'http://[::1]:8080/v1',
    'https://api.deepseek.com',
    'https://api.example.com/v1/@org',
    'https://[::1]:8443/v1',
  ];
  for (const url of allowed) {
    const errs = spec.validate(openaiSettings(url));
    assert.deepEqual(errs, [], `expected spec.validate to accept ${url}, got ${JSON.stringify(errs)}`);
    assert.ok(baseURL(url).length > 0, `expected baseURL to accept ${url}`);
  }
});

test('isLoopbackURL rejects userinfo, query/fragment, backslash and remote hosts while accepting IPv6 [::1]', () => {
  assert.equal(isLoopbackURL('http://localhost:8080/v1'), true);
  assert.equal(isLoopbackURL('http://127.0.0.1:11434/v1'), true);
  assert.equal(isLoopbackURL('http://[::1]:8080/v1'), true);
  assert.equal(isLoopbackURL('https://[::1]:8443/v1'), true);

  for (const bad of [
    'http://localhost:1@attacker.example/v1',
    'http://user:pass@localhost:8080/v1',
    'http://@localhost:8080/v1',
    'http://localhost\\@attacker.example/v1',
    'http://localhost:8080/v1?x=1',
    'http://localhost:8080/v1#frag',
    'http://attacker.example/v1',
  ]) {
    assert.equal(isLoopbackURL(bad), false, `expected isLoopbackURL(${bad}) === false`);
  }
});
