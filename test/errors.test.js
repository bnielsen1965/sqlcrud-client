import { describe, it, expect } from 'vitest';
import {
  SqlCrudError,
  SqlCrudAuthError,
  SqlCrudNotFoundError,
  SqlCrudValidationError,
  SqlCrudServerError,
} from '../src/errors.js';

describe('SqlCrudError', () => {
  it('extends Error', () => {
    const err = new SqlCrudError('test');
    expect(err).toBeInstanceOf(Error);
  });

  it('sets name', () => {
    const err = new SqlCrudError('test');
    expect(err.name).toBe('SqlCrudError');
  });

  it('stores statusCode, endpoint, details', () => {
    const err = new SqlCrudError('msg', {
      statusCode: 500,
      endpoint: '/api/test',
      details: { foo: 'bar' },
    });
    expect(err.statusCode).toBe(500);
    expect(err.endpoint).toBe('/api/test');
    expect(err.details).toEqual({ foo: 'bar' });
  });

  it('works with empty options', () => {
    const err = new SqlCrudError('msg');
    expect(err.statusCode).toBeUndefined();
    expect(err.endpoint).toBeUndefined();
    expect(err.details).toBeUndefined();
  });
});

describe('SqlCrudAuthError', () => {
  it('is instanceof SqlCrudError', () => {
    const err = new SqlCrudAuthError('/api/test');
    expect(err).toBeInstanceOf(SqlCrudError);
  });

  it('has correct name', () => {
    const err = new SqlCrudAuthError('/api/test');
    expect(err.name).toBe('SqlCrudAuthError');
  });

  it('sets statusCode 401', () => {
    const err = new SqlCrudAuthError('/api/test');
    expect(err.statusCode).toBe(401);
  });

  it('includes endpoint in message', () => {
    const err = new SqlCrudAuthError('/api/schema/users');
    expect(err.message).toContain('/api/schema/users');
  });
});

describe('SqlCrudNotFoundError', () => {
  it('is instanceof SqlCrudError', () => {
    const err = new SqlCrudNotFoundError('users', '/api/schema/users');
    expect(err).toBeInstanceOf(SqlCrudError);
  });

  it('has correct name', () => {
    const err = new SqlCrudNotFoundError('users', '/api/schema/users');
    expect(err.name).toBe('SqlCrudNotFoundError');
  });

  it('sets statusCode 404', () => {
    const err = new SqlCrudNotFoundError('users', '/api/schema/users');
    expect(err.statusCode).toBe(404);
  });

  it('includes model name in message', () => {
    const err = new SqlCrudNotFoundError('users', '/api/schema/users');
    expect(err.message).toContain('users');
  });
});

describe('SqlCrudValidationError', () => {
  it('is instanceof SqlCrudError', () => {
    const err = new SqlCrudValidationError('bad schema');
    expect(err).toBeInstanceOf(SqlCrudError);
  });

  it('has correct name', () => {
    const err = new SqlCrudValidationError('bad schema');
    expect(err.name).toBe('SqlCrudValidationError');
  });

  it('prefixes message with "Validation error:"', () => {
    const err = new SqlCrudValidationError('field missing type');
    expect(err.message).toBe('Validation error: field missing type');
  });

  it('carries details', () => {
    const err = new SqlCrudValidationError('msg', { field: 'name' });
    expect(err.details).toEqual({ field: 'name' });
  });
});

describe('SqlCrudServerError', () => {
  it('is instanceof SqlCrudError', () => {
    const err = new SqlCrudServerError('/api/test', 500);
    expect(err).toBeInstanceOf(SqlCrudError);
  });

  it('has correct name', () => {
    const err = new SqlCrudServerError('/api/test', 500);
    expect(err.name).toBe('SqlCrudServerError');
  });

  it('stores status code', () => {
    const err = new SqlCrudServerError('/api/test', 503);
    expect(err.statusCode).toBe(503);
  });

  it('includes status code in message', () => {
    const err = new SqlCrudServerError('/api/test', 502);
    expect(err.message).toContain('502');
  });
});
