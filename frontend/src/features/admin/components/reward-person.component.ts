import { Link, h, componentScope } from 'azerothjs';

import Avatar from '../../../shared/ui/avatar.component.ts';

export interface RewardFace
{
    handle: string;
    displayName: string;
    hue: number;
    avatar?: string;
}

/** A player as a reward line names them, opening their page. */
export default function RewardPerson(props: { person: RewardFace })
{
    return componentScope(() =>
    {
        return Link({
            get to() { return `/admin/people/${ props.person.handle }`; },
            class: 'flex min-h-11 min-w-0 items-center gap-2 hover:underline',
            get 'data-reward-person'() { return props.person.handle; },
            children: () => [
                Avatar({ get person() { return props.person; }, size: 'sm' }),
                h('span', { class: 'flex min-w-0 flex-col' },
                    h('span', { class: 'truncate text-ui-sm font-semibold text-text', dir: 'auto' },
                        () => props.person.displayName
                    ),
                    h('span', { class: 'truncate text-ui-xs text-muted', dir: 'ltr' }, '@', () => props.person.handle)
                )
            ]
        });
    });
}
