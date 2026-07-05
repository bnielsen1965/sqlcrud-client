import { SqlCrudValidationError } from './errors.js';

/**
 * Valid schema field types.
 * @readonly
 * @type {readonly ['string', 'integer', 'float', 'boolean', 'json', 'datetime', 'time']}
 */
export const FIELD_TYPES = ['string', 'integer', 'float', 'boolean', 'json', 'datetime', 'time'];

/**
 * Field names reserved by sqlcrud (cannot be used in user schemas).
 * @readonly
 * @type {readonly ['model', 'schema']}
 */
export const RESERVED_FIELD_NAMES = ['model', 'schema'];

/**
 * Pattern for valid SQL identifiers (model and field names).
 * @readonly
 * @type {RegExp}
 */
export const IDENTIFIER_PATTERN = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

/**
 * Validates that a name matches SQL identifier conventions.
 * @param {string} name - The name to validate.
 * @param {string} [label='Identifier'] - Human-readable label for error messages.
 * @throws {SqlCrudValidationError}
 */
export function validateIdentifier(name, label = 'Identifier') {
  if (typeof name !== 'string' || !IDENTIFIER_PATTERN.test(name)) {
    throw new SqlCrudValidationError(
      `${label} "${name}" must match ${IDENTIFIER_PATTERN.source}`
    );
  }
}

/**
 * Validates a field name (identifier rules + reserved names).
 * @param {string} name - The field name to validate.
 * @throws {SqlCrudValidationError}
 */
export function validateFieldName(name) {
  validateIdentifier(name, 'Field name');
  if (RESERVED_FIELD_NAMES.includes(name)) {
    throw new SqlCrudValidationError(`Field name "${name}" is reserved`);
  }
}

/**
 * Validates a complete schema definition object.
 * @param {object} schema - The schema to validate.
 * @throws {SqlCrudValidationError}
 */
export function validateSchema(schema) {
  if (typeof schema !== 'object' || schema === null || Array.isArray(schema)) {
    throw new SqlCrudValidationError('Schema must be a JSON object');
  }

  for (const [fieldName, def] of Object.entries(schema)) {
    validateFieldName(fieldName);

    if (typeof def !== 'object' || def === null || Array.isArray(def)) {
      throw new SqlCrudValidationError(`Field "${fieldName}" definition must be a non-null object`);
    }

    if (!def.type || !FIELD_TYPES.includes(def.type)) {
      throw new SqlCrudValidationError(
        `Field "${fieldName}" must have a valid type from [${FIELD_TYPES.join(', ')}]`
      );
    }

    if (def.length !== undefined) {
      if (def.type !== 'string') {
        throw new SqlCrudValidationError(`Field "${fieldName}" length is only valid for string types`);
      }
      if (typeof def.length !== 'number' || def.length < 1) {
        throw new SqlCrudValidationError(`Field "${fieldName}" length must be a positive number`);
      }
    }

    for (const attr of ['unique', 'primary', 'notnull']) {
      if (def[attr] !== undefined && typeof def[attr] !== 'boolean') {
        throw new SqlCrudValidationError(`Field "${fieldName}" '${attr}' must be a boolean`);
      }
    }
  }
}

/**
 * Coerces boolean values in a record to 0/1 (SQLite compatibility).
 * Returns a new object; does not mutate the input.
 * @param {object} record - The record data.
 * @returns {object} A new object with booleans coerced.
 */
export function coerceBooleans(record) {
  const result = {};
  for (const [key, value] of Object.entries(record)) {
    result[key] = typeof value === 'boolean' ? (value ? 1 : 0) : value;
  }
  return result;
}

/**
 * Converts a params object into a URL query string fragment.
 * Filters out null and undefined values.
 * @param {object} params - Key-value pairs for query parameters.
 * @returns {string} Query string starting with '?' or empty string.
 */
export function buildQueryString(params) {
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined) {
      searchParams.set(key, String(value));
    }
  }
  const qs = searchParams.toString();
  return qs ? `?${qs}` : '';
}
