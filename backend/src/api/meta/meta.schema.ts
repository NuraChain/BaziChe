import { object } from '@azerothjs/schema';
import { string } from '../../core/lib/wire.ts';

export const serverInfo = object({
    /** The end-to-end wire version the client must speak. Bump it and old clients stop. */
    wire: string(),
    env: string()
});
