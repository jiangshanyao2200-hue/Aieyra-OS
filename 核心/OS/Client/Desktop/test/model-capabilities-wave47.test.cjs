'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const caps = require('../src/model-capabilities.cjs');
const descriptors = require('../src/parameter-descriptors.cjs');
const known = require('../src/known-models.cjs');
const mediaParams = require('../src/media-parameters.cjs');

test('model-capabilities apply matches Go generic semantics for google_generate and anthropic_messages', () => {
  // Google: reasoning_enabled=false must override reasoning_budget (parity with API/parameters/generic.go)
  const gBody = caps.apply({
    adapter: 'openai',
    api_protocol: 'google_generate',
    base_url: 'https://relay.example.test/v1',
    model: 'custom-gemini',
    model_options: { reasoning_enabled: false, reasoning_budget: 4096 },
  }, {});
  assert.deepEqual(gBody.generationConfig.thinkingConfig, { includeThoughts: false, thinkingBudget: 0 });

  // Anthropic: reasoning_enabled=false overrides reasoning_effort and reasoning_budget
  const aDisabled = caps.apply({
    adapter: 'openai',
    api_protocol: 'anthropic_messages',
    base_url: 'https://relay.example.test/v1',
    model: 'custom-claude',
    model_options: { reasoning_enabled: false, reasoning_effort: 'high', reasoning_budget: 4096 },
  }, {});
  assert.deepEqual(aDisabled, { thinking: { type: 'disabled' } });

  // Anthropic: reasoning_effort='none' disables thinking without leaking output_config
  const aNone = caps.apply({
    adapter: 'openai',
    api_protocol: 'anthropic_messages',
    base_url: 'https://relay.example.test/v1',
    model: 'custom-claude',
    model_options: { reasoning_effort: 'none' },
  }, {});
  assert.deepEqual(aNone, { thinking: { type: 'disabled' } });

  // Anthropic: explicit reasoning_budget=0 still uses enabled+budget_tokens=0 (not skipped as falsy)
  const aZero = caps.apply({
    adapter: 'openai',
    api_protocol: 'anthropic_messages',
    base_url: 'https://relay.example.test/v1',
    model: 'custom-claude',
    model_options: { reasoning_budget: 0 },
  }, {});
  assert.deepEqual(aZero, { thinking: { type: 'enabled', budget_tokens: 0 } });

  // Malformed/empty base_url must not crash applyBasic
  const noUrl = caps.apply({
    adapter: 'openai',
    api_protocol: 'chat_completions',
    base_url: '',
    model: 'custom-model',
    model_options: { reasoning_effort: 'low' },
  }, {});
  assert.equal(noUrl.reasoning_effort, 'low');
});

test('parameter-descriptors rejects case-variant reserved/protected paths and skips invalid values on apply', () => {
  for (const wire_path of [
    ['Authorization'],
    ['API_KEY'],
    ['Model'],
    ['Headers'],
    ['SystemInstruction'],
    ['SafetySettings'],
    ['Reasoning', 'Effort'],
    ['GenerationConfig', 'MaxOutputTokens'],
    ['Text', 'Format'],
  ]) {
    assert.throws(
      () => descriptors.validate({ key: 'custom_opt', type: 'boolean', wire_path, source: 'fixture docs' }),
      /不可覆盖|无效/,
      `accepted reserved path ${wire_path.join('.')}`,
    );
  }
  // Valid custom nested path succeeds
  const validSpec = descriptors.validate({
    key: 'depth',
    type: 'integer',
    min: 0,
    max: 3,
    wire_path: ['reasoning', 'depth'],
    source: 'fixture docs',
  });
  assert.deepEqual(validSpec.wire_path, ['reasoning', 'depth']);

  // apply() must not emit out-of-range values into wire body
  const out = descriptors.apply({
    active_profile: 'p1',
    api_profiles: [{ id: 'p1', provider: 'custom', model: 'm1', api_protocol: 'chat_completions', parameter_specs: [validSpec] }],
    model_options: { depth: 999 },
  }, {});
  assert.equal(out.reasoning, undefined);
});

test('known-models prefersResponses checks exact hostname api.openai.com instead of substring', () => {
  // Relay path containing "api.openai.com" with non-GPT model must stay chat_completions
  assert.equal(known.protocolFor({ provider: 'custom', base_url: 'https://relay.example.test/api.openai.com/v1' }, 'qwen-max'), 'chat_completions');
  assert.equal(known.protocolFor({ provider: 'custom', base_url: 'https://api.openai.com.evil.test/v1' }, 'qwen-max'), 'chat_completions');
  // Real official OpenAI host defaults to responses
  assert.equal(known.protocolFor({ provider: 'custom', base_url: 'https://api.openai.com/v1' }, 'qwen-max'), 'responses');
});

test('media-parameters rejects unknown or prototype-key media kinds', () => {
  for (const kind of ['toString', 'constructor', '__proto__', 'audio']) {
    assert.throws(() => mediaParams.projection({}, kind), /不支持的媒体参数类型/);
  }
  const ok = mediaParams.projection({ media_parameters: { image: { values: { size: '1024x1024' } } } }, 'image');
  assert.equal(ok.parameters.find(p => p.key === 'size').value, '1024x1024');
});
