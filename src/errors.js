/**
 * Base error class for all sqlcrud client errors.
 * All library errors extend this class for easy instanceof checking.
 */
export class SqlCrudError extends Error {
  /**
   * @param {string} message - The error message.
   * @param {object} [options] - Optional error details.
   * @param {number} [options.statusCode] - HTTP status code.
   * @param {string} [options.endpoint] - The API endpoint that failed.
   * @param {object} [options.details] - Additional error details from the server.
   */
  constructor(message, options = {}) {
    super(message);
    this.name = 'SqlCrudError';
    this.statusCode = options.statusCode;
    this.endpoint = options.endpoint;
    this.details = options.details;
  }
}

/**
 * Thrown when the server returns a 401 Unauthorized response.
 */
export class SqlCrudAuthError extends SqlCrudError {
  /**
   * @param {string} endpoint - The API endpoint that failed.
   * @param {object} [details] - Server error details.
   */
  constructor(endpoint, details) {
    super(`Authentication failed for ${endpoint}`, { statusCode: 401, endpoint, details });
    this.name = 'SqlCrudAuthError';
  }
}

/**
 * Thrown when the server returns a 404 Not Found response.
 */
export class SqlCrudNotFoundError extends SqlCrudError {
  /**
   * @param {string} model - The model name that was not found.
   * @param {string} endpoint - The API endpoint that failed.
   */
  constructor(model, endpoint) {
    super(`Model "${model}" not found at ${endpoint}`, { statusCode: 404, endpoint });
    this.name = 'SqlCrudNotFoundError';
  }
}

/**
 * Thrown when client-side validation fails (invalid schema, bad identifier, etc.).
 */
export class SqlCrudValidationError extends SqlCrudError {
  /**
   * @param {string} message - The validation error message.
   * @param {object} [details] - Additional validation details.
   */
  constructor(message, details) {
    super(`Validation error: ${message}`, { statusCode: 400, details });
    this.name = 'SqlCrudValidationError';
  }
}

/**
 * Thrown when the server returns a 5xx error response.
 */
export class SqlCrudServerError extends SqlCrudError {
  /**
   * @param {string} endpoint - The API endpoint that failed.
   * @param {number} statusCode - The HTTP 5xx status code.
   * @param {object} [details] - Server error details.
   */
  constructor(endpoint, statusCode, details) {
    super(`Server error (${statusCode}) at ${endpoint}`, { statusCode, endpoint, details });
    this.name = 'SqlCrudServerError';
  }
}
