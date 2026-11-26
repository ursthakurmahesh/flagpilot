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

  createFeature(projectId, { name, description = '', defaultEnabled = false, initialValue = 'control', type = 'FLAG' }) {
    return this.request('POST', `/projects/${projectId}/features/`, {
      name,
      description,
      default_enabled: defaultEnabled,
      initial_value: initialValue,
      type,
    });
  }

  // Multivariate options (experiment variants) ----------------------
  createMvOption(projectId, featureId, { stringValue, description = '', defaultPercentageAllocation = 0 }) {
    return this.request('POST', `/projects/${projectId}/features/${featureId}/mv-options/`, {
      type: 'unicode',
      string_value: stringValue,
      description,
      default_percentage_allocation: defaultPercentageAllocation,
    });
  }

  // Metrics (experimentation beta) -----------------------------------
  listMetrics(projectId) {
    return this.request('GET', `/projects/${projectId}/metrics/`);
  }

  createMetric(projectId, { name, description = '' }) {
    return this.request('POST', `/projects/${projectId}/metrics/`, { name, description });
  }

  // Experiments (experimentation beta; the MCP server cannot do this) -
  createExperiment(projectId, payload) {
    return this.request('POST', `/projects/${projectId}/experiments/`, payload);
  }
}
