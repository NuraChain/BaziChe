import type { MessageVars } from '../../../locales/format.ts';
import type { LocaleApi } from '../../../shared/i18n/locale.store.ts';
import { nuraOf } from '../../wallet/lib/nura.ts';

/**
 * The server-authored lines this client knows how to say.
 *
 * A key that is not here renders as NOTHING rather than as its own name: an old client meeting a
 * newer server is a designed state, and an internal identifier on the screen is worse than a
 * blank line. The list grows when a domain starts writing a line, never before - a key with no
 * producer can only be filler copy standing in for a sentence nobody has written yet.
 */
export const LINE_KEYS = [
    // Written by the table half of `services.ts` when somebody is invited to a table, and by
    // `declareResult` when a game ends. Both were declared with nothing writing either for a long
    // time, which is the filler copy this list exists to refuse.
    'chat.line.invite',

    // Written by the table half of `services.ts` when a table is opened FROM a conversation. It is
    // the only way anybody in that room learns the table is there, because a room table is
    // deliberately absent from the global open list.
    'chat.line.table',
    'chat.line.result',
    'chat.line.result.none',
    'chat.line.result.void',
    'chat.line.result.draw',

    // The group half of `services.ts` writes each of these.
    'chat.line.group.created',
    'chat.line.group.joined',
    'chat.line.group.left',
    'chat.line.group.removed',
    'chat.line.group.renamed',
    'chat.line.group.owner',
    'chat.line.group.closed',
    'chat.line.group.opened',
    'chat.line.group.photo',
    'chat.line.group.pinned',

    // Written by `setExpiry` in the chat half of `services.ts`. A rule about how long words last is
    // not something to change behind somebody's back.
    'chat.line.expiry.on',
    'chat.line.expiry.off',

    // Written by the donations' half of `services.ts` once `ArcadeTips` holds a gift: the room
    // that watches the game learns who gave whom how much.
    'chat.line.donation',

    // Written by the calls' half of `services.ts` when a call ends: who rang and how it ended, which
    // each of the two reads from their own side (`components/chat/line-said.ts`).
    'chat.line.call',

    // Written by the calls' half of `services.ts` when a group's voice chat begins, and when it ends
    // with how long it ran.
    'chat.line.voice.started',
    'chat.line.voice.ended'
] as const;

export type LineKey = typeof LINE_KEYS[number];

export function isLineKey(key: string): key is LineKey
{
    return (LINE_KEYS as readonly string[]).includes(key);
}

/**
 * The params that name a PERSON, and are therefore handles rather than names.
 *
 * The wire speaks handles wherever it names somebody - that is the rule this product is built on -
 * so a line arrives saying `{ who: 'bot63807d' }` and the catalogue interpolates it verbatim. Every
 * other surface resolves a handle to a display name, so a finished game read "Bot 63807d won." in
 * the result panel and "bot63807d won" in the chat directly beside it, about the same event.
 *
 * Nine of the eleven line keys carry one of these, so it is resolved HERE rather than in each of the
 * two components that render a line - which is how one of them would have been fixed and the other
 * left saying the handle.
 */
const NAMES: readonly string[] = ['who', 'winners', 'to'];

/** The params that are an amount of NURA in wei, said as NURA to four places as every NURA figure is. */
const WEI: readonly string[] = ['amount'];

/**
 * A line's params with every handle turned into whatever this browser has been told that person is
 * called. A handle nobody has described stays a handle, which is always true and always readable -
 * the same answer `people.store.ts` gives everywhere else.
 */
export function namedParams(
    params: Record<string, string | readonly string[] | undefined> | undefined,
    nameOf: (handle: string) => string,
    locale: Pick<LocaleApi, 'list' | 'n'>
): MessageVars | undefined
{
    if (params === undefined)
    {
        return undefined;
    }

    const resolved: MessageVars = {};

    for (const [key, value] of Object.entries(params))
    {
        if (value === undefined || value.length === 0)
        {
            continue;
        }

        if (typeof value === 'string')
        {
            resolved[key] = NAMES.includes(key) ? nameOf(value) : (WEI.includes(key) ? locale.n(nuraOf(value), { maximumFractionDigits: 4 }) : value);
            continue;
        }

        resolved[key] = locale.list(NAMES.includes(key) ? value.map(nameOf) : value);
        resolved.count = value.length;
    }

    return resolved;
}
