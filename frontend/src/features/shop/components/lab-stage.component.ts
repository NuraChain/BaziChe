import { h, For, componentScope } from 'azerothjs';
import type { Child } from 'azerothjs';

import type { TableMoment } from '../../../engine/looks/moments.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Button from '../../../shared/ui/button.component.ts';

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
                        class: 'flex flex-wrap gap-2 @lg:flex-col',
                        'aria-label': () => locale.t('shop.lab.momentsAt', { game: props.title })
                    },
                    For({
                        get each() { return [...props.moments]; },
                        key: (one) => one,
                        children: (one) => h('li', { class: 'flex' },
                            Button({
                                variant: 'outline',
                                size: 'sm',
                                leading: 'play',
                                class: 'whitespace-nowrap @lg:w-full @lg:justify-start',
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
