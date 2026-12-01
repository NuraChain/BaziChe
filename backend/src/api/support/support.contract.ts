/**
 * What the support module lets the browser see: its schemas, the types they infer, its port and its
 * rules. Nothing here reaches the database; another module's schemas, types and routes import this
 * file rather than `index.ts`, so the browser's typecheck never meets a decorated entity.
 */
export * from './support.rules.ts';
export * from './support.schema.ts';
export * from './support.types.ts';
