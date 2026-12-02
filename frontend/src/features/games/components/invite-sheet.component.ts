import { createSignal, createMemo, createEffect, h, Show, For, componentScope } from 'azerothjs';

import type { Person } from '../../../shared/data/person.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { useSocial } from '../../social/stores/social.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useAccount } from '../../account/stores/account.store.ts';
import { useLobby } from '../stores/lobby.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import { usePresence } from '../../social/stores/presence.store.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import EmptyState from '../../../shared/ui/empty-state.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import SearchInput from '../../../shared/ui/search-input.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import { namesOf, narrowed } from '../../../shared/lib/search.service.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { whyRefused } from '../lib/open-table.ts';

interface Invitee
{
    handle: string;
    person: Person | null;
}

export default function InviteSheet(props: OverlayProps & { tableId: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const account = useAccount();
        const presence = usePresence();
        const lobby = useLobby();
        const people = usePeople();
        const social = useSocial();
        const [query, setQuery] = createSignal('');
        const returning = createMemo(() => ((): Invitee[] =>
        {
            const handles = lobby.table()?.keptOut ?? [];

            return narrowed(
                handles.map((handle) => ({ handle, person: people.byHandle(handle) })),
                query(),
                (invitee) => namesOf({ displayName: invitee.person?.displayName ?? '', handle: invitee.handle })
            );
        })());
        const candidates = createMemo(() => ((): Invitee[] =>
        {
            const user = account.user();
            if (user === null)
            {
                return [];
            }
            const table = lobby.table();
            const taken = new Set([...(table?.chairs ?? []).flatMap((chair) => [chair.who, chair.invited]), ...(table?.keptOut ?? [])]
                .filter((handle): handle is string => handle !== undefined));
            const found = narrowed(social.friends()
                .map((handle) => people.byHandle(handle))
                .filter((person): person is Person => person !== null && !taken.has(person.id)), query(), namesOf);
            const rank = (person: Person): number => (presence.isOnline(person.id) ? 0 : 1);
            return found.sort((a, b) => rank(a) - rank(b)).map((person) => ({ handle: person.handle, person }));
        })());
        const groups = createMemo(() => [
            { key: 'kept-out', says: locale.t('play.lobby.keptOut'), people: returning() },
            { key: 'friends', says: locale.t('app.nav.friends'), people: candidates() }
        ].filter((group) => group.people.length > 0));
        const listed = createMemo(() => groups().length > 0);
        const headed = createMemo(() => returning().length > 0);
        const nobody = createMemo(() => locale.t(query().trim() !== ''
            ? 'create.noFriends'
            : (social.friends().length === 0 ? 'create.friendless' : 'create.noneLeft')));
        const graph = createMemo(() => social.reading('graph'));
        const graphReading = createMemo(() => graph() === 'reading');
        const graphFailed = createMemo(() => graph() === 'failed');
        const quiet = createMemo(() => !listed() && graph() === 'read');
        createEffect(() => {
            const handles = lobby.table()?.keptOut ?? [];

            if (handles.length > 0)
            {
                void people.want(handles);
            }
        });

        return h('div', { class: 'flex max-h-[inherit] min-h-0 flex-col' },
            h('header', { class: 'flex items-center justify-between gap-3 px-5 pb-2 pt-4' },
                h('h2', { class: 'title text-ui-xl text-text' }, () => locale.t('play.lobby.invite')),
                IconButton({
                    icon: 'close',
                    get label() { return locale.t('common.close'); },
                    variant: 'ghost',
                    onClick: () => props.close()
                })
            ),
            h('div', { class: 'px-5 pb-3' },
                SearchInput({
                    get value() { return query(); },
                    onInput: (value) => setQuery.set(value),
                    get placeholder() { return locale.t('create.search'); },
                    get label() { return locale.t('create.search'); },
                    autofocus: true
                })
            ),
            Show({
                get when() { return quiet(); },
                children: () => EmptyState({ icon: 'people', get title() { return nobody(); }, class: 'pb-8' })
            }),
            Show({
                get when() { return listed(); },
                children: () => h('div',
                    {
                        class: 'overflow-y-auto overscroll-contain [touch-action:pan-y] min-block-0 flex flex-col gap-3 px-3 pb-4'
                    },
                    For({
                        get each() { return groups(); },
                        key: (group) => group.key,
                        children: (group) => h('div', { class: 'flex flex-col gap-1' },
                            Show({
                                get when() { return headed(); },
                                children: () => h('p', { class: 'label px-2 text-ui-xs text-faint', 'aria-hidden': 'true' },
                                    () => group().says
                                )
                            }),
                            h('ul', { class: 'flex flex-col gap-0.5', 'aria-label': () => group().says },
                                For({
                                    get each() { return group().people; },
                                    key: (invitee) => invitee.handle,
                                    children: (invitee) => h('li', {},
                                        h('button',
                                            {
                                                type: 'button',
                                                class: 'flex min-h-13 coarse:min-h-14 w-full cursor-pointer items-center gap-3 rounded-tile px-2 py-2 text-start transition-colors hover:bg-raised/70',
                                                onClick: () =>
                                                {
                                                    void attempt(
                                                        lobby.invite(props.tableId, invitee().handle),
                                                        locale.t('play.lobby.inviteSent', { name: invitee().person?.displayName ?? invitee().handle }),
                                                        (error) => whyRefused(error, 'common.actionFailed')
                                                    );
                                                    props.close(invitee().handle);
                                                }
                                            },
                                            Avatar({
                                                get person() { return invitee().person; },
                                                size: 'md',
                                                get presence() { return presence.dot(invitee().handle); }
                                            }),
                                            h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                                                h('span',
                                                    {
                                                        class: 'truncate text-ui-base font-semibold text-text',
                                                        dir: 'auto'
                                                    },
                                                    () =>
                                                    {
                                                        const inviteeNow = invitee();
                                                        return inviteeNow.person?.displayName ?? inviteeNow.handle;
                                                    }
                                                ),
                                                h('span', { class: 'truncate text-ui-xs text-muted', dir: 'ltr' },
                                                    '@',
                                                    () => invitee().handle
                                                )
                                            ),
                                            h('span',
                                                {
                                                    class: 'flex items-center gap-1 text-ui-sm font-semibold text-accent'
                                                },
                                                Icon({ name: 'invite', get size() { return 15; } }),
                                                () => locale.t('play.lobby.invite')
                                            )
                                        )
                                    )
                                })
                            )
                        )
                    })
                )
            }),
            Show({
                get when() { return graphReading(); },
                children: () => h('div', { class: 'flex flex-col px-5 pb-4', 'data-reading': true },
                    h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                    Skeleton({ avatar: true, get lines() { return 2; }, class: 'py-2' }),
                    Skeleton({ avatar: true, get lines() { return 2; }, class: 'py-2' })
                )
            }),
            Show({
                get when() { return graphFailed(); },
                children: () => ErrorState({
                    compact: true,
                    get error() { return social.failure('graph'); },
                    onRetry: () => void social.refresh(),
                    class: 'px-5 pb-4'
                })
            })
        );
    });
}
