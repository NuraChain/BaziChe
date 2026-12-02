import { createMemo, Show, h, componentScope } from 'azerothjs';

import type { Notification } from '../../../shared/api/api.ts';
import type { Person } from '../../../shared/data/person.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { NOTIFICATION_ICON } from '../lib/notifications.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';

export default function NotificationLead(props: { item: Notification; person: Person | null })
{
    return componentScope(() =>
    {
        const known = createMemo(() => props.person !== null);

        return Show({
            get when() { return known(); },
            fallback: () => h('span',
                {
                    class: 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-raised text-accent'
                },
                Icon({ get name() { return NOTIFICATION_ICON[props.item.kind]; }, get size() { return 18; } })
            ),
            children: () => Avatar({ get person() { return props.person; }, size: 'md' })
        });
    });
}
