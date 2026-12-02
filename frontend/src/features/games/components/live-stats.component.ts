import { createMemo, h, Show, componentScope } from 'azerothjs';

import type { GameId } from '../../../shared/data/games.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { useCatalogue } from '../stores/catalogue.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';

export default function LiveStats(props: { game: GameId; compact?: boolean; class?: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const catalogue = useCatalogue();
        const stats = createMemo(() => catalogue.stats(props.game));
        const counted = createMemo(() => catalogue.counted());

        return h('ul',
            {
                class: () => [ 'flex flex-wrap items-center gap-x-4 gap-y-1 text-ui-sm text-muted', counted() ? '' : 'invisible', props.class ?? '' ].filter(Boolean).join(' '),
                'aria-hidden': () => !counted()
            },
            h('li', { class: 'flex items-center gap-2' },
                h('span', { class: 'live-dot h-1.5 w-1.5', 'aria-hidden': 'true' }),
                h('span', {},
                    h('span', { class: 'tally font-semibold text-text' }, () => locale.n(stats().playersOnline)),
                    ' ',
                    () => locale.plural('games.live.playingLabel', stats().playersOnline)
                )
            ),
            Show({
                get when() { return props.compact !== true; },
                children: () => h('li', { class: 'flex items-center gap-2' },
                    Icon({ name: 'seat', get size() { return 14; } }),
                    h('span', {},
                        h('span', { class: 'tally font-semibold text-text' }, () => locale.n(stats().tablesOpen)),
                        ' ',
                        () => locale.plural('games.live.tablesLabel', stats().tablesOpen)
                    )
                )
            })
        );
    });
}
