// ─────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────

export type FieldType =
  | 'string'
  | 'integer'
  | 'float'
  | 'boolean'
  | 'json'
  | 'datetime'
  | 'time';

export interface FieldDefinition {
  type: FieldType;
  length?: number;
  unique?: boolean;
  primary?: boolean;
  notnull?: boolean;
}

export type SchemaDefinition = Record<string, FieldDefinition>;

export interface ModelInfo {
  model: string;
  schema: string;
}

export type RecordData = Record<string, unknown>;

export interface UpdateResponse {
  before: RecordData;
  after: RecordData;
}

export interface SearchOptions {
  filter?: RecordData;
  page?: number;
  limit?: number;
}

export interface SearchResponse {
  records: RecordData[];
  totalCount: number;
  page: number;
  limit: number;
}

export interface CountResponse {
  count: number;
}

export type QueryParams = Record<
  string,
  string | number | boolean | null | undefined
>;

export interface SqlCrudClientConfig {
  baseUrl: string;
  username?: string;
  password?: string;
  headers?: Record<string, string>;
}

// ─────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────

export const FIELD_TYPES: readonly FieldType[];
export const RESERVED_FIELD_NAMES: readonly ['model', 'schema'];
export const IDENTIFIER_PATTERN: RegExp;

// ─────────────────────────────────────────────
// Utility Functions
// ─────────────────────────────────────────────

export function validateIdentifier(
  name: string,
  label?: string
): void;

export function validateFieldName(name: string): void;

export function validateSchema(schema: unknown): void;

export function coerceBooleans(record: RecordData): RecordData;

export function buildQueryString(params: QueryParams): string;

// ─────────────────────────────────────────────
// Errors
// ─────────────────────────────────────────────

export class SqlCrudError extends Error {
  constructor(message: string, options?: {
    statusCode?: number;
    endpoint?: string;
    details?: Record<string, unknown>;
  });
  name: 'SqlCrudError';
  statusCode?: number;
  endpoint?: string;
  details?: Record<string, unknown>;
}

export class SqlCrudAuthError extends SqlCrudError {
  constructor(endpoint?: string, details?: Record<string, unknown>);
  name: 'SqlCrudAuthError';
}

export class SqlCrudNotFoundError extends SqlCrudError {
  constructor(model: string, endpoint: string);
  name: 'SqlCrudNotFoundError';
}

export class SqlCrudValidationError extends SqlCrudError {
  constructor(message: string, details?: Record<string, unknown>);
  name: 'SqlCrudValidationError';
}

export class SqlCrudServerError extends SqlCrudError {
  constructor(
    endpoint: string,
    statusCode: number,
    details?: Record<string, unknown>
  );
  name: 'SqlCrudServerError';
}

// ─────────────────────────────────────────────
// SqlCrudClient
// ─────────────────────────────────────────────

export class SqlCrudClient {
  constructor(config: SqlCrudClientConfig);

  readonly baseUrl: string;
  readonly authHeader: string | null;
  readonly extraHeaders: Record<string, string>;

  // Schema management
  listTables(): Promise<string[]>;
  listModels(): Promise<ModelInfo[]>;
  getSchema(model: string): Promise<SchemaDefinition>;
  setSchema(model: string, schema: SchemaDefinition): Promise<void>;
  deleteSchema(model: string): Promise<void>;

  // Record operations
  queryRecords(
    model: string,
    params?: QueryParams
  ): Promise<RecordData[]>;
  createRecord(model: string, data: RecordData): Promise<RecordData>;
  updateRecord(
    model: string,
    criteria: QueryParams,
    data: RecordData
  ): Promise<UpdateResponse>;
  deleteRecord(model: string, criteria: QueryParams): Promise<void>;

  // Search & count
  searchRecords(
    model: string,
    options?: SearchOptions
  ): Promise<SearchResponse>;
  countRecords(model: string, params?: QueryParams): Promise<CountResponse>;
}
