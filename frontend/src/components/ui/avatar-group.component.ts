import { createMemo, h, For, Show, componentScope } from 'azerothjs';

import type { Person } from '../../data/person.ts';
import { useLocale } from '../../stores/locale.store.ts';
import Avatar from './avatar.component.ts';
import { AVATAR_SIZE, type AvatarSize } from './variants.ts';

/** `total` is everybody the row stands for, where `people` are only the first few of them. */
export default function AvatarGroup(props: { people: Person[]; total?: number; size?: AvatarSize; max?: number; class?: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const limit = createMemo(() => props.max ?? 4);
        const shown = createMemo(() => props.people.slice(0, limit()));
        const rest = createMemo(() => Math.max(0, (props.total ?? props.people.length) - shown().length));

        return h('span', { class: () => [ 'inline-flex items-center', props.class ?? '' ].filter(Boolean).join(' ') },
            For({
                get each() { return shown(); },
                key: (person) => person.id,
                children: (person, index) => h('span',
                    {
                        class: () => [ 'rounded-full ring-2 ring-field', index() > 0 ? '-ms-2' : '' ].filter(Boolean).join(' ')
                    },
                    Avatar({ get person() { return person(); }, get size() { return props.size ?? 'sm'; } })
                )
            }),
            Show({
                get when() { return rest() > 0; },
                children: () => h('span',
                    {
                        class: () => [
                            'tally -ms-2 inline-flex items-center justify-center rounded-full bg-raised font-semibold text-muted ring-2 ring-field',
                            AVATAR_SIZE[props.size ?? 'sm']
                        ].join(' ')
                    },
                    ' +',
                    () => locale.n(rest())
                )
            })
        );
    });
}
