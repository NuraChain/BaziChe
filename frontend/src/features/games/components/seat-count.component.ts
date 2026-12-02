import { createMemo, Show, h, componentScope } from 'azerothjs';

import type { Game } from '../../../shared/data/games.ts';
import { SEATS } from '../data/seats.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';

export default function SeatCount(props: { game: Game; class?: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const seats = createMemo(() => SEATS[props.game.id]);
        const run = createMemo(() => seats().every((count, index) => index === 0 || count === seats()[index - 1] + 1));
        const range = createMemo(() => { const seatsNow = seats(); return seatsNow.length === 1
            ? locale.n(seatsNow[0])
            : `${ locale.n(seatsNow[0]) }–${ locale.n(seatsNow[seatsNow.length - 1]) }`; });

        return Show({
            get when() { return run(); },
            fallback: () => h('span', { class: () => props.class ?? '' },
                () => locale.list(seats().map((count) => locale.n(count)), { type: 'disjunction' }),
                ' ',
                () => locale.t('games.players')
            ),
            children: () => h('span', { class: () => props.class ?? '' },
                h('span', { class: 'tally' }, () => range()),
                ' ',
                () => locale.t('games.players')
            )
        });
    });
}
