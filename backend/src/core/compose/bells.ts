import type { DataSource } from 'typeorm';

import type { GroupRow } from '../../api/groups/index.ts';
import { pushKeys, sendPush, type VapidKeys } from '../../api/notifications/index.ts';
import type { Notification } from '../../api/notifications/notifications.contract.ts';
import type { TableRow } from '../../api/tables/index.ts';
import type { ServerConfig } from '../env.ts';
import type { WriteListener } from '../realtime/live.ts';
import type { DomainServices } from './services.ts';

const PUSH_AT_ONCE = 64;

/**
 * Everything that happens AFTER a move has landed, and none of it may unland it.
 *
 * The move is the fact; the line in the thread and the notification are the courtesy. They run
 * outside the transaction for that reason - and they have to be unable to fail the request for
 * the same one. A stale CHECK constraint on `notifications.kind` turned a perfectly good roll
 * into a 500 the first time this ran: the game had already been played, the row was already
 * written, and the person was told their move failed.
 *
 * It is the rule `wake` already follows for push, and for the identical reason: a courtesy
 * being broken must not make the thing it is a courtesy about broken too. The failure is not
 * swallowed silently - it goes to stderr, which is where an unhandled rejection would have
 * gone anyway.
 */
export const courtesy = (what: string, run: () => Promise<void>): Promise<void> =>
    run().catch((error: unknown) =>
    {
        process.stderr.write(`${ what } failed: ${ error instanceof Error ? error.message : String(error) }\n`);
    });

export interface BellsDeps
{
    db: DataSource;
    config: ServerConfig;
    live?: WriteListener;
    services: DomainServices;
}

/** What tells people something changed: the bell (notifications and push), and the doorbells rung on their sockets. */
export function createBells({ db, config, live, services }: BellsDeps)
{
    const { social, chat, group, table, notify } = services;

    /**
     * The server's own push keys, made once and kept in the database (`push-keys.ts`), so push is
     * always on and nothing about it is written in `.env`. Asked for the first time they are
     * needed; a database that could not answer is asked again next time rather than never.
     */
    let vapid: Promise<VapidKeys> | null = null;

    const keys = async () =>
    {
        vapid ??= pushKeys(db, config.origin).catch((error: unknown) =>
        {
            vapid = null;
            throw error;
        });

        return await vapid;
    };

    /**
     * Wakes somebody's browsers, and never makes a request wait for it.
     *
     * The push carries nothing. It is a nudge to open the app, where the content comes over a
     * session the reader is already authorised on - which is the only shape that survives
     * `nura-e2ee/v1`, because this server will not be able to read the message either.
     *
     * Fire and forget on purpose: a push service being slow must not make sending a message slow,
     * and a push service being down must not make it fail.
     */
    let pushing = 0;

    const wake = (userId: string) =>
    {
        if (pushing >= PUSH_AT_ONCE)
        {
            return;
        }

        pushing += 1;

        void (async () =>
        {
            const signing = await keys();

            for (const subscription of await notify.subscriptionsOf(userId))
            {
                const outcome = await sendPush(subscription.endpoint, signing, Date.now());
                if (outcome === 'gone')
                {
                    await notify.retire(subscription.id);
                }
            }
        })().catch(() => undefined).finally(() =>
        {
            pushing -= 1;
        });
    };

    /** Tells somebody, then wakes them if they asked to be woken. */
    const tell = async (input: {
        userId: string;
        kind: Notification['kind'];
        actorId: string | null;
        ref: Record<string, string>;
        dedupeKey: string;
    }) =>
    {
        if (await notify.tell(input))
        {
            live?.selfChanged(input.userId, 'notifications');
            wake(input.userId);
        }
    };

    const retract = async (userId: string, kind: Notification['kind'], dedupeKey: string) =>
    {
        if (await notify.retract(userId, kind, dedupeKey))
        {
            live?.selfChanged(userId, 'notifications');
        }
    };

    /**
     * Writes the line that says what just happened, into the group's own thread.
     *
     * `{ key, params }`, never prose - which is what lets it follow a language switch, and what
     * stops a server-authored row from reading like something a person said. An explicit `who`
     * wins over the actor's handle, because "Sara was removed" names Sara while the row records
     * that the owner wrote it.
     *
     * A failed line does not undo the change it describes: the membership is the fact and the
     * announcement is the courtesy, so it is written after the change and a failure is only said.
     */
    const announce = (
        row: GroupRow,
        actor: string | null,
        what: 'created' | 'joined' | 'left' | 'removed' | 'renamed' | 'owner' | 'closed' | 'opened' | 'photo' | 'pinned',
        params: Record<string, string>
    ) => courtesy(`group line ${ what }`, async () =>
    {
        if (row.conversation_id === null)
        {
            return;
        }

        const named = params.who ?? (actor === null ? undefined : (await social.handlesOf([actor])).get(actor));
        await chat.post(
            row.conversation_id,
            'system',
            { key: `chat.line.group.${ what }`, params: { ...params, ...(named === undefined ? {} : { who: named }) } },
            actor
        );
    });

    /**
     * The doorbell for a group that changed.
     *
     * Two scopes, not a third: the thread's membership moved (`chat`) and so did everybody's
     * group list (`social`). A `group` scope would carry no information the other two do not
     * already carry, and a wire grows for new information rather than for new vocabulary.
     */
    const ring = async (row: GroupRow, ...also: string[]) =>
    {
        if (row.conversation_id !== null)
        {
            live?.chatChanged(row.conversation_id, ...also);
        }
        live?.socialChanged(...await group.memberIds(row.id), ...also);
    };

    const ringTable = async (row: TableRow, ...also: string[]) =>
    {
        if (row.conversation_id !== null)
        {
            live?.chatChanged(row.conversation_id);
        }
        live?.tableChanged(row.id, [...await table.peopleAt(row.id), ...also]);
    };

    /**
     * Tells every room this account is in that its recipient set has moved.
     *
     * A doorbell and nothing more, exactly like the rest of `nura-rt/v1`: the frame says the
     * conversation changed and each client re-reads it through the route that already exists. There
     * is no key here to hand anybody - this server holds none - so the only thing it can do about a
     * membership change is make sure nobody misses it.
     */
    const ringRooms = async (userId: string) =>
    {
        if (live === undefined)
        {
            return;
        }

        live.selfChanged(userId, 'devices');

        for (const conversationId of await chat.seatedIn(userId))
        {
            live.chatChanged(conversationId);
        }
    };

    const ringProfile = async (userId: string) =>
    {
        if (live === undefined)
        {
            return;
        }

        const [edges, requests] = await Promise.all([social.edgesFor(userId), social.requests(userId)]);
        const parties = [...requests.incoming, ...requests.outgoing].map((request) => request.from_user === userId ? request.to_user : request.from_user);

        live.selfChanged(userId, 'profile');
        live.socialChanged(userId, ...(edges?.friends ?? []), ...parties);

        for (const conversationId of await chat.seatedIn(userId))
        {
            live.chatChanged(conversationId);
        }

        for (const row of await group.mine(userId))
        {
            await ring(row);
        }

        for (const row of await table.mine(userId))
        {
            await ringTable(row);
        }
    };

    return { courtesy, keys, wake, tell, retract, announce, ring, ringTable, ringRooms, ringProfile };
}

export type Bells = ReturnType<typeof createBells>;
