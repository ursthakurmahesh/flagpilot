import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderPlan, validatePlan } from '../src/plan.js';

const good = {
  flagName: 'new-checkout-button',
  description: 'Experiment: new checkout button for web users',
  variants: [
    { name: 'control', percentage: 50 },
    { name: 'treatment', percentage: 50 },
  ],
  metricName: 'click-through-rate',
  metricDescription: 'Measures click-through rate',
  audience: 'web users',
  durationDays: 14,
};

test('validatePlan accepts a complete plan', () => {
  assert.deepEqual(validatePlan(good), []);
});

test('validatePlan rejects percentages that do not sum to 100', () => {
  const bad = structuredClone(good);
  bad.variants[1].percentage = 40;
  assert.ok(validatePlan(bad).some((p) => p.includes('not 100')));
});

test('validatePlan rejects a single variant', () => {
  const bad = structuredClone(good);
  bad.variants = [{ name: 'control', percentage: 100 }];
  assert.ok(validatePlan(bad).some((p) => p.includes('two variants')));
});

test('validatePlan rejects bad flag names', () => {
  const bad = structuredClone(good);
  bad.flagName = 'New Checkout Button!';
  assert.ok(validatePlan(bad).some((p) => p.includes('flagName')));
});

test('renderPlan shows the key facts a reviewer needs', () => {
  const out = renderPlan(good);
  assert.match(out, /new-checkout-button/);
  assert.match(out, /control: 50%/);
  assert.match(out, /treatment: 50%/);
  assert.match(out, /click-through-rate/);
  assert.match(out, /14 days/);
  assert.match(out, /web users/);
});

test('renderPlan handles an unstated duration honestly', () => {
  const p = structuredClone(good);
  p.durationDays = null;
  assert.match(renderPlan(p), /not specified/);
});
