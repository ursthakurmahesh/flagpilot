// Flagsmith Management API client (REST).
// Docs: https://docs.flagsmith.com/clients/rest
// Auth: organisation API key sent as "Authorization: Api-Key <key>".
//
// The client keeps no state and validates nothing it does not need to:
// the server is the source of truth for field shapes, and any rejection
// comes back as a FlagsmithApiError carrying the server's own message
// so the CLI can show it verbatim.

export class FlagsmithApiError extends Error {
  constructor(message, status, body) {
    super(message);
    this.name = 'FlagsmithApiError';
    this.status = status;
    this.body = body;
  }
}

export class FlagsmithClient {
  constructor({ apiUrl, apiKey, fetchImpl } = {}) {
    if (!apiUrl) throw new Error('FlagsmithClient: apiUrl is required');
    this.apiUrl = apiUrl;
    this.apiKey = apiKey || '';
    this.fetch = fetchImpl || globalThis.fetch;
    if (!this.fetch) throw new Error('FlagsmithClient: no fetch implementation (Node 22+ required)');
  }

  async request(method, path, body) {
    const response = await this.fetch(`${this.apiUrl}${path}`, {
      method,
      headers: {
        Authorization: `Api-Key ${this.apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const raw = await response.text();
    let data = null;
    if (raw) {
      try { data = JSON.parse(raw); } catch { data = raw; }
    }
    if (!response.ok) {
      const detail = data && typeof data === 'object'
        ? (data.detail || JSON.stringify(data))
        : String(data || response.statusText);
      throw new FlagsmithApiError(
        `Flagsmith ${method} ${path} -> ${response.status}: ${detail}`,
        response.status,
        data,
      );
    }
    return data;
  }

  // Flags (features) ------------------------------------------------
  listFeatures(projectId) {
    return this.request('GET', `/projects/${projectId}/features/`);
  }

  createFeature(projectId, { name, description = '', defaultEnabled = false, initialValue = 'control', type } = {}) {
    const payload = {
      name,
      description,
      default_enabled: defaultEnabled,
      initial_value: initialValue,
    };
    if (type) payload.type = type; // omitted unless asked: the API's valid choices vary by version
    return this.request('POST', `/projects/${projectId}/features/`, payload);
  }

  // Multivariate options (experiment variants) ----------------------
  createMvOption(projectId, featureId, { stringValue, description = '', defaultPercentageAllocation = 0 }) {
    return this.request('POST', `/projects/${projectId}/features/${featureId}/mv-options/`, {
      type: 'unicode',
      feature: featureId,
      string_value: stringValue,
      description,
      default_percentage_allocation: defaultPercentageAllocation,
    });
  }

  // Metrics (experimentation beta) -----------------------------------
  // Experimentation endpoints are environment-scoped: the environment
  // API key goes in the path, the organisation key stays in the header.
  // Shapes verified against the Flagsmith OpenAPI schema
  // ({apiUrl}/swagger.json): Metric needs name + definition; the
  // aggregation enum is count/sum/mean/occurrence, direction up/down/
  // informational.
  // The definition object is versioned; v1 is { version: 1, event: "<event name>" }.
  listMetrics(envKey) {
    return this.request('GET', `/environments/${envKey}/metrics/`);
  }

  createMetric(envKey, { name, description = '', event, aggregation = 'occurrence', direction = 'up' }) {
    return this.request('POST', `/environments/${envKey}/experiment-metrics/`, {
      name,
      description,
      aggregation,
      direction,
      definition: { version: 1, event: event || name },
    });
  }

  // Experiments (beta; the MCP server cannot do this) ------------------
  // Experiment needs feature + name + hypothesis; metrics are linked as
  // [{ metric: <metric id>, expected_direction: increase|decrease|... }].
  createExperiment(envKey, { feature, name, hypothesis, metricId, expectedDirection = 'increase', rollout }) {
    const payload = { feature, name, hypothesis };
    if (metricId) payload.metrics = [{ metric: metricId, expected_direction: expectedDirection }];
    if (rollout) payload.experiment_rollout = rollout;
    return this.request('POST', `/environments/${envKey}/experiments/`, payload);
  }

  getExperimentResults(envKey, experimentId) {
    return this.request('GET', `/environments/${envKey}/experiments/${experimentId}/results/`);
  }
}
