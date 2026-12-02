import { createResource, untrack, useHead, useNavigate, useParams, createSignal, createMemo, h, Show, componentScope } from 'azerothjs';

import type { GroupLinkFace } from '../../../shared/api/api.ts';
import Page from '../../../shared/ui/page.component.ts';
import GroupCrest from '../components/group-crest.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import EmptyState from '../../../shared/ui/empty-state.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import type { GameId } from '../../../shared/data/games.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { whyGroup } from '../lib/group-refusal.ts';
import { useCatalogue } from '../../games/stores/catalogue.store.ts';
import { useGroups } from '../stores/groups.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';

/**
 * The page a group's invitation link opens: the group as the link shows it, and the way in it offers.
 *
 * For a private group the link is the only way a stranger sees its name, so everything here is the
 * link's own read and nothing is the group's. A link that no longer works says so whatever ended it;
 * a read that failed says why and is asked again. Asking to join and taking it back show at the
 * press; joining waits for the server, because what it opens is the group's own page.
 */
export default function GroupLinkPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const groups = useGroups();
        const toasts = useToasts();
        const catalogue = useCatalogue();
        const params = useParams();
        const { navigate } = useNavigate();

        const token = untrack(() => params().token ?? '');

        const read = createResource(() => token, (asked) => groups.byLink(asked), { name: 'groups.byLink' });

        /** The answer to the last press, or what it is expected to be while it is out: newer than the read. */
        const [said, setSaid] = createSignal(null as GroupLinkFace | null);
        const [pending, setPending] = createSignal(false);
        const face = createMemo(() => said() ?? read.data() ?? null);
        const gone = createMemo(() => said() === null && read.data() === null);
        const failed = createMemo(() => face() === null && !gone() && read.error() !== null);
        const loading = createMemo(() => face() === null && !gone() && !failed());
        const name = createMemo(() => face()?.group.name ?? '');
        const blurb = createMemo(() => face()?.group.blurb ?? '');
        const blurbed = createMemo(() => blurb() !== '');
        const count = createMemo(() => face()?.group.memberCount ?? 0);
        const closedDoors = createMemo(() => face()?.group.privacy === 'private');
        const game = createMemo(() => (face()?.group.game ?? null) as GameId | null);
        const member = createMemo(() => face()?.can === 'member');
        const joinable = createMemo(() => face()?.can === 'join');
        const askable = createMemo(() => face()?.can === 'request');
        const asked = createMemo(() => face()?.can === 'requested');
        const banned = createMemo(() => face()?.can === 'banned');
        const askedWords = createMemo(() => locale.t('groups.asked', { name: name() }));
        const groupPath = createMemo(() => `/app/groups/${ face()?.group.slug ?? '' }`);
        useHead({ title: () => (face() === null ? locale.t('groups.linkPageHead') : locale.t('groups.linkPageTitle', { name: name() })) });

        /** A press the server refused: said in the group's words, and the link read again for where the reader stands now. */
        const refused = (error: unknown) =>
        {
            setSaid.set(null);
            toasts.show({ kind: 'warning', text: locale.t(whyGroup(error)), dedupe: 'group-link' });
            void read.refetch();
        };

        /** In: the group's own page once the server has seated the reader, or the request it made instead. */
        const landed = (answer: GroupLinkFace) =>
        {
            setSaid.set(answer);
            if (answer.can === 'member')
            {
                toasts.show({ kind: 'success', text: locale.t('groups.joined', { name: answer.group.name }), dedupe: 'group-link' });
                navigate(`/app/groups/${ answer.group.slug }`);
                return;
            }
            if (answer.can === 'requested')
            {
                toasts.show({ kind: 'success', text: locale.t('groups.requestSent'), dedupe: 'group-link' });
            }
        };

        const join = (guess: GroupLinkFace['can'] | null) =>
        {
            const before = face();
            if (before === null || pending())
            {
                return;
            }

            setPending.set(true);
            if (guess !== null)
            {
                setSaid.set({ ...before, can: guess });
            }
            void groups.joinByLink(token).then(landed, refused).finally(() => setPending.set(false));
        };

        const withdraw = () =>
        {
            const before = face();
            if (before === null || pending())
            {
                return;
            }

            setPending.set(true);
            setSaid.set({ ...before, can: 'request' });
            void groups.withdrawByLink(token).then(
                (answer) =>
                {
                    setSaid.set(answer);
                    toasts.show({ kind: 'success', text: locale.t('groups.withdrawn', { name: answer.group.name }), dedupe: 'group-link' });
                },
                refused
            ).finally(() => setPending.set(false));
        };

        return Page({
            width: 'narrow',
            children: () => h('div', { class: 'flex flex-col gap-6 py-2' },
                Show({
                    get when() { return loading(); },
                    children: () => h('div',
                        {
                            class: 'flex flex-col items-center gap-4 rounded-hero border border-line bg-field p-6',
                            'data-reading': true
                        },
                        h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                        Skeleton({ class: 'h-20 w-20 rounded-tile' }),
                        Skeleton({ get lines() { return 3; }, class: 'w-full max-w-xs' })
                    )
                }),
                Show({
                    get when() { return failed(); },
                    children: () => ErrorState({
                        get error() { return read.error(); },
                        onRetry: () => void read.refetch(),
                        class: 'py-12'
                    })
                }),
                Show({
                    get when() { return gone(); },
                    children: () => EmptyState({
                        icon: 'invite',
                        heading: true,
                        get title() { return locale.t('groups.linkPageDead'); },
                        get lead() { return locale.t('groups.linkPageDeadLead'); },
                        get action() { return locale.t('groups.mine'); },
                        to: '/app/friends?tab=groups',
                        class: 'py-12'
                    })
                }),
                Show({
                    get when() { return face(); },
                    children: (shown) => h('section',
                        {
                            class: 'hero-surface relative overflow-hidden rounded-hero p-6 @xl:p-8',
                            'aria-labelledby': 'link-group-name',
                            'data-link-face': true
                        },
                        h('div', { class: 'relative flex flex-col items-center gap-5 text-center' },
                            GroupCrest({
                                get crest() { return shown().group.crest; },
                                get hue() { return shown().group.hue; },
                                get photo() { return shown().group.photo; },
                                size: 'lg'
                            }),
                            h('div', { class: 'flex flex-col items-center gap-1.5' },
                                h('p', { class: 'text-ui-sm font-semibold text-accent' },
                                    () => locale.t('groups.linkPageEyebrow')
                                ),
                                h('h1',
                                    {
                                        id: 'link-group-name',
                                        class: 'title text-balance text-ui-2xl @xl:text-ui-3xl',
                                        dir: 'auto'
                                    },
                                    () => name()
                                ),
                                Show({
                                    get when() { return blurbed(); },
                                    children: () => h('p', { class: 'max-w-[46ch] text-balance text-ui-md text-muted', dir: 'auto' },
                                        () => blurb()
                                    )
                                }),
                                h('p', { class: 'facts justify-center text-ui-sm text-muted' },
                                    h('span', {},
                                        h('span', { class: 'tally' }, () => locale.n(count())),
                                        ' ',
                                        () => locale.plural('groups.membersLabel', count())
                                    ),
                                    Show({
                                        get when() { return closedDoors(); },
                                        children: () => h('span', { class: 'flex items-center gap-1' },
                                            Icon({ name: 'lock', get size() { return 13; } }),
                                            () => locale.t('groups.private')
                                        )
                                    }),
                                    Show({
                                        get when() { return game(); },
                                        children: (played) => h('span', {},
                                            () => locale.t(catalogue.byId(played()).nameKey)
                                        )
                                    })
                                )
                            ),
                            h('div', { class: 'flex w-full max-w-xs flex-col gap-2' },
                                Show({
                                    get when() { return member(); },
                                    children: () => h('div', { class: 'flex flex-col gap-2', 'data-member': true },
                                        h('p', { class: 'text-ui-sm text-muted' },
                                            () => locale.t('groups.linkPageMember')
                                        ),
                                        Button({
                                            variant: 'primary',
                                            leading: 'people',
                                            block: true,
                                            get to() { return groupPath(); },
                                            children: () => locale.t('groups.linkPageOpen')
                                        })
                                    )
                                }),
                                Show({
                                    get when() { return joinable(); },
                                    children: () => Button({
                                        variant: 'primary',
                                        leading: 'friend-add',
                                        block: true,
                                        get loading() { return pending(); },
                                        onClick: () => join(null),
                                        children: () => locale.t('groups.join')
                                    })
                                }),
                                Show({
                                    get when() { return askable(); },
                                    children: () => Button({
                                        variant: 'primary',
                                        leading: 'friend-add',
                                        block: true,
                                        onClick: () => join('requested'),
                                        children: () => locale.t('groups.requestJoin')
                                    })
                                }),
                                Show({
                                    get when() { return asked(); },
                                    children: () => h('div', { class: 'flex flex-col gap-2', 'data-asked': true },
                                        h('p', { class: 'text-ui-sm text-muted', dir: 'auto' }, () => askedWords()),
                                        Button({
                                            variant: 'outline',
                                            block: true,
                                            get onClick() { return withdraw; },
                                            children: () => locale.t('groups.withdraw')
                                        })
                                    )
                                }),
                                Show({
                                    get when() { return banned(); },
                                    children: () => h('p', { class: 'text-ui-sm text-danger', 'data-banned': true },
                                        () => locale.t('group.refused.group-banned')
                                    )
                                })
                            )
                        )
                    )
                })
            )
        });
    });
}
