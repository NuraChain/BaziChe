import type { Infer } from '@azerothjs/schema';
import type { LiveCounts, SiteNotice } from '../games/games.contract.ts';
import type { serverInfo } from './meta.schema.ts';

export type ServerInfo = Infer<typeof serverInfo>;

export interface Pulse
{
    games: LiveCounts['games'];
    watching: string;
    notice?: SiteNotice;
}

export interface MetaPort
{
    info(): ServerInfo;
}
