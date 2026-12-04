import { createMemo, h, Show, componentScope } from 'azerothjs';

import type { GameId } from '../../../shared/data/games.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { useCatalogue } from '../stores/catalogue.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Tooltip from '../../../shared/ui/tooltip.ts';

/** `only` splits the two counts so each can sit in its own corner of the game's art; a split count shows as its mark and a number, its label read only by screen readers. */
export default function LiveStats(props: { game: GameId; only?: 'players' | 'tables'; class?: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const catalogue = useCatalogue();
        const stats = createMemo(() => catalogue.stats(props.game));
        const counted = createMemo(() => catalogue.counted());
        const split = createMemo(() => props.only !== undefined);

        return h('ul',
            {
                class: () => [ 'flex flex-wrap items-center gap-x-4 gap-y-1 text-ui-sm text-muted', counted() ? '' : 'invisible', props.class ?? '' ].filter(Boolean).join(' '),
                'aria-hidden': () => !counted()
            },
            Show({
                get when() { return props.only !== 'tables'; },
                children: () => h('li', {},
                    Tooltip({
                        get label() { return split() ? `${ locale.n(stats().playersOnline) } ${ locale.plural('games.live.playingLabel', stats().playersOnline) }` : ''; },
                        class: 'items-center gap-2',
                        children: () => [
                            h('span', { class: 'live-dot h-1.5 w-1.5', 'aria-hidden': 'true' }),
                            h('span', {},
                                h('span', { class: 'tally font-semibold text-text' }, () => locale.n(stats().playersOnline)),
                                h('span', { class: () => split() ? 'sr-only' : '' },
                                    ' ',
                                    () => locale.plural('games.live.playingLabel', stats().playersOnline)
                                )
                            )
                        ]
                    })
                )
            }),
            Show({
                get when() { return props.only !== 'players'; },
                children: () => h('li', {},
                    Tooltip({
                        get label() { return split() ? `${ locale.n(stats().tablesOpen) } ${ locale.plural('games.live.tablesLabel', stats().tablesOpen) }` : ''; },
                        class: 'items-center gap-2',
                        children: () => [
                            Icon({ name: 'seat', get size() { return 14; } }),
                            h('span', {},
                                h('span', { class: 'tally font-semibold text-text' }, () => locale.n(stats().tablesOpen)),
                                h('span', { class: () => split() ? 'sr-only' : '' },
                                    ' ',
                                    () => locale.plural('games.live.tablesLabel', stats().tablesOpen)
                                )
                            )
                        ]
                    })
                )
            })
        );
    });
}
