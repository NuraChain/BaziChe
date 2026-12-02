import { createResource, createSignal, createStore, untrack, type Getter } from 'azerothjs';

import type { Skill } from '../../../../../backend/src/contract.ts';
import type { AdminSystem, AdminSystemPlayer } from '../../../../../backend/src/contract.ts';
import { client } from '../../../shared/api/api.ts';
import { useAccount } from '../../account/stores/account.store.ts';

interface Page<Row>
{
    rows: Row[];
    cursor?: string;
}

/** A keyset list read a page at a time: the first page follows its key, and older pages belong to the first page they continued. */
interface Paged<Row>
{
    rows: Getter<Row[]>;
    loading: Getter<boolean>;
    failed: Getter<boolean>;
    error: Getter<unknown>;
    more: Getter<boolean>;
    older(): Promise<void>;
    refetch(): Promise<void>;
}

function paged<Key, Row>(key: () => Key | null, read: (key: Key, cursor?: string) => Promise<Page<Row>>, name: string): Paged<Row>
{
    const first = createResource(key, (asked) => read(asked), { name });

    const [tail, setTail] = createSignal<{ from: Page<Row>; rows: Row[]; cursor?: string } | null>(null);

    const continued = () =>
    {
        const held = tail();

        return held !== null && held.from === first.data() ? held : null;
    };

    const cursor = () =>
    {
        const held = continued();

        return held === null ? first.data()?.cursor : held.cursor;
    };

    let paging = false;

    return {
        rows: () => [...(first.data()?.rows ?? []), ...(continued()?.rows ?? [])],
        loading: () => first.loading(),
        failed: () => first.error() !== null && first.data() === undefined,
        error: () => first.error(),
        more: () => cursor() !== undefined,

        async older()
        {
            const from = untrack(first.data);
            const after = untrack(cursor);
            const asked = untrack(key);

            if (from === undefined || after === undefined || asked === null || paging)
            {
                return;
            }

            paging = true;

            try
            {
                const next = await read(asked, after);

                // A page that answers after the list was read again belongs to a list no longer shown.
                if (untrack(first.data) === from)
                {
                    setTail({ from, rows: [...(untrack(continued)?.rows ?? []), ...next.rows], ...(next.cursor === undefined ? {} : { cursor: next.cursor }) });
                }
            }
            finally
            {
                paging = false;
            }
        },

        async refetch()
        {
            setTail(null);
            await first.refetch();
        }
    };
}

export type AdminSystemView = 'system' | 'players';

export interface AdminSystemApi
{
    want(view: AdminSystemView): void;
    system: Getter<AdminSystem | null>;
    systemFailed: Getter<boolean>;
    systemError: Getter<unknown>;
    players: Paged<AdminSystemPlayer>;
    switchTo(on: boolean, reason: string): Promise<AdminSystem>;
    setGame(game: string, on: boolean, reason: string): Promise<AdminSystem>;
    setSettings(settings: { wait: number; skill: Skill; most: number }, reason: string): Promise<AdminSystem>;
    retire(handle: string, reason: string): Promise<AdminSystemPlayer>;
    refresh(): Promise<void>;
    reset(): void;
}

export const useAdminSystem = createStore((): AdminSystemApi =>
{
    const account = useAccount();

    const reader = () => account.user()?.id ?? null;

    const [wanted, setWanted] = createSignal<readonly AdminSystemView[]>([]);

    /** Rows read again after a retire, shown over the loaded pages until the list itself is read again. */
    const [fresher, setFresher] = createSignal<Readonly<Record<string, AdminSystemPlayer>>>({});

    const wants = (view: AdminSystemView) => () => (wanted().includes(view) ? reader() : null);

    const system = createResource(wants('system'), () => client.admin.system(), { name: 'admin.system' });

    const list = paged(
        wants('players'),
        (_, cursor) => client.admin.systemPlayers({ query: cursor === undefined ? {} : { cursor } }),
        'admin.system.players'
    );

    const players: Paged<AdminSystemPlayer> = {
        ...list,
        rows: () => list.rows().map((row) => fresher()[row.handle] ?? row),

        async refetch()
        {
            setFresher({});
            await list.refetch();
        }
    };

    /** The pages already shown, read again from the first, so a page loaded further down is kept. */
    const reread = async (shown: number) =>
    {
        const rows: Record<string, AdminSystemPlayer> = {};
        let cursor: string | undefined;
        let read = 0;

        do
        {
            const page = await client.admin.systemPlayers({ query: cursor === undefined ? {} : { cursor } });

            for (const row of page.rows)
            {
                rows[row.handle] = row;
            }

            read += page.rows.length;
            cursor = page.cursor;
        }
        while (cursor !== undefined && read < shown);

        return rows;
    };

    /** A config write answers with the whole view, figures included, which is read again so the page shows one answer. */
    const configured = async (write: Promise<AdminSystem>) =>
    {
        const answer = await write;

        await system.refetch();

        return answer;
    };

    return {
        want(view)
        {
            setWanted((now) => (now.includes(view) ? now : [...now, view]));
        },

        system: () => system.data() ?? null,
        systemFailed: () => system.error() !== null && system.data() === undefined,
        systemError: () => system.error(),
        players,

        switchTo: (on, reason) => configured(client.admin.switchSystem({ input: { on, reason } })),

        setGame: (game, on, reason) => configured(client.admin.setSystemGames({ input: { games: { [game]: on }, reason } })),

        setSettings: (settings, reason) => configured(client.admin.setSystemSettings({ input: { ...settings, reason } })),

        async retire(handle, reason)
        {
            const answer = await client.admin.retireSystemPlayer({ params: { handle }, input: { reason } });

            setFresher((now) => ({ ...now, [answer.handle]: answer }));
            // The answer can still name the table it waits at: the filler stands it up on its own sweep.
            const [, again] = await Promise.all([system.refetch(), reread(untrack(list.rows).length)]);

            setFresher((now) => ({ ...now, ...again }));

            return answer;
        },

        async refresh()
        {
            const now = untrack(wanted);

            await Promise.all([
                now.includes('system') ? system.refetch() : undefined,
                now.includes('players') ? players.refetch() : undefined
            ]);
        },

        reset()
        {
            setWanted([]);
            setFresher({});
        }
    };
});
