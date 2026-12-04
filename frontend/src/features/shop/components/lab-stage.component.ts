import { h, For, componentScope } from 'azerothjs';
import type { Child } from 'azerothjs';

import type { TableMoment } from '../../../engine/looks/moments.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Button from '../../../shared/ui/button.ts';

/**
 * One table of the fitting room: its name, its scene, and a press for every moment that table plays a
 * look at, beside the scene once the card is wide enough that a press and what it plays are in view together.
 */
export default function LabStage(props: { game: string; title: string; moments: readonly TableMoment[]; onPlay: (moment: TableMoment) => void; children?: Child })
{
    return componentScope(() =>
    {
        const locale = useLocale();

        return h('li',
            {
                class: '@container min-w-0 rounded-panel border border-line bg-field p-3',
                'data-lab-stage': () => props.game
            },
            h('h3', { class: 'mb-3 text-ui-md font-semibold' }, () => props.title),
            h('div', { class: 'grid gap-3 @lg:grid-cols-[minmax(0,1fr)_auto] @lg:items-start' },
                () => props.children,
                h('ul',
                    {
                        // Two even columns, one at the side of a wide card: every press the same size, a long name wrapping.
                        class: 'grid grid-cols-2 gap-2 @lg:grid-cols-1',
                        'aria-label': () => locale.t('shop.lab.momentsAt', { game: props.title })
                    },
                    For({
                        get each() { return [...props.moments]; },
                        key: (one) => one,
                        children: (one) => h('li', { class: 'flex min-w-0' },
                            Button({
                                variant: 'outline',
                                size: 'sm',
                                leading: 'play',
                                class: 'h-full! min-h-11 w-full justify-start py-1.5 text-start leading-tight @lg:whitespace-nowrap',
                                onClick: () => props.onPlay(one()),
                                children: () => locale.t(`shop.lab.moment.${ one() }`)
                            })
                        )
                    })
                )
            )
        );
    });
}
