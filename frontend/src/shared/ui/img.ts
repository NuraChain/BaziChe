import { componentScope } from 'azerothjs';

import { img } from './tags.ts';

/** How wide a picture is drawn; its height follows from its own shape. */
const SIZE = {
    sm: 'h-auto w-24',
    md: 'h-auto w-40',
    lg: 'h-auto w-64'
} as const;

/**
 * A picture with its size written down, so the page does not move when it arrives; decoded off the
 * main thread, and not picked up and dragged away. An empty `alt` marks it as decoration.
 */
export default function Img(props: {
    src: string;
    alt?: string;
    width: number;
    height: number;
    /** How wide it is drawn; without one it is drawn at `width`. */
    size?: keyof typeof SIZE;
})
{
    return componentScope(() =>
        img({
            class: props.size === undefined ? undefined : SIZE[props.size],
            src: () => props.src,
            alt: () => props.alt ?? '',
            width: props.width,
            height: props.height,
            decoding: 'async',
            draggable: 'false'
        }));
}
