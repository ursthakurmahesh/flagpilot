import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseWithRules } from '../src/parse-rules.js';

test('parses the canonical 50/50 request', () => {
  const plan = parseWithRules('Run a 50/50 experiment on the new checkout button color for web users, measure click-through rate');
  assert.equal(plan.flagName, 'new-checkout-button-color');
  assert.deepEqual(plan.variants.map((v) => v.percentage), [50, 50]);
  assert.equal(plan.metricName, 'click-through-rate');
  assert.equal(plan.audience, 'web users');
  assert.equal(plan.durationDays, null);
});

test('parses an explicit uneven split and duration', () => {
  const plan = parseWithRules('run a 70/30 experiment on the new pricing page for mobile users, measure signups over 2 weeks');
  assert.deepEqual(plan.variants.map((v) => v.percentage), [70, 30]);
  assert.equal(plan.durationDays, 14);
  assert.equal(plan.audience, 'mobile users');
});

test('parses a/b shorthand as 50/50', () => {
  const plan = parseWithRules('a/b test the onboarding flow, measure activation rate for 10 days');
  assert.deepEqual(plan.variants.map((v) => v.percentage), [50, 50]);
  assert.equal(plan.durationDays, 10);
});

test('throws with guidance when nothing matches', () => {
  assert.throws(() => parseWithRules('hello there'), /rephrase/);
});
