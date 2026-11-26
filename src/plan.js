// The experiment plan: a plain data object that both parsers (LLM and
// rule-based) produce, the renderer shows to a human, and the apply
// layer executes. Keeping it as data means every step is reviewable
// and testable without any API access.
//
// Shape:
// {
//   flagName: string,            // kebab-case Flagsmith feature name
//   description: string,
//   variants: [{ name, percentage }],   // percentages sum to 100
//   metricName: string,
//   metricDescription: string,
//   audience: string,            // free text, e.g. "web users"
//   durationDays: number | null, // null when the request did not say
// }

export function renderPlan(plan) {
  const lines = [];
  lines.push('Proposed Flagsmith experiment');
  lines.push('=============================');
  lines.push(`Flag:        ${plan.flagName}`);
  lines.push(`Description: ${plan.description}`);
  lines.push(`Audience:    ${plan.audience}`);
  lines.push('Variants:');
  for (const v of plan.variants) {
    lines.push(`  - ${v.name}: ${v.percentage}%`);
  }
  lines.push(`Metric:      ${plan.metricName} - ${plan.metricDescription}`);
  lines.push(`Duration:    ${plan.durationDays === null ? 'not specified' : plan.durationDays + ' days'}`);
  lines.push('');
  lines.push('Apply will create, in this order:');
  lines.push('  1. Feature flag with the variants above as multivariate options');
  lines.push('  2. Metric under the project');
  lines.push('  3. Experiment linking flag + metric (experimentation beta API)');
  return lines.join('\n');
}

export function validatePlan(plan) {
  const problems = [];
  if (!plan || typeof plan !== 'object') return ['plan is not an object'];
  if (!plan.flagName || !/^[a-z0-9][a-z0-9_-]*$/.test(plan.flagName)) {
    problems.push('flagName must be kebab/lower-case (letters, digits, _ or -)');
  }
  if (!Array.isArray(plan.variants) || plan.variants.length < 2) {
    problems.push('at least two variants are required');
  } else {
    const total = plan.variants.reduce((s, v) => s + Number(v.percentage || 0), 0);
    if (Math.abs(total - 100) > 0.001) problems.push(`variant percentages sum to ${total}, not 100`);
    for (const v of plan.variants) {
      if (!v.name) problems.push('every variant needs a name');
      if (!(Number(v.percentage) > 0)) problems.push(`variant ${v.name || '?'} has no positive percentage`);
    }
  }
  if (!plan.metricName) problems.push('metricName is required');
  return problems;
}
