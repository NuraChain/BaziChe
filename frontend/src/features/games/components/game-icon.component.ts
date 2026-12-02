import { h, componentScope } from 'azerothjs';

import type { GameId } from '../../../shared/data/games.ts';
import { gameIcon } from './art.ts';

export default function GameIcon(props: { game: GameId; class?: string })
{
    return componentScope(() =>
    {
        return h('img',
            {
                alt: '',
                loading: 'lazy',
                decoding: 'async',
                draggable: 'false',
                src: () => gameIcon(props.game),
                class: () => `block select-none object-contain ${ props.class ?? '' }`
            }
        );
    });
}
