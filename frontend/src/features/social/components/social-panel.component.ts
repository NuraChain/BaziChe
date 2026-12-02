import { useNavigate, createMemo, h, Show, For, componentScope } from 'azerothjs';

import type { Notification } from '../../../shared/api/api.ts';
import type { Person } from '../../../shared/data/person.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { sayOf, targetOf } from '../../notifications/lib/notifications.ts';
import { aboutPerson } from '../lib/person-menu.ts';
import { useConnection } from '../../../shared/api/connection.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useNotifications } from '../../notifications/stores/notifications.store.ts';
import { usePeople } from '../stores/people.store.ts';
import { usePresence } from '../stores/presence.store.ts';
import { useSocial } from '../stores/social.store.ts';
import NotificationLead from '../../notifications/components/notification-lead.component.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import SectionHeading from '../../../shared/ui/section-heading.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';

export default function SocialPanel()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const presence = usePresence();
        const social = useSocial();
        const connection = useConnection();
        const people = usePeople();
        const notifications = useNotifications();
        const { navigate } = useNavigate();
        const friends = createMemo(() => presence.online(social.friends())
            .map((id) => people.byHandle(id))
            .filter((person): person is Person => person !== null));
        const recent = createMemo(() => notifications.latest().slice(0, 5));
        const busy = createMemo(() => recent().length > 0);
        const activity = createMemo(() => notifications.latestReading());
        const hearing = createMemo(() => activity() === 'reading');
        const unheard = createMemo(() => activity() === 'failed');
        const nothingNew = createMemo(() => activity() === 'read' && !busy());
        const around = createMemo(() => friends().length > 0);
        const graph = createMemo(() => social.reading('graph'));
        const cut = createMemo(() => connection.state() === 'unreached' || connection.state() === 'offline');
        const heard = createMemo(() => social.friends().length === 0 || presence.ready());
        const waiting = createMemo(() =>
        {
            const graphNow = graph();
            return graphNow === 'reading' || (graphNow === 'read' && !heard() && !cut());
        });
        const refused = createMemo(() => graph() === 'failed');
        const blind = createMemo(() => graph() === 'read' && !heard() && cut());
        const quiet = createMemo(() => graph() === 'read' && heard() && !around());
        const personOf = (item: Notification) => item.actor === undefined ? null : people.byHandle(item.actor);

        const whoOf = (item: Notification) =>
        {
            const person = personOf(item);
            return person === null ? (item.actor ?? '') : person.displayName.split(' ')[0];
        };

        const open = (item: Notification) =>
        {
            void notifications.markRead(item.id).catch(() => undefined);
            const target = targetOf(item);
            if (target !== null)
            {
                navigate(target);
            }
        };

        return h('aside',
            {
                class: 'hidden min-h-0 w-[var(--social-w)] shrink-0 flex-col gap-7 overflow-y-auto border-s border-line bg-void px-4 py-6 min-[1280px]:flex',
                'aria-label': () => locale.t('shell.panel')
            },
            h('section', { 'aria-labelledby': 'panel-activity' },
                SectionHeading({
                    id: 'panel-activity',
                    get title() { return locale.t('shell.activity'); },
                    get more() { return locale.t('common.seeAll'); },
                    to: '/app/notifications',
                    class: 'mb-1'
                }),
                Show({
                    get when() { return hearing(); },
                    children: () => h('div', { class: 'flex flex-col py-1', 'data-reading': true },
                        h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                        Skeleton({ avatar: true, get lines() { return 2; }, class: 'py-2' }),
                        Skeleton({ avatar: true, get lines() { return 2; }, class: 'py-2' })
                    )
                }),
                Show({
                    get when() { return unheard(); },
                    children: () => ErrorState({
                        compact: true,
                        get error() { return notifications.latestFailure(); },
                        onRetry: () => void notifications.refresh()
                    })
                }),
                Show({
                    get when() { return nothingNew(); },
                    children: () => h('p', { class: 'py-2 text-ui-sm text-muted' },
                        () => locale.t('shell.activity.empty')
                    )
                }),
                Show({
                    get when() { return busy(); },
                    children: () => h('ul', { class: 'flex flex-col' },
                        For({
                            get each() { return recent(); },
                            key: (item) => item.id,
                            children: (item) => h('li', { class: 'border-b border-line last:border-b-0' },
                                h('button',
                                    {
                                        type: 'button',
                                        class: 'group flex min-h-14 w-full cursor-pointer items-center gap-3 py-2.5 text-start',
                                        onClick: () => open(item())
                                    },
                                    NotificationLead({
                                        get item() { return item(); },
                                        get person() { return personOf(item()); }
                                    }),
                                    h('span', { class: 'flex min-w-0 flex-1 flex-col gap-0.5' },
                                        h('span',
                                            {
                                                class: () => [
                                                    'line-clamp-2 text-ui-sm',
                                                    item().read ? 'text-muted' : 'text-text'
                                                ].join(' ')
                                            },
                                            () =>
                                            {
                                                const itemNow = item();
                                                return sayOf(itemNow, whoOf(itemNow), locale);
                                            }
                                        ),
                                        h('span', { class: 'tally text-ui-xs text-faint' },
                                            () => locale.relative(Date.parse(item().at))
                                        )
                                    ),
                                    Icon({
                                        name: 'chevron-right',
                                        get size() { return 16; },
                                        class: 'icon-flip shrink-0 text-faint transition-colors group-hover:text-muted'
                                    })
                                )
                            )
                        })
                    )
                })
            ),
            h('section', { 'aria-labelledby': 'panel-friends' },
                SectionHeading({
                    id: 'panel-friends',
                    get title() { return locale.t('home.friends.title'); },
                    get more() { return locale.t('common.seeAll'); },
                    to: '/app/friends?tab=online',
                    class: 'mb-1'
                }),
                Show({
                    get when() { return waiting(); },
                    children: () => h('div', { class: 'flex flex-col py-1', 'data-reading': true },
                        h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                        Skeleton({ avatar: true, get lines() { return 1; }, class: 'py-2' }),
                        Skeleton({ avatar: true, get lines() { return 1; }, class: 'py-2' })
                    )
                }),
                Show({
                    get when() { return refused(); },
                    children: () => ErrorState({
                        compact: true,
                        get error() { return social.failure('graph'); },
                        onRetry: () => void social.refresh()
                    })
                }),
                Show({
                    get when() { return blind(); },
                    children: () => h('p', { class: 'py-2 text-ui-sm text-muted' },
                        () => locale.t('shell.friends.unknown')
                    )
                }),
                Show({
                    get when() { return quiet(); },
                    children: () => h('p', { class: 'py-2 text-ui-sm text-muted' },
                        () => locale.t('shell.friends.empty')
                    )
                }),
                Show({
                    get when() { return around(); },
                    children: () => h('ul', { class: 'flex flex-col' },
                        For({
                            get each() { return friends(); },
                            key: (person) => person.id,
                            children: (person) => h('li', { class: 'border-b border-line last:border-b-0' },
                                h('button',
                                    {
                                        type: 'button',
                                        class: 'group flex min-h-14 w-full cursor-pointer items-center gap-3 py-2.5 text-start',
                                        'aria-haspopup': 'dialog',
                                        onClick: () => aboutPerson(person().id)
                                    },
                                    Avatar({
                                        get person() { return person(); },
                                        size: 'md',
                                        get presence() { return presence.dot(person().id); },
                                        ringOn: 'void'
                                    }),
                                    h('span', { class: 'flex min-w-0 flex-1 flex-col gap-0.5' },
                                        h('span',
                                            {
                                                class: 'truncate text-ui-sm font-semibold text-text transition-colors group-hover:text-accent',
                                                dir: 'auto'
                                            },
                                            () => person().displayName
                                        ),
                                        h('span', { class: 'truncate text-ui-xs text-muted' },
                                            () => presence.dot(person().id) === 'away'
                                                ? locale.t('common.away')
                                                : locale.t('common.online')
                                        )
                                    ),
                                    Icon({
                                        name: 'more',
                                        get size() { return 16; },
                                        class: 'shrink-0 text-faint transition-colors group-hover:text-muted'
                                    })
                                )
                            )
                        })
                    )
                })
            )
        );
    });
}
