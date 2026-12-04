import { createMemo, h, Show, componentScope } from 'azerothjs';

import type { Person } from '../../../shared/data/person.ts';
import { plateOf } from '../../../engine/looks/plates.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { aboutPerson } from '../lib/person-menu.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { usePresence } from '../stores/presence.store.ts';
import { useSocial } from '../stores/social.store.ts';
import Avatar from '../../../shared/ui/avatar.ts';
import Button from '../../../shared/ui/button.ts';
import IconButton from '../../../shared/ui/icon-button.ts';
import { PANEL_TONE } from '../../../shared/ui/variants.ts';

/** With `onPass`, the card carries a close button in its corner that hands the person back to say they are not wanted here. */
export default function UserCard(props: { person: Person; onAdd: (id: string) => void; onPass?: (id: string) => void })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const social = useSocial();
        const presence = usePresence();
        const relation = createMemo(() => social.relation(props.person.id));
        const minor = createMemo(() => props.person.isMinor);
        const plate = createMemo(() => plateOf(props.person.nameplate) ?? undefined);
        const stranger = createMemo(() => relation() === 'none');
        const reason = createMemo(() => (() =>
        {
            const why = social.reasonFor(props.person.id);
            if (why.kind === 'mutual')
            {
                return locale.plural('friends.reason.mutual', why.count);
            }
            return locale.t('friends.reason.new');
        })());

        return h('article',
            {
                class: () => `relative flex h-full flex-col items-center gap-2 rounded-panel p-4 text-center ${ PANEL_TONE.field }`
            },
            Show({
                get when() { return props.onPass !== undefined; },
                // The button is positioned by a frame of its own: its own class keeps it relative.
                children: () => h('span', { class: 'absolute end-1 top-1' },
                    IconButton({
                        icon: 'close',
                        get label() { return locale.t('friends.suggestion.pass'); },
                        size: 'xs',
                        class: 'text-muted',
                        onClick: () => props.onPass?.(props.person.id)
                    })
                )
            }),
            h('button',
                {
                    type: 'button',
                    class: 'group flex cursor-pointer flex-col items-center gap-2',
                    'aria-haspopup': 'dialog',
                    onClick: () => aboutPerson(props.person.id)
                },
                Avatar({
                    get person() { return props.person; },
                    size: 'xl',
                    get presence() { return presence.dot(props.person.id); }
                }),
                h('span', { class: 'flex items-center gap-1.5' },
                    h('span',
                        {
                            class: 'max-w-[10rem] truncate text-ui-md font-semibold text-text transition-colors group-hover:text-accent',
                            dir: 'auto',
                            'data-plate': () => plate()
                        },
                        () => props.person.displayName
                    ),
                    Show({
                        get when() { return minor(); },
                        children: () => Icon({ name: 'shield', get size() { return 13; }, class: 'shrink-0 text-live' })
                    })
                )
            ),
            h('p', { class: 'line-clamp-2 text-ui-xs text-muted' }, () => reason()),
            Show({
                get when() { return stranger(); },
                fallback: () => Button({
                    variant: 'secondary',
                    size: 'sm',
                    block: true,
                    disabled: true,
                    get leading() { return relation() === 'friend' ? 'friend-check' : 'clock'; },
                    class: 'mt-auto',
                    children: () => locale.t(relation() === 'friend' ? 'person.friends' : 'person.added')
                }),
                children: () => Button({
                    variant: 'primary',
                    size: 'sm',
                    block: true,
                    leading: 'friend-add',
                    class: 'mt-auto',
                    onClick: () => props.onAdd(props.person.id),
                    children: () => locale.t('person.add')
                })
            })
        );
    });
}
