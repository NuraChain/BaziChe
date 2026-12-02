import { h, componentScope } from 'azerothjs';

import { PAWN_BOX, SHADOW_BOX } from '../../../engine/core/layout.ts';
import type { Point } from '../../../engine/core/vfx/engine.ts';

/** A Ludo pawn standing on its foot at `at`, a percentage of the corner, drawn in the board's own sprite box and shadow. */
export default function LabPawn(props: { at: Point; sprite: string; name?: string; onNode?: (node: HTMLElement) => void })
{
    return componentScope(() =>
    {
        return h('span',
            {
                class: 'absolute z-[2]',
                style: () => `left:${ props.at.x.toFixed(3) }%;top:${ props.at.y.toFixed(3) }%`,
                'data-lab-piece': () => props.name,
                ref: (element: HTMLSpanElement) => props.onNode?.(element)
            },
            h('img',
                {
                    src: '/board/pawn-shadow.svg',
                    alt: '',
                    class: () => `absolute block max-inline-none select-none [-webkit-user-drag:none] opacity-[0.6] ${ SHADOW_BOX }`
                }
            ),
            h('img',
                {
                    alt: '',
                    'data-body': '',
                    class: () => `absolute block max-inline-none select-none [-webkit-user-drag:none] ${ PAWN_BOX }`,
                    src: () => props.sprite
                }
            )
        );
    });
}
