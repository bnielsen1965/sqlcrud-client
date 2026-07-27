import { coerceBooleans, buildQueryString } from './utils.js';
import {
  SqlCrudError,
  SqlCrudAuthError,
  SqlCrudNotFoundError,
  SqlCrudServerError,
} from './errors.js';

/**
 * HTTP client for the sqlcrud REST API.
 * Works in browsers and Node.js (native fetch).
 *
 * @example
 * import { SqlCrudClient } from 'sqlcrud-client';
 *
 * const client = new SqlCrudClient({
 *   baseUrl: 'http://localhost:3123',
 *   username: 'admin',
 *   password: 'password',
 * });
 *
 * await client.setSchema('users', { name: { type: 'string', primary: true } });
 * await client.createRecord('users', { name: 'Alice', active: true });
 */
export class SqlCrudClient {
  /**
   * @param {object} config - Client configuration.
   * @param {string} config.baseUrl - The base URL of the sqlcrud server (e.g. 'http://localhost:3123').
   * @param {string} [config.username] - Username for Basic Auth.
   * @param {string} [config.password] - Password for Basic Auth.
   * @param {object} [config.headers] - Additional headers to send with every request.
   */
  constructor(config) {
    if (!config?.baseUrl) {
      throw new TypeError('SqlCrudClient requires a baseUrl');
    }

    /** @readonly */
    this.baseUrl = config.baseUrl.replace(/\/+$/, '');

    /** @readonly */
    this.authHeader =
      config.username && config.password
        ? `Basic ${btoa(`${config.username}:${config.password}`)}`
        : null;

    /** @readonly */
    this.extraHeaders = config.headers ?? {};
  }

  // ─────────────────────────────────────────────
  // Schema Management
  // ─────────────────────────────────────────────

  /**
   * List all table names in the database.
   * @returns {Promise<string[]>} Array of table names.
   */
  async listTables() {
    return this._request('GET', '/api/tables');
  }

  /**
   * List all registered models with their schemas.
   * @returns {Promise<Array<{model: string, schema: string}>>} Array of model info objects.
   */
  async listModels() {
    return this._request('GET', '/api/models');
  }

  /**
   * Get the schema definition for a model.
   * @param {string} model - The model name.
   * @returns {Promise<object>} The schema definition object.
   * @throws {SqlCrudNotFoundError} If the model does not exist.
   */
  async getSchema(model) {
    return this._request('GET', `/api/schema/${model}`);
  }

  /**
   * Create or update a schema. Creates the underlying SQLite table if new.
   * @param {string} model - The model name.
   * @param {object} schema - The schema definition object.
   */
  async setSchema(model, schema) {
    await this._request('POST', `/api/schema/${model}`, { body: schema });
  }

  /**
   * Delete a schema and drop its table.
   * @param {string} model - The model name.
   */
  async deleteSchema(model) {
    await this._request('DELETE', `/api/schema/${model}`);
  }

  // ─────────────────────────────────────────────
  // Record Operations
  // ─────────────────────────────────────────────

  /**
   * Query records matching field criteria (AND-combined).
   * @param {string} model - The model name.
   * @param {object} [params] - Field name → value pairs for WHERE clause.
   * @returns {Promise<object[]>} Array of matching record objects.
   */
  async queryRecords(model, params) {
    const qs = buildQueryString(params ?? {});
    return this._request('GET', `/api/record/${model}${qs}`);
  }

  /**
   * Create a new record. Boolean values are coerced to 0/1 automatically.
   * @param {string} model - The model name.
   * @param {object} data - The record data.
   * @returns {Promise<object>} The created record as persisted (includes rowid).
   */
  async createRecord(model, data) {
    return this._request('POST', `/api/record/${model}`, {
      body: coerceBooleans(data),
    });
  }

  /**
   * Update a single record. Criteria must match exactly one row.
   * @param {string} model - The model name.
   * @param {object} criteria - Field name → value pairs to identify the target record.
   * @param {object} data - The updated field values.
   * @returns {Promise<{before: object, after: object}>} The record before and after the update.
   */
  async updateRecord(model, criteria, data) {
    const qs = buildQueryString(criteria);
    return this._request('PUT', `/api/record/${model}${qs}`, {
      body: coerceBooleans(data),
    });
  }

  /**
   * Delete records matching field criteria (deletes all matches).
   * @param {string} model - The model name.
   * @param {object} criteria - Field name → value pairs for WHERE clause.
   */
  async deleteRecord(model, criteria) {
    const qs = buildQueryString(criteria);
    await this._request('DELETE', `/api/record/${model}${qs}`);
  }

  // ─────────────────────────────────────────────
  // Search & Count
  // ─────────────────────────────────────────────

  /**
   * Search records with filtering and pagination.
   * @param {string} model - The model name.
   * @param {object} [options] - Search options.
   * @param {object} [options.filter] - Field name → value pairs for WHERE clause (AND-combined).
   * @param {number} [options.page] - Page number (1-based).
   * @param {number} [options.limit] - Maximum records per page.
   * @returns {Promise<{records: object[], totalCount: number, page: number, limit: number}>}
   *          Search results with pagination metadata.
   */
  async searchRecords(model, options) {
    const { filter, page, limit } = options ?? {};
    return this._request('POST', `/api/search/${model}`, {
      body: { filter, page, limit },
    });
  }

  /**
   * Count records matching field criteria.
   * @param {string} model - The model name.
   * @param {object} [params] - Field name → value pairs for WHERE clause.
   * @returns {Promise<{count: number}>} Object containing the matching record count.
   */
  async countRecords(model, params) {
    const qs = buildQueryString(params ?? {});
    return this._request('GET', `/api/record/${model}/count${qs}`);
  }

  // ─────────────────────────────────────────────
  // Internal Helpers
  // ─────────────────────────────────────────────

  /**
   * Build request headers for a given method and body presence.
   * @param {string} method - HTTP method.
   * @param {boolean} hasBody - Whether the request has a body.
   * @returns {object} Headers object.
   * @private
   */
  _buildHeaders(method, hasBody) {
    const headers = {
      Accept: 'application/json',
      ...this.extraHeaders,
    };
    if (this.authHeader) {
      headers['Authorization'] = this.authHeader;
    }
    if (hasBody) {
      headers['Content-Type'] = 'application/json';
    }
    return headers;
  }

  /**
   * Execute an HTTP request and handle responses/errors.
   * @param {string} method - HTTP method.
   * @param {string} path - API path (relative to baseUrl).
   * @param {object} [options] - Request options.
   * @param {object} [options.body] - Request body (will be JSON-stringified).
   * @returns {Promise<any>} Parsed JSON response body.
   * @throws {SqlCrudError} On HTTP errors.
   * @private
   */
  async _request(method, path, options = {}) {
    const url = `${this.baseUrl}${path}`;
    const hasBody = options.body !== undefined;
    const headers = this._buildHeaders(method, hasBody);

    const response = await fetch(url, {
      method,
      headers,
      body: hasBody ? JSON.stringify(options.body) : undefined,
    });

    const body = await response.json();

    if (!response.ok) {
      const errorDetails = typeof body === 'object' && body !== null ? body : undefined;

      if (response.status === 401) {
        throw new SqlCrudAuthError(path, errorDetails);
      }
      if (response.status === 404) {
        const model = decodeURIComponent(path.split('/').pop() ?? path);
        throw new SqlCrudNotFoundError(model, path);
      }
      if (response.status >= 500) {
        throw new SqlCrudServerError(path, response.status, errorDetails);
      }

      // Other errors (400, etc.)
      const message =
        typeof body === 'object' && body?.error ? body.error : `HTTP ${response.status}`;
      throw new SqlCrudError(message, {
        statusCode: response.status,
        endpoint: path,
        details: errorDetails,
      });
    }

    return body;
  }
}
