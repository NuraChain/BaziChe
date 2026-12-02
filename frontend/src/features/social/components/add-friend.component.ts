import { untrack, createSignal, createMemo, createEffect, onMount, h, Show, For, componentScope } from 'azerothjs';

import { SEARCH_FROM, searchNeedle } from '../../../../../backend/src/contract.ts';
import { client } from '../../../shared/api/api.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import { SEARCH_PAUSE_MS } from '../../../shared/lib/search.service.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import { usePeople } from '../stores/people.store.ts';
import { usePresence } from '../stores/presence.store.ts';
import { useSocial } from '../stores/social.store.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import SearchInput from '../../../shared/ui/search-input.component.ts';
import Spinner from '../../../shared/ui/spinner.component.ts';

export default function AddFriend(props: OverlayProps)
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const social = useSocial();
        const people = usePeople();
        const presence = usePresence();
        const [query, setQuery] = createSignal('');
        const [found, setFound] = createSignal<string[]>([]);
        const [answered, setAnswered] = createSignal('');
        const [looking, setLooking] = createSignal(false);
        const [failed, setFailed] = createSignal(false);
        let pause: (() => void) | null = null;

        let turn = 0;
        const needle = createMemo(() => searchNeedle(query().replace(/^\s*@/, '')));
        const enough = createMemo(() => [...needle()].length >= SEARCH_FROM);
        const listed = createMemo(() => enough() && !failed() && found().length > 0);
        const waiting = createMemo(() => enough() && !failed() && found().length === 0 && looking());
        const nobody = createMemo(() => enough() && !failed() && found().length === 0 && !looking() && answered() === needle());
        const look = (words: string) =>
        {
            turn += 1;

            const mine = turn;

            setLooking.set(true);
            setFailed.set(false);

            void client.social.search({ query: { q: words } }).then((answer) =>
            {
                if (mine !== turn)
                {
                    return;
                }

                people.remember(answer.people);
                setFound.set(answer.people.map((person) => person.handle));
                setAnswered.set(words);
                setLooking.set(false);
            }).catch(() =>
            {
                if (mine === turn)
                {
                    setFailed.set(true);
                    setLooking.set(false);
                }
            });
        };
        createEffect(() => {
            const words = needle();
            const ready = enough();

            pause?.();
            pause = null;
            turn += 1;
            setFailed.set(false);

            if (!ready)
            {
                setFound.set([]);
                setAnswered.set('');
                setLooking.set(false);
                return;
            }

            setLooking.set(true);
            pause = runtime().clock.after(SEARCH_PAUSE_MS, () => look(words));
        });
        onMount(() => {
            return () =>
            {
                pause?.();
                turn += 1;
            };
        });
        const add = (handle: string) => void attempt(social.add(handle), locale.t('person.added'));

        const accept = (handle: string) =>
        {
            const request = untrack(social.incoming).find((one) => one.from === handle);

            if (request !== undefined)
            {
                void attempt(social.accept(request.id));
            }
        };

        const enter = () =>
        {
            if (answered() === needle() && found().includes(needle()) && social.relation(needle()) === 'none')
            {
                add(needle());
            }
        };

        return h('div', { class: 'flex max-h-[inherit] min-h-0 flex-col' },
            h('header', { class: 'flex items-center justify-between gap-3 px-5 pb-2 pt-4' },
                h('h2', { class: 'title text-ui-xl text-text' }, () => locale.t('friends.add.title')),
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
                    get placeholder() { return locale.t('friends.add.placeholder'); },
                    get label() { return locale.t('friends.add.placeholder'); },
                    autofocus: true,
                    get onEnter() { return enter; }
                })
            ),
            h('div',
                {
                    class: 'overflow-y-auto overscroll-contain [touch-action:pan-y] min-block-0 px-3 pb-4',
                    'aria-live': 'polite'
                },
                Show({
                    get when() { return !enough(); },
                    children: () => h('p', { class: 'px-2 pb-2 text-ui-sm text-muted' },
                        () => locale.t('friends.add.hint')
                    )
                }),
                Show({
                    get when() { return enough() && failed(); },
                    children: () => h('div', { class: 'flex flex-col items-start gap-3 px-2 pb-2' },
                        h('p', { class: 'text-ui-sm text-muted', role: 'alert' }, () => locale.t('search.peopleFailed')),
                        Button({
                            variant: 'secondary',
                            size: 'sm',
                            leading: 'refresh',
                            onClick: () => look(needle()),
                            children: () => locale.t('common.retry')
                        })
                    )
                }),
                Show({
                    get when() { return waiting(); },
                    children: () => h('p', { class: 'flex items-center gap-2 px-2 pb-2 text-ui-sm text-muted' },
                        Spinner({ get size() { return 14; } }),
                        () => locale.t('search.searching')
                    )
                }),
                Show({
                    get when() { return nobody(); },
                    children: () => h('p', { class: 'px-2 pb-2 text-ui-sm text-muted' },
                        () => locale.t('friends.add.nobody', { query: query().trim() })
                    )
                }),
                Show({
                    get when() { return listed(); },
                    children: () => h('ul',
                        {
                            'data-found': true,
                            class: 'flex flex-col gap-0.5',
                            'aria-label': () => locale.t('friends.add.found')
                        },
                        For({
                            get each() { return found(); },
                            key: (handle) => handle,
                            children: (handle) => h('li', { class: 'flex min-h-14 items-center gap-3 rounded-tile px-2 py-2' },
                                Avatar({
                                    get person() { return people.byHandle(handle()); },
                                    size: 'md',
                                    get presence() { return presence.dot(handle()); }
                                }),
                                h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                                    h('span', { class: 'truncate text-ui-base font-semibold text-text', dir: 'auto' },
                                        () =>
                                        {
                                            const handleNow = handle();
                                            return people.byHandle(handleNow)?.displayName ?? handleNow;
                                        }
                                    ),
                                    h('span', { class: 'truncate text-ui-xs text-muted', dir: 'ltr' },
                                        '@',
                                        () => handle()
                                    )
                                ),
                                Show({
                                    get when() { return social.relation(handle()) === 'none'; },
                                    children: () => Button({
                                        variant: 'primary',
                                        size: 'sm',
                                        leading: 'friend-add',
                                        class: 'shrink-0 whitespace-nowrap',
                                        onClick: () => add(handle()),
                                        children: () => locale.t('person.add')
                                    })
                                }),
                                Show({
                                    get when() { return social.relation(handle()) === 'incoming'; },
                                    children: () => Button({
                                        variant: 'primary',
                                        size: 'sm',
                                        class: 'shrink-0 whitespace-nowrap',
                                        onClick: () => accept(handle()),
                                        children: () => locale.t('person.accept')
                                    })
                                }),
                                Show({
                                    get when()
                                    {
                                        const handleNow = handle();
                                        return social.relation(handleNow) === 'friend' || social.relation(handleNow) === 'outgoing';
                                    },
                                    children: () => h('span',
                                        {
                                            class: 'flex shrink-0 items-center gap-1.5 text-ui-sm font-semibold text-muted'
                                        },
                                        Icon({
                                            get name()
                                            {
                                                return social.relation(handle()) === 'friend' ? 'friend-check' : 'clock';
                                            },
                                            get size() { return 15; }
                                        }),
                                        () => locale.t(
                                            social.relation(handle()) === 'friend' ? 'person.friends' : 'person.added'
                                        )
                                    )
                                })
                            )
                        })
                    )
                })
            )
        );
    });
}
