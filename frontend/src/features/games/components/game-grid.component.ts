import { h, For, componentScope } from 'azerothjs';

import type { Game } from '../../../shared/data/games.ts';
import GameCard from './game-card.component.ts';

export default function GameGrid(props: {
    games: Game[];
    compact?: boolean;
    detailed?: boolean;
    label: string;
    class?: string;
})
{
    return componentScope(() =>
    {
        return h('ul',
            {
                class: () => [
            'grid grid-cols-2 gap-3 @md:gap-4',
            props.compact === true ? '@2xl:grid-cols-3' : '@6xl:grid-cols-4',
            props.class ?? ''
        ].filter(Boolean).join(' '),
                'aria-label': () => props.label
            },
            For({
                get each() { return props.games; },
                key: (game) => game.id,
                children: (game) => h('li', { class: '@container flex min-w-0' },
                    GameCard({
                        get game() { return game(); },
                        get compact() { return props.compact; },
                        get detailed() { return props.detailed; },
                        class: 'flex-1'
                    })
                )
            })
        );
    });
}
