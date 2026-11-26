// Deterministic natural-language parser. This is the offline fallback:
// it handles the shapes people actually use for experiment requests
// ("run a 50/50 experiment on X for Y, measure Z", "a/b test X",
// "roll out X to 20% of users") with no network calls at all.
//
// It never pretends to understand what it cannot: when nothing matches,
// it throws and the CLI tells the user to rephrase or use the LLM.

function toKebab(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'experiment';
}

function splitVariants(ratioText) {
  // "50/50" -> [50, 50]; "70/30" -> [70, 30]; "a/b" -> [50, 50]
  const m = ratioText.match(/(\d{1,3})\s*\/\s*(\d{1,3})/);
  if (m) return [Number(m[1]), Number(m[2])];
  return [50, 50];
}

export function parseWithRules(request) {
  const text = String(request || '').trim();
  if (!text) throw new Error('empty request');

  const lower = text.toLowerCase();

  // What is being tested: after "on"/"of"/"test"/"experiment on".
  let subject = null;
  const subjectMatch = lower.match(/(?:experiment on|test(?:ing)?|roll\s?out|try)\s+(.+?)(?:\s+for\s+|\s+to\s+|\s*,\s*|\s+measure\s+|$)/);
  if (subjectMatch) subject = subjectMatch[1].trim();

  // Audience: "for web users", "to 20% of mobile users".
  let audience = 'all users';
  const audMatch = lower.match(/(?:for|to(?:\s+\d+%\s+of)?)\s+((?:new|returning|web|mobile|ios|android|indian|paid|free|beta)[a-z ]*?users?)/);
  if (audMatch) audience = audMatch[1].trim();

  // Metric: after "measure" / "tracking" / "metric".
  let metric = null;
  const metricMatch = text.match(/(?:measure|track(?:ing)?|metric:?)\s+([a-z0-9 \-_]+?)(?:\s+for\s+|\s+over\s+|\s*$)/i);
  if (metricMatch) metric = metricMatch[1].trim();

  // Split ratio.
  const [a, b] = splitVariants(lower);

  // Duration: "for 14 days", "over 2 weeks".
  let durationDays = null;
  const durMatch = lower.match(/(?:for|over)\s+(\d+)\s+(day|days|week|weeks)/);
  if (durMatch) {
    durationDays = Number(durMatch[1]) * (durMatch[2].startsWith('week') ? 7 : 1);
  }

  if (!subject && !metric) {
    throw new Error('could not find a subject or metric - rephrase, e.g. "run a 50/50 experiment on the new checkout button for web users, measure click-through rate"');
  }

  const flagName = toKebab((subject || metric).replace(/^(the|a|an)\s+/, ''));
  return {
    flagName,
    description: `Experiment: ${subject || metric}` + (audience !== 'all users' ? ` for ${audience}` : ''),
    variants: [
      { name: 'control', percentage: a },
      { name: 'treatment', percentage: b },
    ],
    metricName: toKebab(metric || `${subject}-conversion`),
    metricDescription: metric ? `Measures ${metric}` : 'Primary conversion metric',
    audience,
    durationDays,
  };
}
