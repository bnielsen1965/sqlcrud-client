import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { SqlCrudClient } from '../src/client.js';
import {
  SqlCrudError,
  SqlCrudAuthError,
  SqlCrudNotFoundError,
  SqlCrudServerError,
} from '../src/errors.js';

const baseUrl = 'http://localhost:3123';

function mockFetch(response) {
  return vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue({
      ok: response.ok ?? true,
      status: response.status ?? 200,
      json: async () => response.body ?? {},
    });
}

beforeEach(() => {
  vi.restoreAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('SqlCrudClient constructor', () => {
  it('requires baseUrl', () => {
    expect(() => new SqlCrudClient({})).toThrow(TypeError);
    expect(() => new SqlCrudClient(null)).toThrow(TypeError);
  });

  it('strips trailing slashes from baseUrl', () => {
    const client = new SqlCrudClient({ baseUrl: 'http://localhost:3123///' });
    expect(client.baseUrl).toBe('http://localhost:3123');
  });

  it('keeps baseUrl without trailing slash', () => {
    const client = new SqlCrudClient({ baseUrl });
    expect(client.baseUrl).toBe(baseUrl);
  });

  it('builds auth header when credentials provided', () => {
    const client = new SqlCrudClient({
      baseUrl,
      username: 'admin',
      password: 'secret',
    });
    expect(client.authHeader).toBe('Basic ' + btoa('admin:secret'));
  });

  it('has no auth header without credentials', () => {
    const client = new SqlCrudClient({ baseUrl });
    expect(client.authHeader).toBeNull();
  });

  it('accepts extra headers', () => {
    const client = new SqlCrudClient({
      baseUrl,
      headers: { 'X-Custom': 'value' },
    });
    expect(client.extraHeaders).toEqual({ 'X-Custom': 'value' });
  });
});

describe('listTables', () => {
  it('sends GET /api/tables and returns response', async () => {
    const client = new SqlCrudClient({ baseUrl });
    mockFetch({ body: ['users', 'orders', 'schemas'] });

    const result = await client.listTables();
    expect(result).toEqual(['users', 'orders', 'schemas']);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      `${baseUrl}/api/tables`,
      expect.objectContaining({ method: 'GET' })
    );
  });
});

describe('listModels', () => {
  it('sends GET /api/models and returns response', async () => {
    const client = new SqlCrudClient({ baseUrl });
    const models = [{ model: 'users', schema: '{}' }];
    mockFetch({ body: models });

    const result = await client.listModels();
    expect(result).toEqual(models);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      `${baseUrl}/api/models`,
      expect.objectContaining({ method: 'GET' })
    );
  });
});

describe('getSchema', () => {
  it('sends GET /api/schema/:model', async () => {
    const client = new SqlCrudClient({ baseUrl });
    const schema = { name: { type: 'string' } };
    mockFetch({ body: schema });

    const result = await client.getSchema('users');
    expect(result).toEqual(schema);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      `${baseUrl}/api/schema/users`,
      expect.objectContaining({ method: 'GET' })
    );
  });
});

describe('setSchema', () => {
  it('sends POST /api/schema/:model with JSON body', async () => {
    const client = new SqlCrudClient({ baseUrl });
    const schema = { name: { type: 'string', primary: true } };
    mockFetch({ body: schema });

    await client.setSchema('users', schema);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      `${baseUrl}/api/schema/users`,
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify(schema),
        headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
      })
    );
  });
});

describe('deleteSchema', () => {
  it('sends DELETE /api/schema/:model', async () => {
    const client = new SqlCrudClient({ baseUrl });
    mockFetch({ body: { success: true } });

    await client.deleteSchema('users');
    expect(globalThis.fetch).toHaveBeenCalledWith(
      `${baseUrl}/api/schema/users`,
      expect.objectContaining({ method: 'DELETE' })
    );
  });
});

describe('queryRecords', () => {
  it('sends GET /api/record/:model with query params', async () => {
    const client = new SqlCrudClient({ baseUrl });
    const records = [{ rowid: 1, name: 'Alice' }];
    mockFetch({ body: records });

    const result = await client.queryRecords('users', { name: 'Alice' });
    expect(result).toEqual(records);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      `${baseUrl}/api/record/users?name=Alice`,
      expect.objectContaining({ method: 'GET' })
    );
  });

  it('sends GET without query params when params is undefined', async () => {
    const client = new SqlCrudClient({ baseUrl });
    mockFetch({ body: [] });

    await client.queryRecords('users');
    expect(globalThis.fetch).toHaveBeenCalledWith(
      `${baseUrl}/api/record/users`,
      expect.objectContaining({ method: 'GET' })
    );
  });

  it('builds multiple query params', async () => {
    const client = new SqlCrudClient({ baseUrl });
    mockFetch({ body: [] });

    await client.queryRecords('users', { name: 'Alice', active: 1 });
    const calledUrl = globalThis.fetch.mock.calls[0][0];
    expect(calledUrl).toContain('name=Alice');
    expect(calledUrl).toContain('active=1');
  });
});

describe('createRecord', () => {
  it('sends POST /api/record/:model with JSON body', async () => {
    const client = new SqlCrudClient({ baseUrl });
    const created = { rowid: 1, name: 'Alice' };
    mockFetch({ body: created });

    const result = await client.createRecord('users', { name: 'Alice' });
    expect(result).toEqual(created);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      `${baseUrl}/api/record/users`,
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ name: 'Alice' }),
        headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
      })
    );
  });

  it('coerces boolean values in body', async () => {
    const client = new SqlCrudClient({ baseUrl });
    mockFetch({ body: {} });

    await client.createRecord('users', { name: 'Alice', active: true, admin: false });
    const bodyArg = globalThis.fetch.mock.calls[0][1].body;
    const parsed = JSON.parse(bodyArg);
    expect(parsed.active).toBe(1);
    expect(parsed.admin).toBe(0);
    expect(parsed.name).toBe('Alice');
  });
});

describe('updateRecord', () => {
  it('sends PUT /api/record/:model with query params and body', async () => {
    const client = new SqlCrudClient({ baseUrl });
    const response = {
      before: { name: 'Alice', age: 30 },
      after: { name: 'Alice', age: 31 },
    };
    mockFetch({ body: response });

    const result = await client.updateRecord('users', { name: 'Alice' }, { age: 31 });
    expect(result).toEqual(response);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      `${baseUrl}/api/record/users?name=Alice`,
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ age: 31 }),
      })
    );
  });

  it('coerces booleans in update body', async () => {
    const client = new SqlCrudClient({ baseUrl });
    mockFetch({ body: {} });

    await client.updateRecord('users', { id: 1 }, { active: true });
    const bodyArg = globalThis.fetch.mock.calls[0][1].body;
    const parsed = JSON.parse(bodyArg);
    expect(parsed.active).toBe(1);
  });
});

describe('deleteRecord', () => {
  it('sends DELETE /api/record/:model with query params', async () => {
    const client = new SqlCrudClient({ baseUrl });
    mockFetch({ body: { success: true } });

    await client.deleteRecord('users', { name: 'Alice' });
    expect(globalThis.fetch).toHaveBeenCalledWith(
      `${baseUrl}/api/record/users?name=Alice`,
      expect.objectContaining({ method: 'DELETE' })
    );
  });
});

describe('searchRecords', () => {
  it('sends POST /api/search/:model with filter and pagination', async () => {
    const client = new SqlCrudClient({ baseUrl });
    const response = {
      records: [{ rowid: 1, name: 'Alice' }],
      totalCount: 10,
      page: 1,
      limit: 5,
    };
    mockFetch({ body: response });

    const result = await client.searchRecords('users', {
      filter: { active: 1 },
      page: 1,
      limit: 5,
    });
    expect(result).toEqual(response);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      `${baseUrl}/api/search/users`,
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ filter: { active: 1 }, page: 1, limit: 5 }),
        headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
      })
    );
  });

  it('sends POST without options when omitted', async () => {
    const client = new SqlCrudClient({ baseUrl });
    const response = { records: [], totalCount: 0, page: 1, limit: 0 };
    mockFetch({ body: response });

    await client.searchRecords('users');
    const bodyArg = globalThis.fetch.mock.calls[0][1].body;
    const parsed = JSON.parse(bodyArg);
    expect(parsed.filter).toBeUndefined();
    expect(parsed.page).toBeUndefined();
    expect(parsed.limit).toBeUndefined();
  });

  it('sends POST with only filter (no pagination)', async () => {
    const client = new SqlCrudClient({ baseUrl });
    mockFetch({ body: { records: [], totalCount: 0, page: 1, limit: 0 } });

    await client.searchRecords('users', { filter: { name: 'Alice' } });
    const bodyArg = globalThis.fetch.mock.calls[0][1].body;
    const parsed = JSON.parse(bodyArg);
    expect(parsed.filter).toEqual({ name: 'Alice' });
    expect(parsed.page).toBeUndefined();
    expect(parsed.limit).toBeUndefined();
  });

  it('returns pagination metadata in response', async () => {
    const client = new SqlCrudClient({ baseUrl });
    const response = {
      records: [{ rowid: 1 }, { rowid: 2 }],
      totalCount: 42,
      page: 2,
      limit: 10,
    };
    mockFetch({ body: response });

    const result = await client.searchRecords('users', { page: 2, limit: 10 });
    expect(result.totalCount).toBe(42);
    expect(result.page).toBe(2);
    expect(result.limit).toBe(10);
    expect(result.records).toHaveLength(2);
  });

  it('passes MongoDB-style filter operators through unchanged', async () => {
    const client = new SqlCrudClient({ baseUrl });
    mockFetch({ body: { records: [], totalCount: 0, page: 1, limit: 0 } });

    const filter = {
      price: { $gte: 10, $lte: 100 },
      status: 'active',
      rating: { $gt: 4 },
      name: { $like: 'Widget%' },
    };

    await client.searchRecords('products', { filter });
    const bodyArg = globalThis.fetch.mock.calls[0][1].body;
    const parsed = JSON.parse(bodyArg);
    expect(parsed.filter).toEqual(filter);
  });
});

describe('countRecords', () => {
  it('sends GET /api/record/:model/count with query params', async () => {
    const client = new SqlCrudClient({ baseUrl });
    mockFetch({ body: { count: 5 } });

    const result = await client.countRecords('users', { active: 1 });
    expect(result).toEqual({ count: 5 });
    expect(globalThis.fetch).toHaveBeenCalledWith(
      `${baseUrl}/api/record/users/count?active=1`,
      expect.objectContaining({ method: 'GET' })
    );
  });

  it('sends GET without query params when params is undefined', async () => {
    const client = new SqlCrudClient({ baseUrl });
    mockFetch({ body: { count: 100 } });

    await client.countRecords('users');
    expect(globalThis.fetch).toHaveBeenCalledWith(
      `${baseUrl}/api/record/users/count`,
      expect.objectContaining({ method: 'GET' })
    );
  });

  it('builds multiple query params', async () => {
    const client = new SqlCrudClient({ baseUrl });
    mockFetch({ body: { count: 3 } });

    await client.countRecords('users', { name: 'Alice', active: 1 });
    const calledUrl = globalThis.fetch.mock.calls[0][0];
    expect(calledUrl).toContain('name=Alice');
    expect(calledUrl).toContain('active=1');
  });
});

describe('error handling', () => {
  it('throws SqlCrudAuthError on 401', async () => {
    const client = new SqlCrudClient({ baseUrl });
    mockFetch({ ok: false, status: 401, body: { error: 'Authentication required.' } });

    await expect(client.listTables()).rejects.toThrow(SqlCrudAuthError);
  });

  it('throws SqlCrudNotFoundError on 404', async () => {
    const client = new SqlCrudClient({ baseUrl });
    mockFetch({
      ok: false,
      status: 404,
      body: { error: "Model 'ghost' not found." },
    });

    try {
      await client.getSchema('ghost');
    } catch (err) {
      expect(err).toBeInstanceOf(SqlCrudNotFoundError);
      expect(err.statusCode).toBe(404);
    }
  });

  it('throws SqlCrudServerError on 500', async () => {
    const client = new SqlCrudClient({ baseUrl });
    mockFetch({ ok: false, status: 500, body: { error: 'Database error' } });

    try {
      await client.listTables();
    } catch (err) {
      expect(err).toBeInstanceOf(SqlCrudServerError);
      expect(err.statusCode).toBe(500);
    }
  });

  it('throws SqlCrudServerError on 503', async () => {
    const client = new SqlCrudClient({ baseUrl });
    mockFetch({ ok: false, status: 503 });

    await expect(client.listTables()).rejects.toThrow(SqlCrudServerError);
  });

  it('throws SqlCrudError on other errors', async () => {
    const client = new SqlCrudClient({ baseUrl });
    mockFetch({ ok: false, status: 400, body: { error: 'Bad request' } });

    try {
      await client.setSchema('users', { bad: {} });
    } catch (err) {
      expect(err).toBeInstanceOf(SqlCrudError);
      expect(err.name).toBe('SqlCrudError');
      expect(err.statusCode).toBe(400);
    }
  });
});

describe('auth header', () => {
  it('includes Authorization header when configured', async () => {
    const client = new SqlCrudClient({
      baseUrl,
      username: 'admin',
      password: 'secret',
    });
    mockFetch({ body: [] });

    await client.listTables();
    const headers = globalThis.fetch.mock.calls[0][1].headers;
    expect(headers['Authorization']).toBe('Basic ' + btoa('admin:secret'));
  });

  it('omits Authorization header when not configured', async () => {
    const client = new SqlCrudClient({ baseUrl });
    mockFetch({ body: [] });

    await client.listTables();
    const headers = globalThis.fetch.mock.calls[0][1].headers;
    expect(headers['Authorization']).toBeUndefined();
  });
});

describe('extra headers', () => {
  it('merges extra headers into requests', async () => {
    const client = new SqlCrudClient({
      baseUrl,
      headers: { 'X-Custom': 'value' },
    });
    mockFetch({ body: [] });

    await client.listTables();
    const headers = globalThis.fetch.mock.calls[0][1].headers;
    expect(headers['X-Custom']).toBe('value');
  });
});

describe('request headers', () => {
  it('includes Accept header', async () => {
    const client = new SqlCrudClient({ baseUrl });
    mockFetch({ body: [] });

    await client.listTables();
    const headers = globalThis.fetch.mock.calls[0][1].headers;
    expect(headers['Accept']).toBe('application/json');
  });

  it('includes Content-Type on requests with body', async () => {
    const client = new SqlCrudClient({ baseUrl });
    mockFetch({ body: {} });

    await client.setSchema('users', { name: { type: 'string' } });
    const headers = globalThis.fetch.mock.calls[0][1].headers;
    expect(headers['Content-Type']).toBe('application/json');
  });

  it('omits Content-Type on GET requests', async () => {
    const client = new SqlCrudClient({ baseUrl });
    mockFetch({ body: [] });

    await client.listTables();
    const headers = globalThis.fetch.mock.calls[0][1].headers;
    expect(headers['Content-Type']).toBeUndefined();
  });
});
