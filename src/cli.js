#!/usr/bin/env node
// FlagPilot CLI.
//   node src/cli.js "run a 50/50 experiment on the new checkout button for web users, measure click-through rate"
//   node src/cli.js --dry-run "<request>"   (plan + preview only, nothing applied)
//
// Flow: parse (Gemini free tier when a key is set, otherwise the built-in
// rule parser) -> show the plan -> explicit yes -> apply through the
// Flagsmith Management API. Nothing is written to Flagsmith before the
// human approves, and .env secrets never leave the machine.

import { readFileSync, existsSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { loadConfig, loadEnvFile, missingForApply } from './config.js';
import { FlagsmithClient, FlagsmithApiError } from './flagsmith.js';
import { renderPlan, validatePlan } from './plan.js';
import { parseWithRules } from './parse-rules.js';
import { parseWithGemini, GeminiError } from './gemini.js';

if (existsSync('.env')) {
  loadEnvFile(readFileSync('.env', 'utf8'));
}

const config = loadConfig();
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const request = args.filter((a) => !a.startsWith('--')).join(' ').trim();

if (!request) {
  console.log('Usage: node src/cli.js [--dry-run] "<plain-language experiment request>"');
  console.log('Example: node src/cli.js "run a 50/50 experiment on the new checkout button for web users, measure click-through rate"');
  process.exit(1);
}

async function buildPlan(text) {
  if (!config.noLlm && config.geminiApiKey) {
    try {
      const plan = await parseWithGemini(text, { apiKey: config.geminiApiKey, model: config.geminiModel });
      return { plan, source: `gemini (${config.geminiModel})` };
    } catch (err) {
      if (err instanceof GeminiError) {
        console.log(`Gemini unavailable (${err.message}); falling back to the built-in rule parser.`);
      } else {
        throw err;
      }
    }
  }
  return { plan: parseWithRules(text), source: 'built-in rule parser' };
}

async function applyPlan(plan) {
  const missing = missingForApply(config);
  if (missing.length) {
    console.error(`Cannot apply: set ${missing.join(' and ')} in .env first.`);
    process.exit(2);
  }
  const client = new FlagsmithClient({ apiUrl: config.flagsmithApiUrl, apiKey: config.flagsmithApiKey });
  const pid = config.flagsmithProjectId;

  console.log('Creating flag...');
  const flag = await client.createFeature(pid, {
    name: plan.flagName,
    description: plan.description,
    defaultEnabled: true,
    initialValue: plan.variants[0].name,
  });

  console.log('Adding variants...');
  const mvOptions = [];
  for (const v of plan.variants) {
    const opt = await client.createMvOption(pid, flag.id, {
      stringValue: v.name,
      description: `${v.percentage}% allocation`,
      defaultPercentageAllocation: v.percentage,
    });
    mvOptions.push({ id: opt.id, percentage: v.percentage });
  }

  console.log('Creating metric...');
  const metric = await client.createMetric(config.envKey, {
    name: plan.metricName,
    description: plan.metricDescription,
  });

  console.log('Creating experiment (beta API)...');
  const experiment = await client.createExperiment(config.envKey, {
    feature: flag.id,
    name: plan.flagName,
    hypothesis: plan.description,
    metricId: metric.id,
    rollout: {
      enabled: true,
      rollout_percentage: 100,
      feature_state_value: { type: 'string', value: plan.variants[0].name },
      multivariate_feature_state_values: mvOptions.map((o) => ({
        multivariate_feature_option: o.id,
        percentage_allocation: o.percentage,
      })),
    },
  });

  return { flag, metric, experiment };
}

async function main() {
  const { plan, source } = await buildPlan(request);
  console.log(`Parsed with: ${source}\n`);

  const problems = validatePlan(plan);
  if (problems.length) {
    console.error('The parsed plan is not valid:');
    for (const p of problems) console.error(`  - ${p}`);
    console.error('Rephrase the request and try again.');
    process.exit(1);
  }

  console.log(renderPlan(plan));
  if (dryRun) {
    console.log('\n--dry-run: stopping before apply. Nothing was written to Flagsmith.');
    return;
  }

  const rl = createInterface({ input, output });
  const answer = await rl.question('\nApply this plan to Flagsmith? Type yes to continue: ');
  rl.close();
  if (answer.trim().toLowerCase() !== 'yes') {
    console.log('Not approved. Nothing was written to Flagsmith.');
    return;
  }

  try {
    const result = await applyPlan(plan);
    console.log('\nApplied.');
    console.log(`  Flag #${result.flag.id}: ${result.flag.name}`);
    console.log(`  Metric #${result.metric.id}: ${result.metric.name}`);
    console.log(`  Experiment #${result.experiment.id ?? '(id not returned)'}`);
    console.log('\nNext: run the demo app (npm run demo) to evaluate the flag and emit metric events.');
  } catch (err) {
    if (err instanceof FlagsmithApiError) {
      console.error(`\nFlagsmith rejected the apply step:\n${err.message}`);
      console.error('Fix the flagged field (or project permissions) and re-run; already-created objects are listed above where shown.');
      process.exit(3);
    }
    throw err;
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
