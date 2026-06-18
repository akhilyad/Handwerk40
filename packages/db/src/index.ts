/**
 * @handwerk40/db — schema, typed client factory, and migrator.
 */
export * from './schema.js';
export * from './client.js';
export { runMigrations } from './migrate.js';

// Re-export the Drizzle query helpers the API uses most, so feature code can
// import them from a single place.
export {
  eq,
  and,
  or,
  not,
  desc,
  asc,
  sql,
  gte,
  lte,
  gt,
  lt,
  inArray,
  count,
  sum,
  isNull,
  isNotNull,
  between,
} from 'drizzle-orm';
