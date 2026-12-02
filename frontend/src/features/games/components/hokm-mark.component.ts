import { createMemo, h, Show, componentScope } from 'azerothjs';

import Icon from '../../../shared/icons/icon.component.ts';

export type SeatMark = 'hakem' | 'dealer' | null;

export default function HokmMark(props: { mark: SeatMark; dealer: string })
{
    return componentScope(() =>
    {
        const crowned = createMemo(() => props.mark === 'hakem');
        const dealing = createMemo(() => props.mark === 'dealer');

        return h('span', { class: 'contents' },
            Show({
                get when() { return crowned(); },
                children: () => Icon({ name: 'crest-crown', get size() { return 14; }, class: 'text-gold' })
            }),
            Show({
                get when() { return dealing(); },
                children: () => h('span',
                    {
                        class: 'hokm-dealer flex h-3.5 w-3.5 items-center justify-center rounded-full bg-text text-bright-ink shadow-1',
                        title: props.dealer
                    },
                    Icon({ name: 'hand', get size() { return 10; } })
                )
            })
        );
    });
}
