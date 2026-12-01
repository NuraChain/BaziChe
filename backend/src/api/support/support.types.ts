import type { Infer } from '@azerothjs/schema';
import type { supportThread, supportList, supportCreate, supportReply, supportListQuery } from './support.schema.ts';

export type SupportThread = Infer<typeof supportThread>;
export type SupportList = Infer<typeof supportList>;
export type SupportCreate = Infer<typeof supportCreate>;
export type SupportReply = Infer<typeof supportReply>;
export type SupportListQuery = Infer<typeof supportListQuery>;

/** What people and the staff do with support tickets. The staff's half answers `null` to anybody without the `support` ability. */
export interface SupportPort
{
    mine(me: string, query: SupportListQuery): Promise<SupportList>;
    open(me: string, input: SupportCreate): Promise<{ id: string } | null>;
    thread(me: string, id: string, before?: string): Promise<SupportThread | null>;
    reply(me: string, id: string, input: SupportReply): Promise<{ id: string } | null>;
    queue(me: string, query: SupportListQuery): Promise<SupportList | null>;
    read(me: string, id: string, before?: string): Promise<SupportThread | null>;
    answer(me: string, id: string, input: SupportReply): Promise<{ id: string } | null>;
    close(me: string, id: string): Promise<{ id: string } | null>;
}
