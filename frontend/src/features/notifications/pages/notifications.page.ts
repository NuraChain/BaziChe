import LoadMore from '../../../shared/ui/load-more.component.ts';
import { useHead, useNavigate, createMemo, createSignal, onMount, createEffect, Show, h, For, componentScope } from 'azerothjs';

import Page from '../../../shared/ui/page.component.ts';
import PageHeader from '../../../shared/ui/page-header.component.ts';
import NotificationRow from '../components/notification-row.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import EmptyState from '../../../shared/ui/empty-state.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import FilterBar from '../../../shared/ui/filter-bar.component.ts';
import { NOTICES, type Notice } from '../../../../../backend/src/contract.ts';
import SectionHeading from '../../../shared/ui/section-heading.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import type { Notification } from '../../../shared/api/api.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { targetOf } from '../lib/notifications.ts';
import { useAddress } from '../../../shared/lib/page-param.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import { FIRST_CHIP, keyboardTo } from '../../../shared/lib/way-back.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useNotifications } from '../stores/notifications.store.ts';

export default function NotificationsPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const notifications = useNotifications();
        const { navigate } = useNavigate();

        useHead({ title: () => locale.t('app.nav.notifications') });
        const items = createMemo(() => notifications.items());
        const kind = createMemo(() => notifications.notice());
        const [loadingMore, setLoadingMore] = createSignal(false);
        const more = () =>
        {
            setLoadingMore.set(true);
            void notifications.more().finally(() => setLoadingMore.set(false));
        };
        const kinds = createMemo(() => [ 'all', ...NOTICES ].map((id) => ({ id, label: locale.t(`notifications.kind.${ id as Notice | 'all' }`) })));
        const address = useAddress();

        const choose = (id: string) =>
        {
            notifications.only(NOTICES.find((one) => one === id) ?? null);
            address.write({ kind: id === 'all' ? '' : id });
        };

        let filters: HTMLElement | null = null;

        const showAll = () =>
        {
            keyboardTo(filters, FIRST_CHIP);
            choose('all');
        };
        onMount(() => {
            notifications.only(NOTICES.find((one) => one === address.text('kind')) ?? null);
            return () => notifications.only(null);
        });
        const dayStart = createMemo(() => (() =>
        {
            const reference = new Date(runtime().clock.now());
            reference.setHours(0, 0, 0, 0);
            return reference.getTime();
        })());
        const today = createMemo(() => items().filter((item) => Date.parse(item.at) >= dayStart()));
        const earlier = createMemo(() => items().filter((item) => Date.parse(item.at) < dayStart()));
        const listed = createMemo(() => items().length > 0);
        const read = createMemo(() => notifications.reading());
        const waiting = createMemo(() => read() === 'reading');
        const refused = createMemo(() => read() === 'failed');
        const quiet = createMemo(() => read() === 'read' && !listed());
        /** Kept once drawn: a kind changed reads the list again, and a bar that went with the list took the chip from under the reader. */
        const [filterable, setFilterable] = createSignal(false);
        createEffect(() => {
            if (listed() || kind() !== null)
            {
                setFilterable.set(true);
            }
        });
        const unfiltered = createMemo(() => kind() === null);
        const anyToday = createMemo(() => today().length > 0);
        const anyEarlier = createMemo(() => earlier().length > 0);
        const further = createMemo(() => notifications.hasMore());
        const unread = createMemo(() => notifications.unread() > 0);
        const open = (item: Notification) =>
        {
            void notifications.markRead(item.id).catch(() => undefined);
            const target = targetOf(item);
            if (target !== null)
            {
                navigate(target);
            }
        };

        const dismiss = (id: string) => void attempt(notifications.dismiss(id));

        return Page({
            get label() { return locale.t('app.nav.notifications'); },
            onRefresh: () => void notifications.refresh(),
            children: () => [
                PageHeader({
                    get title() { return locale.t('app.nav.notifications'); },
                    get lead() { return locale.t('notifications.lead'); },
                    get actions()
                    {
                        return unread()
                            ? Button({
                                variant: 'ghost',
                                size: 'sm',
                                leading: 'check-circle',
                                onClick: () => void attempt(notifications.markAllRead()),
                                children: () => locale.t('notifications.markAll')
                            })
                            : undefined;
                    }
                }),
                Show({
                    get when() { return filterable(); },
                    children: () => h('div', { class: 'mb-4', ref: (element: HTMLDivElement) => filters = element },
                        FilterBar({
                            get items() { return kinds(); },
                            get value() { return kind() ?? 'all'; },
                            get label() { return locale.t('notifications.filter'); },
                            get onChange() { return choose; }
                        })
                    )
                }),
                Show({
                    get when() { return waiting(); },
                    children: () => h('div',
                        {
                            class: 'flex flex-col divide-y divide-line rounded-panel border border-line bg-field px-4',
                            'data-reading': true
                        },
                        h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                        Skeleton({ avatar: true, class: 'py-3' }),
                        Skeleton({ avatar: true, class: 'py-3' }),
                        Skeleton({ avatar: true, class: 'py-3' })
                    )
                }),
                Show({
                    get when() { return refused(); },
                    children: () => ErrorState({
                        get error() { return notifications.failed(); },
                        onRetry: () => void notifications.refresh(),
                        class: 'py-10'
                    })
                }),
                Show({
                    get when() { return quiet(); },
                    children: () => Show({
                        get when() { return unfiltered(); },
                        fallback: () => EmptyState({
                            icon: 'bell',
                            get title() { return locale.t('notifications.emptyKind'); },
                            get action() { return locale.t('notifications.showAll'); },
                            wayBack: true,
                            get onAction() { return showAll; },
                            class: 'py-10'
                        }),
                        children: () => EmptyState({
                            icon: 'bell',
                            get title() { return locale.t('notifications.empty'); },
                            get lead() { return locale.t('notifications.emptyLead'); },
                            class: 'py-10'
                        })
                    })
                }),
                Show({
                    get when() { return listed(); },
                    children: () => h('div', { class: 'flex flex-col gap-6' },
                        Show({
                            get when() { return anyToday(); },
                            children: () => h('section', {},
                                SectionHeading({ get title() { return locale.t('notifications.today'); } }),
                                h('ul',
                                    {
                                        class: 'flex flex-col divide-y divide-line overflow-hidden rounded-panel border border-line bg-field',
                                        'aria-label': () => locale.t('notifications.today')
                                    },
                                    For({
                                        get each() { return today(); },
                                        key: (item) => item.id,
                                        children: (item) => h('li', {},
                                            NotificationRow({
                                                get item() { return item(); },
                                                get onOpen() { return open; },
                                                get onDismiss() { return dismiss; }
                                            })
                                        )
                                    })
                                )
                            )
                        }),
                        Show({
                            get when() { return anyEarlier(); },
                            children: () => h('section', {},
                                SectionHeading({ get title() { return locale.t('notifications.earlier'); } }),
                                h('ul',
                                    {
                                        class: 'flex flex-col divide-y divide-line overflow-hidden rounded-panel border border-line bg-field',
                                        'aria-label': () => locale.t('notifications.earlier')
                                    },
                                    For({
                                        get each() { return earlier(); },
                                        key: (item) => item.id,
                                        children: (item) => h('li', {},
                                            NotificationRow({
                                                get item() { return item(); },
                                                get onOpen() { return open; },
                                                get onDismiss() { return dismiss; }
                                            })
                                        )
                                    })
                                )
                            )
                        }),
                        Show({
                            get when() { return further(); },
                            children: () => LoadMore({
                                get label() { return locale.t('common.more'); },
                                get loading() { return loadingMore(); },
                                get onMore() { return more; }
                            })
                        })
                    )
                })
            ]
        });
    });
}
