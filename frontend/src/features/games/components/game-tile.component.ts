import { Link, createMemo, h, Show, componentScope } from 'azerothjs';

import type { Game } from '../../../shared/data/games.ts';
import { useCatalogue } from '../stores/catalogue.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import GameIcon from './game-icon.component.ts';
import SeatCount from './seat-count.component.ts';

export default function GameTile(props: { game: Game })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const catalogue = useCatalogue();
        const name = createMemo(() => locale.t(props.game.nameKey));
        const soon = createMemo(() => !catalogue.loading() && !catalogue.playable(props.game.id));
        const shut = createMemo(() => locale.t(catalogue.status(props.game.id) === 'disabled' ? 'games.paused' : 'games.soon'));

        return Link({
            get to() { return `/app/games/${ props.game.slug }`; },
            prefetch: 'hover',
            class: 'group relative flex h-full flex-col items-center gap-1 rounded-tile border border-line bg-raised/50 px-1.5 pb-2.5 pt-2 text-center transition duration-150 hover:-translate-y-0.5 hover:border-accent/50 hover:bg-raised',
            children: () => [
                GameIcon({
                    get game() { return props.game.id; },
                    class: 'h-12 w-12 transition-transform duration-200 group-hover:scale-105 @xl:h-14 @xl:w-14'
                }),
                h('span',
                    { class: 'w-full text-ui-2xs font-semibold text-text hyphens-auto wrap-break-word @md:text-ui-xs' },
                    () => name()
                ),
                Show({
                    get when() { return soon(); },
                    fallback: () => SeatCount({
                        get game() { return props.game; },
                        class: 'hidden w-full truncate text-ui-2xs text-muted @md:block'
                    }),
                    children: () => h('span', { class: 'hidden w-full truncate text-ui-2xs text-muted @md:block' },
                        () => shut()
                    )
                })
            ]
        });
    });
}
