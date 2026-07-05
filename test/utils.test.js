import { describe, it, expect } from 'vitest';
import {
  FIELD_TYPES,
  RESERVED_FIELD_NAMES,
  IDENTIFIER_PATTERN,
  validateIdentifier,
  validateFieldName,
  validateSchema,
  coerceBooleans,
  buildQueryString,
} from '../src/utils.js';
import { SqlCrudValidationError } from '../src/errors.js';

describe('FIELD_TYPES', () => {
  it('contains all expected types', () => {
    expect(FIELD_TYPES).toEqual([
      'string',
      'integer',
      'float',
      'boolean',
      'json',
      'datetime',
      'time',
    ]);
  });
});

describe('RESERVED_FIELD_NAMES', () => {
  it('contains model and schema', () => {
    expect(RESERVED_FIELD_NAMES).toEqual(['model', 'schema']);
  });
});

describe('IDENTIFIER_PATTERN', () => {
  it('matches valid identifiers', () => {
    expect(IDENTIFIER_PATTERN.test('users')).toBe(true);
    expect(IDENTIFIER_PATTERN.test('user_1')).toBe(true);
    expect(IDENTIFIER_PATTERN.test('_private')).toBe(true);
  });

  it('rejects invalid identifiers', () => {
    expect(IDENTIFIER_PATTERN.test('1bad')).toBe(false);
    expect(IDENTIFIER_PATTERN.test('has-dash')).toBe(false);
    expect(IDENTIFIER_PATTERN.test('has space')).toBe(false);
    expect(IDENTIFIER_PATTERN.test('')).toBe(false);
  });
});

describe('validateIdentifier', () => {
  it('passes valid names', () => {
    expect(() => validateIdentifier('users')).not.toThrow();
    expect(() => validateIdentifier('_x')).not.toThrow();
  });

  it('throws on invalid names', () => {
    expect(() => validateIdentifier('1bad')).toThrow(SqlCrudValidationError);
    expect(() => validateIdentifier('has space')).toThrow(SqlCrudValidationError);
  });

  it('uses label in error message', () => {
    expect(() => validateIdentifier('1bad', 'Model name')).toThrow(
      /Model name.*1bad/
    );
  });
});

describe('validateFieldName', () => {
  it('passes valid non-reserved names', () => {
    expect(() => validateFieldName('email')).not.toThrow();
  });

  it('throws on reserved names', () => {
    expect(() => validateFieldName('model')).toThrow(SqlCrudValidationError);
    expect(() => validateFieldName('schema')).toThrow(SqlCrudValidationError);
  });

  it('throws on invalid identifiers', () => {
    expect(() => validateFieldName('1bad')).toThrow(SqlCrudValidationError);
  });
});

describe('validateSchema', () => {
  it('passes valid schemas', () => {
    expect(() =>
      validateSchema({
        name: { type: 'string', length: 100 },
        age: { type: 'integer' },
        active: { type: 'boolean', notnull: true },
      })
    ).not.toThrow();
  });

  it('throws on non-object', () => {
    expect(() => validateSchema(null)).toThrow(SqlCrudValidationError);
    expect(() => validateSchema([])).toThrow(SqlCrudValidationError);
    expect(() => validateSchema('string')).toThrow(SqlCrudValidationError);
  });

  it('throws on missing type', () => {
    expect(() => validateSchema({ field: {} })).toThrow(SqlCrudValidationError);
  });

  it('throws on invalid type', () => {
    expect(() =>
      validateSchema({ field: { type: 'blob' } })
    ).toThrow(SqlCrudValidationError);
  });

  it('throws on length for non-string', () => {
    expect(() =>
      validateSchema({ field: { type: 'integer', length: 10 } })
    ).toThrow(SqlCrudValidationError);
  });

  it('throws on non-positive length', () => {
    expect(() =>
      validateSchema({ field: { type: 'string', length: 0 } })
    ).toThrow(SqlCrudValidationError);
  });

  it('throws on non-boolean constraint', () => {
    expect(() =>
      validateSchema({ field: { type: 'string', unique: 1 } })
    ).toThrow(SqlCrudValidationError);
  });

  it('throws on reserved field names', () => {
    expect(() =>
      validateSchema({ model: { type: 'string' } })
    ).toThrow(SqlCrudValidationError);
  });
});

describe('coerceBooleans', () => {
  it('converts true to 1', () => {
    expect(coerceBooleans({ active: true })).toEqual({ active: 1 });
  });

  it('converts false to 0', () => {
    expect(coerceBooleans({ active: false })).toEqual({ active: 0 });
  });

  it('leaves non-booleans unchanged', () => {
    const input = { name: 'Alice', age: 30, score: 3.14 };
    expect(coerceBooleans(input)).toEqual(input);
  });

  it('does not mutate input', () => {
    const input = { active: true, name: 'Test' };
    const result = coerceBooleans(input);
    expect(input.active).toBe(true);
    expect(result.active).toBe(1);
    expect(result).not.toBe(input);
  });

  it('handles empty object', () => {
    expect(coerceBooleans({})).toEqual({});
  });

  it('mixes booleans and other types', () => {
    const input = { active: true, name: 'Alice', count: 5, visible: false };
    expect(coerceBooleans(input)).toEqual({
      active: 1,
      name: 'Alice',
      count: 5,
      visible: 0,
    });
  });
});

describe('buildQueryString', () => {
  it('builds query string from params', () => {
    expect(buildQueryString({ name: 'John', age: 30 })).toBe('?name=John&age=30');
  });

  it('returns empty string for empty object', () => {
    expect(buildQueryString({})).toBe('');
  });

  it('filters null values', () => {
    expect(buildQueryString({ name: 'John', age: null })).toBe('?name=John');
  });

  it('filters undefined values', () => {
    expect(buildQueryString({ name: 'John', age: undefined })).toBe('?name=John');
  });

  it('converts booleans to strings', () => {
    const result = buildQueryString({ active: true });
    expect(result).toBe('?active=true');
  });

  it('handles single param', () => {
    expect(buildQueryString({ id: 1 })).toBe('?id=1');
  });
});
