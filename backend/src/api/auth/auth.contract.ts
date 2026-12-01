/**
 * What the auth module lets the browser and other modules' schemas see: its schemas, the types they infer, its port and its rules.
 * Nothing here reaches the database; another module's schemas, types and routes import this file
 * rather than `index.ts`, so the browser's typecheck never meets a decorated entity.
 */
export * from './auth.schema.ts';
export * from './auth.types.ts';
