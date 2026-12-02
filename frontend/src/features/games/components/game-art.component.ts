import { createSignal, createMemo, h, Show, componentScope } from 'azerothjs';

import type { GameId } from '../../../shared/data/games.ts';
import { GAME_HUE, gameArt } from './art.ts';

export default function GameArt(props: {
    game: GameId;
    src?: string;
    ratio?: 'card' | 'wide';
    priority?: boolean;
    class?: string;
})
{
    return componentScope(() =>
    {
        const [failed, setFailed] = createSignal(false);
        const ratio = createMemo(() => props.ratio === 'wide' ? 'aspect-[16/9]' : 'aspect-[3/2]');

        return h('div',
            {
                class: () => [ 'relative w-full overflow-hidden bg-void', ratio(), props.class ?? '' ].filter(Boolean).join(' '),
                style: () => `--hue: ${ GAME_HUE[props.game] }`
            },
            h('div',
                {
                    class: 'absolute inset-0',
                    style: 'background: radial-gradient(120% 90% at 30% 15%, hsl(var(--hue) 42% 28% / 0.95), var(--void) 72%)',
                    'aria-hidden': 'true'
                }
            ),
            Show({
                get when() { return !failed(); },
                children: () => h('img',
                    {
                        alt: '',
                        class: 'relative h-full w-full object-cover',
                        decoding: 'async',
                        draggable: 'false',
                        src: () => props.src ?? gameArt(props.game),
                        loading: () => props.priority === true ? 'eager' : 'lazy',
                        onError: () => setFailed.set(true)
                    }
                )
            })
        );
    });
}
