import { createMemo, h, Show, componentScope } from 'azerothjs';

import AiBadge from '../../games/components/ai-badge.component.ts';
import type { Person } from '../../../shared/data/person.ts';
import { plateOf } from '../../../engine/looks/plates.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { aboutPerson } from '../lib/person-menu.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { usePresence } from '../stores/presence.store.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import type { Child } from 'azerothjs';

export default function FriendRow(props: {
    person: Person;
    subtitle?: string;
    actions?: Child;

    /** Its list draws what can be done with this person beside or under the row, so the row ends in no mark of its own. */
    actionsApart?: boolean;
    class?: string;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const presence = usePresence();
        const state = createMemo(() => presence.of(props.person.id));
        const minor = createMemo(() => props.person.isMinor);
        const plate = createMemo(() => plateOf(props.person.nameplate) ?? undefined);
        const acting = createMemo(() => props.actions !== undefined);
        const marked = createMemo(() => !acting() && props.actionsApart !== true);
        const status = createMemo(() => { const stateNow = state(); return props.subtitle ?? (!stateNow.known
            ? `@${ props.person.handle }`
            : (stateNow.state === 'away' ? locale.t('common.away') : locale.t('common.online'))); });

        return h('div',
            {
                class: () => [ 'flex min-h-16 items-center gap-3 px-2 py-2.5 transition-colors duration-150 coarse:min-h-16', props.class ?? '' ].filter(Boolean).join(' ')
            },
            h('button',
                {
                    type: 'button',
                    class: 'group flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 text-start',
                    'aria-haspopup': 'dialog',
                    onClick: () => aboutPerson(props.person.id)
                },
                Avatar({
                    get person() { return props.person; },
                    size: 'md',
                    get presence() { return presence.dot(props.person.id); }
                }),
                h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                    h('span', { class: 'flex items-center gap-1.5' },
                        AiBadge({ get ai() { return props.person.ai; } }),
                        h('span',
                            {
                                class: 'truncate text-ui-md font-semibold text-text transition-colors group-hover:text-accent',
                                dir: 'auto',
                                'data-plate': () => plate()
                            },
                            () => props.person.displayName
                        ),
                        Show({
                            get when() { return minor(); },
                            children: () => Icon({ name: 'shield', get size() { return 13; }, class: 'shrink-0 text-live' })
                        })
                    ),
                    h('span', { class: 'truncate text-ui-sm text-muted', dir: 'auto' }, () => status())
                ),
                Show({
                    get when() { return marked(); },
                    children: () => Icon({
                        name: 'more',
                        get size() { return 16; },
                        class: 'shrink-0 text-faint transition-colors group-hover:text-muted'
                    })
                })
            ),
            Show({
                get when() { return acting(); },
                children: () => h('span', { class: 'flex shrink-0 items-center gap-1.5' }, () => props.actions)
            })
        );
    });
}
