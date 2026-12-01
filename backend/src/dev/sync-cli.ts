import 'reflect-metadata';

import { dataSource } from '../core/db/data-source.ts';
import { loadServerConfig } from '../core/env.ts';
import { syncSchema } from '../core/db/schema.ts';

loadServerConfig();

await dataSource.initialize();
await syncSchema(dataSource);
await dataSource.destroy();

process.stdout.write('schema synced\n');
