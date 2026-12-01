import type { MatchEventLog, MatchView } from '../../api/matches/matches.contract.ts';

/** Somebody online, as the hub holds them. */
export interface Online
{
    userId: string;
    state: 'online' | 'away';
    since: number;
}

/** A table's call, and who is in it. */
export interface Call
{
    tableId: string;
    people: string[];
}

/**
 * What the realtime layer needs to be told, and nothing about how it says it.
 *
 * A structural type rather than the `Hub` itself, so this file does not import the gateway and
 * the client-safe line stays where it is: `api.ts` never learns a socket exists.
 */
export interface WriteListener
{
    chatChanged(conversationId: string, ...also: string[]): void;
    chatSeen(conversationId: string, userId: string): void;
    socialChanged(...userIds: string[]): void;
    edgesChanged(...userIds: string[]): void;
    selfChanged(userId: string, what: 'notifications' | 'devices' | 'profile' | 'party' | 'calls' | 'vault' | 'shop' | 'donations' | 'markets' | 'channels'): void;
    callChanged(callId: string, people: readonly string[]): void;
    voiceChatChanged(conversationId: string): void;
    gamePushed(pushes: readonly { userId: string; match: MatchView; events: MatchEventLog[] }[]): void;
    gameWatched(viewers: readonly string[], match: MatchView, events: MatchEventLog[]): void;
    tableChanged(tableId: string, people: readonly string[]): void;
    tableViewed(userId: string, tableId: string): void;
    catalogueChanged(): void;
    sessionsRevoked(sessionIds: readonly string[]): void;
    seen(userId: string): void;
}

export interface PresenceReader
{
    present(userIds: readonly string[]): ReadonlySet<string>;
    online?(): readonly Online[];
    calls?(): readonly Call[];
    sockets?(): number;
    looking?(tableId: string): readonly string[];
}
