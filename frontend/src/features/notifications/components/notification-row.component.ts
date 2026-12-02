import { createMemo, h, Show, componentScope } from 'azerothjs';

import type { Notification } from '../../../shared/api/api.ts';
import { sayOf } from '../lib/notifications.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useSocial } from '../../social/stores/social.store.ts';
import NotificationLead from './notification-lead.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';

export default function NotificationRow(props: {
    item: Notification;
    onOpen: (item: Notification) => void;
    onDismiss: (id: string) => void;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const social = useSocial();
        const people = usePeople();
        const person = createMemo(() => props.item.actor === undefined ? null : (people.byHandle(props.item.actor) ?? null));
        const who = createMemo(() =>
        {
            const personNow = person();
            return personNow === null ? props.item.actor ?? '' : personNow.displayName.split(' ')[0];
        });
        const said = createMemo(() => sayOf(props.item, who(), locale));
        const asked = createMemo(() => props.item.kind === 'friend-request'
            ? social.incoming().find((request) => request.from === props.item.actor)?.id ?? ''
            : '');
        const answerable = createMemo(() => asked() !== '');
        const unread = createMemo(() => !props.item.read);

        return h('div',
            {
                class: () => [
        'flex flex-col gap-2 px-3 py-2.5',
        props.item.read ? '' : 'bg-accent/5'
    ].filter(Boolean).join(' ')
            },
            h('div', { class: 'flex items-center gap-3' },
                h('button',
                    {
                        type: 'button',
                        class: 'flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 text-start',
                        onClick: () => props.onOpen(props.item)
                    },
                    NotificationLead({ get item() { return props.item; }, get person() { return person(); } }),
                    h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                        h('span',
                            {
                                class: () => [
                                    'line-clamp-2 text-ui-base',
                                    props.item.read ? 'text-muted' : 'text-text'
                                ].join(' ')
                            },
                            () => said()
                        ),
                        h('span', { class: 'tally text-ui-xs text-faint' },
                            () => locale.relative(Date.parse(props.item.at))
                        )
                    )
                ),
                Show({
                    get when() { return unread(); },
                    children: () => h('span', { class: 'h-2 w-2 shrink-0 rounded-full bg-accent', 'aria-hidden': 'true' })
                }),
                IconButton({
                    icon: 'close',
                    get label() { return locale.t('notifications.dismiss'); },
                    variant: 'ghost',
                    size: 'sm',
                    onClick: () => props.onDismiss(props.item.id)
                })
            ),
            Show({
                get when() { return answerable(); },
                children: () => h('div', { class: 'flex gap-2 ps-13' },
                    Button({
                        variant: 'primary',
                        size: 'sm',
                        onClick: () =>
                        {
                            if (asked() !== '')
                            {
                                void attempt(social.accept(asked()));
                            }
                        },
                        children: () => locale.t('person.accept')
                    }),
                    Button({
                        variant: 'ghost',
                        size: 'sm',
                        onClick: () =>
                        {
                            if (asked() !== '')
                            {
                                void attempt(social.decline(asked()));
                            }
                        },
                        children: () => locale.t('person.decline')
                    })
                )
            })
        );
    });
}
