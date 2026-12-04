import { createMemo, Show, h, For, componentScope } from 'azerothjs';

import FriendRow from './friend-row.component.ts';
import Button from '../../../shared/ui/button.ts';
import EmptyState from '../../../shared/ui/empty-state.ts';
import ErrorState from '../../../shared/ui/error-state.ts';
import Skeleton from '../../../shared/ui/skeleton.ts';
import { usePeople } from '../stores/people.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useSocial } from '../stores/social.store.ts';
import { attempt } from '../../../shared/lib/attempt.ts';

/** Friend requests, the ones the reader was sent over the ones they sent, as the Requests tab of Chats. */
export default function FriendRequests(props: { pane?: boolean } = {})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const social = useSocial();
        const people = usePeople();
        const graph = createMemo(() => social.reading('graph'));
        const incoming = createMemo(() => social.incoming());
        const outgoing = createMemo(() => social.outgoing());
        const asked = createMemo(() => incoming().length > 0 || outgoing().length > 0);

        return h('div', { class: () => props.pane === true ? 'px-2 pb-3' : '' },
            Show({
                get when() { return graph() === 'reading'; },
                children: () => h('div', { class: 'flex flex-col divide-y divide-line rounded-panel border border-line bg-field px-3', 'data-reading': true },
                    h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                    Skeleton({ avatar: true, class: 'py-3' }),
                    Skeleton({ avatar: true, class: 'py-3' })
                )
            }),
            Show({
                get when() { return graph() === 'failed'; },
                children: () => ErrorState({ get error() { return social.failure('graph'); }, onRetry: () => void social.refresh(), class: 'py-10' })
            }),
            Show({
                get when() { return graph() === 'read'; },
                children: () => Show({
                    get when() { return asked(); },
                    fallback: () => EmptyState({
                        icon: 'friend-add',
                        get title() { return locale.t('friends.empty.requests'); },
                        class: 'py-10'
                    }),
                    children: () => h('div', { class: 'flex flex-col gap-6' },
                        Show({
                            get when() { return incoming().length > 0; },
                            children: () => h('ul',
                                {
                                    class: 'flex flex-col divide-y divide-line rounded-panel border border-line bg-field px-2',
                                    'aria-label': () => locale.t('friends.requests.incoming')
                                },
                                For({
                                    get each() { return incoming(); },
                                    key: (request) => request.id,
                                    children: (request) => h('li', {},
                                        Show({
                                            get when() { return people.byHandle(request().from); },
                                            children: (sender) => FriendRow({
                                                get person() { return sender(); },
                                                get subtitle() { return `${ locale.t('friends.requests.incoming') } · ${ locale.relative(request().at) }`; },
                                                get actions()
                                                {
                                                    return [
                                                        Button({
                                                            variant: 'primary',
                                                            size: 'sm',
                                                            class: 'whitespace-nowrap',
                                                            onClick: () => void attempt(social.accept(request().id)),
                                                            children: () => locale.t('person.accept')
                                                        }),
                                                        Button({
                                                            variant: 'ghost',
                                                            size: 'sm',
                                                            class: 'whitespace-nowrap',
                                                            onClick: () => void attempt(social.decline(request().id)),
                                                            children: () => locale.t('person.decline')
                                                        })
                                                    ];
                                                }
                                            })
                                        })
                                    )
                                })
                            )
                        }),
                        Show({
                            get when() { return outgoing().length > 0; },
                            children: () => h('ul',
                                {
                                    class: 'flex flex-col divide-y divide-line rounded-panel border border-line bg-field px-2',
                                    'aria-label': () => locale.t('friends.requests.outgoing')
                                },
                                For({
                                    get each() { return outgoing(); },
                                    key: (request) => request.id,
                                    children: (request) => h('li', {},
                                        Show({
                                            get when() { return people.byHandle(request().to); },
                                            children: (sent) => FriendRow({
                                                get person() { return sent(); },
                                                get subtitle() { return `${ locale.t('friends.requests.outgoing') } · ${ locale.relative(request().at) }`; },
                                                get actions()
                                                {
                                                    return Button({
                                                        variant: 'ghost',
                                                        size: 'sm',
                                                        class: 'whitespace-nowrap',
                                                        onClick: () => void attempt(social.withdraw(request().to)),
                                                        children: () => locale.t('person.withdraw')
                                                    });
                                                }
                                            })
                                        })
                                    )
                                })
                            )
                        })
                    )
                })
            })
        );
    });
}
