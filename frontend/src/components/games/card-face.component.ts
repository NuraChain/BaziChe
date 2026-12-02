import { createMemo, h, componentScope } from 'azerothjs';

import { RANKS } from '../../data/cards.ts';

export default function CardFace(props: { card: number })
{
    return componentScope(() =>
    {
        const rank = createMemo(() => props.card % RANKS.length);
        const suit = createMemo(() => Math.floor(props.card / RANKS.length));

        return h('span',
            { class: 'card-face', 'aria-hidden': 'true', style: () => `--at-rank: ${ rank() }; --at-suit: ${ suit() }` }
        );
    });
}
