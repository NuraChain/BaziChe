import { Dynamic, type MountNode, createSignal, createMemo, onMount, Show, h, componentScope } from 'azerothjs';

import Icon from '../../../shared/icons/icon.component.ts';
import { asDynamic } from '../../../shared/lib/dynamic.ts';

interface PlayerProps
{
    url: string;
    label: string;
    ms?: number;
    large?: boolean;
    from?: number;
    playing?: boolean;
    onOpen?: (at: number, playing: boolean) => void;
}

type Player = (props: PlayerProps) => MountNode;

/** Kept once it has come, so every video after the first is drawn whole at once. */
let arrived: Player | null = null;

/**
 * A video's player, a chunk of its own, fetched by the first video that has come: a thread of words
 * and photos carries none of it. Until it comes the video's place is kept, black, with its mark.
 */
export default function LazyMediaPlayer(props: PlayerProps)
{
    return componentScope(() =>
    {
        const [Player, setPlayer] = createSignal(arrived);
        const ready = createMemo(() => Player() !== null);
        onMount(() => {
            if (Player() === null)
            {
                void import('./media-player.component.ts').then(
                    (module) =>
                    {
                        arrived = module.default as Player;
                        setPlayer.set(arrived);
                    },
                    () => undefined
                );
            }
        });

        return Show({
            get when() { return ready(); },
            fallback: () => h('span',
                {
                    class: 'absolute inset-0 flex items-center justify-center bg-black text-white/70',
                    'aria-hidden': 'true',
                    'data-player-coming': true
                },
                Icon({ name: 'play', get size() { return 22; } })
            ),
            children: () => Dynamic({
                component: () => asDynamic(Player()!),
                props: () => ({
                        url: props.url,
                        label: props.label,
                        ms: props.ms,
                        large: props.large,
                        from: props.from,
                        playing: props.playing,
                        onOpen: props.onOpen
                    })
            })
        });
    });
}
