// Gemini Developer API caller (free tier).
// Used for one thing only: turning a natural-language request into the
// plan object defined in plan.js. Responses are requested as JSON and
// validated before use. Quota pressure (429) retries with exponential
// backoff and then gives up cleanly so the CLI can fall back to the
// deterministic parser.

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

const PROMPT = `You convert product experiment requests into JSON plans for a feature-flag tool.
Reply with ONLY a JSON object, no markdown, exactly this shape:
{
  "flagName": "kebab-case-name",
  "description": "one sentence",
  "variants": [{"name": "control", "percentage": 50}, {"name": "treatment", "percentage": 50}],
  "metricName": "kebab-case",
  "metricDescription": "one sentence",
  "audience": "who sees the experiment",
  "durationDays": 14
}
Rules: variant percentages must sum to 100; use 2 variants unless the request says otherwise;
durationDays null when unstated; flagName and metricName lower-kebab-case.
Request: `;

export class GeminiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'GeminiError';
    this.status = status;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function parseWithGemini(request, { apiKey, model, fetchImpl, maxRetries = 3 } = {}) {
  if (!apiKey) throw new GeminiError('GEMINI_API_KEY is not set', 0);
  const doFetch = fetchImpl || globalThis.fetch;
  const url = `${API_BASE}/models/${model}:generateContent`;
  const body = {
    contents: [{ parts: [{ text: PROMPT + JSON.stringify(String(request)) }] }],
    generationConfig: { temperature: 0.1, responseMimeType: 'application/json' },
  };

  let attempt = 0;
  for (;;) {
    const res = await doFetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(body),
    });
    const raw = await res.text();
    if (res.status === 429 && attempt < maxRetries) {
      attempt += 1;
      await sleep(1000 * 2 ** attempt);
      continue;
    }
    if (!res.ok) throw new GeminiError(`Gemini generateContent -> ${res.status}: ${raw.slice(0, 300)}`, res.status);
    let data;
    try { data = JSON.parse(raw); } catch { throw new GeminiError('Gemini returned non-JSON envelope', res.status); }
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new GeminiError('Gemini returned no text candidate', res.status);
    let plan;
    try { plan = JSON.parse(text); } catch { throw new GeminiError('Gemini candidate was not JSON: ' + text.slice(0, 200), res.status); }
    return plan;
  }
}
