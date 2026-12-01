import type { AdminPort } from '../admin.types.ts';
import type { AdminKit } from '../admin.port.ts';

/** The admin port's part for finding a person, their history, notes, suspensions, and looks given or taken. */
export function createAdminPeoplePort({ ableTo, accounts, table, courtesy, walkAway, live, recall, notify, ringProfile, match, party, team, plays, shopAdmin, afterVoid, personOf }: AdminKit): Pick<AdminPort, 'people' | 'person' | 'history' | 'note' | 'suspend' | 'lift' | 'clear' | 'signOut' | 'minor' | 'giveLook' | 'takeLook'>
{
    return {
        async people(me, query)
        {
            const actor = await ableTo(me, 'people');

            return actor === null
                ? null
                : await accounts.find({
                    ...(query.q === undefined ? {} : { q: query.q }),
                    ...(query.list === undefined ? {} : { list: query.list }),
                    ...(query.cursor === undefined ? {} : { cursor: query.cursor })
                });
        },
        async person(me, handle)
        {
            const actor = await ableTo(me, 'people');

            return actor === null ? null : await personOf(handle);
        },
        async history(me, handle, cursor)
        {
            const id = await ableTo(me, 'people') === null ? null : await accounts.idOf(handle);

            return id === null ? null : await team.about(id, cursor);
        },
        async note(me, handle, input)
        {
            const actor = await ableTo(me, 'people');

            if (actor === null)
            {
                return null;
            }

            await accounts.note(actor, handle, input.text);
            return await personOf(handle);
        },
        async suspend(me, handle, input)
        {
            const actor = await ableTo(me, 'people');

            if (actor === null)
            {
                return null;
            }

            const target = await accounts.reachable(actor, handle);

            for (const seat of await table.mine(target.id))
            {
                await courtesy('suspension forfeit', () => walkAway(target.id, seat.id, true));
            }

            const { id, sessions } = await accounts.suspend(actor, handle, { days: input.days ?? null, category: input.category, reason: input.reason });

            live?.sessionsRevoked(sessions);
            await recall(id);
            await courtesy('letting go of push subscriptions', () => notify.forgetReach(id));

            return await personOf(handle);
        },
        async lift(me, handle, input)
        {
            const actor = await ableTo(me, 'people');

            if (actor === null)
            {
                return null;
            }

            await accounts.lift(actor, handle, input.reason);
            return await personOf(handle);
        },
        async clear(me, handle, input)
        {
            const actor = await ableTo(me, 'people');

            if (actor === null)
            {
                return null;
            }

            const { id, changed } = await accounts.clear(actor, handle, input.part, input.reason);

            if (changed)
            {
                await courtesy('profile cleared', () => ringProfile(id));
            }

            return await personOf(handle);
        },
        async signOut(me, handle, input)
        {
            const actor = await ableTo(me, 'people');

            if (actor === null)
            {
                return null;
            }

            const { id, sessions } = await accounts.signOut(actor, handle, input.reason);

            if (sessions.length > 0)
            {
                live?.sessionsRevoked(sessions);
                await courtesy('letting go of push subscriptions', () => notify.forgetReach(id));
            }

            return await personOf(handle);
        },
        async minor(me, handle, input)
        {
            const actor = await ableTo(me, 'people');

            if (actor === null)
            {
                return null;
            }

            const { id, changed } = await accounts.minor(actor, handle, input.minor, input.reason);

            if (input.minor)
            {
                for (const seat of await table.mine(id))
                {
                    if (seat.stake !== null && seat.match_id === null)
                    {
                        await courtesy('paid table left', () => walkAway(id, seat.id, false));
                    }
                }

                for (const { matchId, ended } of await plays.voidPaid(actor, id, input.reason, match.voidIn))
                {
                    await afterVoid(matchId, ended);
                }
            }

            if (changed)
            {
                await courtesy('party revalidate', () => party.revalidate(id));
                live?.edgesChanged(id);
                live?.selfChanged(id, 'vault');
                await courtesy('profile changed', () => ringProfile(id));
            }

            return await personOf(handle);
        },
        async giveLook(me, handle, input)
        {
            const actor = await ableTo(me, 'shop');

            if (actor === null)
            {
                return null;
            }

            const target = await accounts.reachable(actor, handle);
            const given = await shopAdmin.give(actor, { id: target.id, handle: target.handle }, input.item, input.reason);

            if (given === null)
            {
                return null;
            }

            if (given)
            {
                live?.selfChanged(target.id, 'shop');
            }

            return await personOf(handle);
        },
        async takeLook(me, handle, item, input)
        {
            const actor = await ableTo(me, 'shop');

            if (actor === null)
            {
                return null;
            }

            const target = await accounts.reachable(actor, handle);
            const { taken, worn } = await shopAdmin.take(actor, { id: target.id, handle: target.handle }, item, input.reason);

            if (taken)
            {
                live?.selfChanged(target.id, 'shop');
            }

            if (worn.some((slot) => slot.startsWith('profile.')))
            {
                await courtesy('profile look', () => ringProfile(target.id));
            }

            return await personOf(handle);
        }
    };
}
