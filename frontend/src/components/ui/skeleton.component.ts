import { createMemo, h, Show, For, componentScope } from 'azerothjs';

import { useLocale } from '../../stores/locale.store.ts';

/**
 * Its bars are hidden from a screen reader and its words are not, so a list still on its way is
 * "Loading…" there, said to nobody unasked. Inside a group that says it once (`data-reading`) the
 * stylesheet takes its words away: a placeholder of more than one skeleton is such a group.
 */
export default function Skeleton(props: { lines?: number; avatar?: boolean; class?: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const count = createMemo(() => Math.max(1, props.lines ?? 2));
        const rows = createMemo(() => Array.from({ length: count() }, (_, index) => index));

        return h('div',
            {
                'data-skeleton': true,
                class: () => [ 'flex animate-pulse items-start gap-3 motion-reduce:animate-none', props.class ?? '' ].filter(Boolean).join(' ')
            },
            h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
            Show({
                get when() { return props.avatar === true; },
                children: () => h('span', { class: 'h-10 w-10 shrink-0 rounded-full bg-raised', 'aria-hidden': 'true' })
            }),
            h('div', { class: 'flex min-w-0 flex-1 flex-col gap-2 py-1', 'aria-hidden': 'true' },
                For({
                    get each() { return rows(); },
                    key: (row) => row,
                    children: (row) => h('span',
                        {
                            class: 'block h-3 rounded-full bg-raised',
                            style: () =>
                            {
                                const rowNow = row();
                                return `width: ${ rowNow === 0 ? 60 : (rowNow === count() - 1 ? 40 : 85) }%`;
                            }
                        }
                    )
                })
            )
        );
    });
}
