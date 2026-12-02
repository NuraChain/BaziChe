import { createStore, createResource, createSignal, untrack, type Getter } from 'azerothjs';

import type { GroupSwitches } from '../../../../../backend/src/contract.ts';
import { ApiError, client, type GroupLinkFace, type GroupPrivacy, type GroupSummary } from '../../../shared/api/api.ts';
import type { Person } from '../../../shared/data/person.ts';
import { readingOf, type Reading } from '../../../shared/lib/reading.ts';
import { useAccount } from '../../account/stores/account.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useRealtime } from '../../../shared/api/realtime.store.ts';

export interface GroupDraft
{
    name: string;
    blurb: string;
    crest: string;
    hue: number;
    game: string;
    privacy: GroupPrivacy;

    /** A picture uploaded here, by its address; on an edit empty takes it away and absent leaves it. */
    photo?: string;
}

/** A group as it is made: what an edit changes, and who is in it beside its owner and what they may do, which start as the server starts them. */
export interface NewGroup extends GroupDraft
{
    /** Friends, by handle. */
    members?: string[];
    switches?: GroupSwitches;
    approval?: boolean;
}

export interface GroupsApi
{
    /** Every group this account is in. Read on boot, because the shell counts them. */
    mine: Getter<GroupSummary[]>;
    loading: Getter<boolean>;
    failed: Getter<unknown>;

    /** Groups this account is not in. Lazy: only the discover page ever shows them. */
    elsewhere: Getter<GroupSummary[]>;
    want(): void;

    reading(what: 'mine' | 'elsewhere'): Reading;
    failure(what: 'mine' | 'elsewhere'): unknown;

    /** One group by slug, from whichever list already holds it. */
    byId(slug: string): GroupSummary | undefined;

    /** The group a conversation belongs to, for the chat header. */
    forConversation(conversationId: string): GroupSummary | undefined;

    open(slug: string): void;
    close(): void;
    openId: Getter<string>;
    viewing: Getter<GroupSummary | null>;
    viewLoading: Getter<boolean>;
    viewFailed: Getter<unknown>;

    create(draft: NewGroup): Promise<GroupSummary>;
    edit(slug: string, draft: Omit<GroupDraft, 'hue'>): Promise<GroupSummary>;
    /** Joins, or asks to where the group asks first: the group answered says which. */
    join(slug: string): Promise<GroupSummary>;

    /** Takes back a request to join that nobody has answered yet. */
    withdraw(slug: string): Promise<void>;

    /** The reader's friends the group could take in, as the server answers whoever may add somebody: nobody in it or kept out of it. */
    addable(slug: string): Promise<Person[]>;

    /** What an invitation link opens and where the reader stands with it, or null for a link that no longer works. */
    byLink(token: string): Promise<GroupLinkFace | null>;

    /** Comes in through a link: seated, or asked where the link asks first. */
    joinByLink(token: string): Promise<GroupLinkFace>;

    withdrawByLink(token: string): Promise<GroupLinkFace>;

    /** What members may do and whether joining asks first, as a whole: the owner's to set. */
    permissions(slug: string, wanted: { switches: GroupSwitches; approval: boolean }): Promise<GroupSummary>;
    leave(slug: string): Promise<void>;
    add(slug: string, handle: string): Promise<void>;
    remove(slug: string, handle: string): Promise<void>;
    transfer(slug: string, handle: string): Promise<void>;

    refresh(): Promise<void>;
    start(): () => void;
    stop(): void;
    reset(): void;
}

/**
 * Groups, according to the SERVER.
 *
 * A group is named by its slug everywhere in this store, because that is what the url carries and
 * what the api takes - the same rule people follow with handles. There is no local copy of a
 * group any more: the mock's five were a fixture, and every one of them is now a row.
 */
export const useGroups = createStore((): GroupsApi =>
{
    const account = useAccount();
    const people = usePeople();

    const who = () => account.user()?.id ?? null;

    const [openId, setOpenId] = createSignal('');
    const [wanted, setWanted] = createSignal(false);

    /** A list of groups, whose cards draw their faces by name. */
    const faced = (read: { groups: GroupSummary[] }) =>
    {
        void people.want(read.groups.flatMap((group) => group.faces));
        return read;
    };

    const mine = createResource(who, async () => faced(await client.groups.mine()), { name: 'groups.mine' });

    const elsewhere = createResource(
        () => (wanted() ? who() : null),
        async () => faced(await client.groups.discover()),
        { name: 'groups.discover' }
    );

    /**
     * The open group, fetched by slug.
     *
     * Separate from the list rather than filtered out of it, because a group page can be opened
     * for a group this account is not in - that is what discover leads to.
     */
    const viewing = createResource(
        () => (openId() === '' ? null : { slug: openId(), who: who() }),
        async (current) =>
        {
            try
            {
                const group = await client.groups.view({ params: { slug: current.slug } });

                void people.want(group.faces);
                return group;
            }
            catch (error)
            {
                // A slug nobody has claimed is not a failure to load, it is an answer: there is
                // no group there. The page says so plainly instead of offering to try again,
                // which would try the same missing thing.
                if (error instanceof ApiError && error.status === 404)
                {
                    return null;
                }
                throw error;
            }
        },
        { name: 'groups.view' }
    );

    let inFlight: Promise<void> = Promise.resolve();

    const queue = (work: () => Promise<unknown>) =>
    {
        inFlight = inFlight.catch(() => undefined).then(async () =>
        {
            await work();
        });
        return inFlight;
    };

    const revalidate = () => queue(async () =>
    {
        await Promise.all([
            mine.refetch(),
            untrack(openId) === '' ? Promise.resolve() : viewing.refetch(),
            untrack(wanted) ? elsewhere.refetch() : Promise.resolve()
        ]);
    });

    const listed = (): GroupSummary[] => mine.data()?.groups ?? [];

    const others = (): GroupSummary[] => elsewhere.data()?.groups ?? [];

    const reads = { mine, elsewhere };

    return {
        mine: listed,
        loading: () => mine.loading(),
        failed: () => mine.error(),

        elsewhere: others,

        want()
        {
            if (!untrack(wanted))
            {
                setWanted(true);
            }
        },

        reading: (what) => readingOf(reads[what]),
        failure: (what) => reads[what].error(),

        byId: (slug) => listed().find((group) => group.id === slug) ?? others().find((group) => group.id === slug),

        forConversation: (conversationId) => listed().find((group) => group.conversationId === conversationId),

        open: (slug) => setOpenId(slug),
        close: () => setOpenId(''),
        openId,
        viewing: () => viewing.data() ?? null,
        viewLoading: () => viewing.loading(),
        viewFailed: () => viewing.error(),

        async create(draft)
        {
            const made = await client.groups.create({ input: draft });
            await revalidate();
            return made;
        },

        async edit(slug, draft)
        {
            const saved = await client.groups.edit({ params: { slug }, input: draft });
            await revalidate();
            return saved;
        },

        async join(slug)
        {
            const joined = await client.groups.join({ params: { slug } });
            await revalidate();
            return joined;
        },

        async withdraw(slug)
        {
            await client.groups.withdraw({ params: { slug } });
            await revalidate();
        },

        async addable(slug)
        {
            return (await client.groups.addable({ params: { slug } })).people;
        },

        async byLink(token)
        {
            try
            {
                return await client.groupLinks.face({ params: { token } });
            }
            catch (error)
            {
                if (error instanceof ApiError && error.status === 404)
                {
                    return null;
                }
                throw error;
            }
        },

        async joinByLink(token)
        {
            const face = await client.groupLinks.join({ params: { token } });
            await revalidate();
            return face;
        },

        async withdrawByLink(token)
        {
            return client.groupLinks.withdraw({ params: { token } });
        },

        async permissions(slug, wanted)
        {
            const saved = await client.groups.permissions({ params: { slug }, input: { switches: { ...wanted.switches }, approval: wanted.approval } });
            await revalidate();
            return saved;
        },

        async leave(slug)
        {
            await client.groups.leave({ params: { slug } });

            // The group may be gone entirely - the last member out takes it - so the open view is
            // dropped rather than refetched into a 404.
            if (untrack(openId) === slug)
            {
                setOpenId('');
            }
            await revalidate();
        },

        async add(slug, handle)
        {
            await client.groups.add({ params: { slug }, input: { id: handle } });
            await revalidate();
        },

        async remove(slug, handle)
        {
            await client.groups.remove({ params: { slug }, input: { id: handle } });
            await revalidate();
        },

        async transfer(slug, handle)
        {
            await client.groups.transfer({ params: { slug }, input: { id: handle } });
            await revalidate();
        },

        refresh: revalidate,

        /**
         * A group change rings the SOCIAL doorbell.
         *
         * Nothing new is on the wire for it: joining a group moves a relationship and moves a
         * thread, and both scopes already exist. A third scope would be new vocabulary for
         * information the other two already carry.
         */
        start()
        {
            return useRealtime().onNudge((scope) =>
            {
                if (scope === 'social')
                {
                    void revalidate().catch(() => undefined);
                }
            });
        },

        stop: () => undefined,

        reset()
        {
            setOpenId('');
            setWanted(false);
            inFlight = Promise.resolve();
            void mine.refetch();
        }
    };
});
