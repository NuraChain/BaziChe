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
 * its field, a row of buttons stacked on a phone. `columns` lays them two or three to a row instead,
 * each an equal share of the width: short choices of one kind, like the platforms an app is on.
 */
export default function Stack(props: { gap: keyof typeof GAP; columns?: 2 | 3; children: Child })
{
    return componentScope(() => div([props.columns === 3 ? 'grid w-full grid-cols-3' : props.columns === 2 ? 'grid w-full grid-cols-2' : 'flex w-full flex-col', GAP[props.gap]], props.children));
}
