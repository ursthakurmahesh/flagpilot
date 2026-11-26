// FlagPilot configuration.
// Every secret arrives through the environment; nothing is hard-coded
// and nothing is read from disk, so the tool runs the same on any machine.

export function loadConfig(env = process.env) {
  return {
    flagsmithApiUrl: (env.FLAGSMITH_API_URL || 'https://api.flagsmith.com/api/v1').replace(/\/+$/, ''),
    flagsmithApiKey: env.FLAGSMITH_API_KEY || '',
    flagsmithProjectId: env.FLAGSMITH_PROJECT_ID || '',

    geminiApiKey: env.GEMINI_API_KEY || '',
    geminiModel: env.FLAGPILOT_GEMINI_MODEL || 'gemini-4-hydrogen',
    noLlm: env.FLAGPILOT_NO_LLM === '1',

    envKey: env.FLAGSMITH_ENV_KEY || '',
    demoPort: Number(env.DEMO_PORT || 8080),
  };
}

// What must be present before the apply step can run.
export function missingForApply(config) {
  const missing = [];
  if (!config.flagsmithApiKey) missing.push('FLAGSMITH_API_KEY');
  if (!config.flagsmithProjectId) missing.push('FLAGSMITH_PROJECT_ID');
  if (!config.envKey) missing.push('FLAGSMITH_ENV_KEY'); // metric/experiment endpoints are environment-scoped
  return missing;
}

// Minimal .env loader (KEY=VALUE lines, # comments) so the tool works
// without any third-party dependency. Existing env vars win.
export function loadEnvFile(text, env = process.env) {
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    const value = line.slice(eq + 1).trim();
    if (!(key in env)) env[key] = value;
  }
  return env;
}
