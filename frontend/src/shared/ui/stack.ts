import { componentScope, type Child } from 'azerothjs';

import { div } from './tags.ts';

/** The steps of the 4px grid a stack's pieces may stand apart by (`frontend-design`). */
const GAP = {
    1.5: 'gap-1.5',
    2: 'gap-2',
    3: 'gap-3',
    4: 'gap-4',
    6: 'gap-6'
} as const;

/**
 * Pieces one under the other, the full width they are given, a step of the grid apart: a label over
 * its field, a row of buttons stacked on a phone.
 */
export default function Stack(props: { gap: keyof typeof GAP; children: Child })
{
    return componentScope(() => div(['flex w-full flex-col', GAP[props.gap]], props.children));
}
