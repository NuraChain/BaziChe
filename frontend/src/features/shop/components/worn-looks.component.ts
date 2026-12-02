import { createMemo, Show, h, For, componentScope } from 'azerothjs';

import type { MatchPlayer } from '../../../engine/core/match.ts';
import { openLook } from '../lib/look-sheet.ts';
import { itemName } from '../lib/shop.ts';
import { lookOf } from '../../../../../backend/src/contract.ts';
import '../../../locales/shop-catalogue.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';

export type SeatLook = NonNullable<MatchPlayer['look']>;

/** The looks a player wears at the table, named in the sheet about them, each opening the shop's own sheet for it. */
export default function WornLooks(props: { look: SeatLook; name: string; onOpen: () => void })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const items = createMemo(() => Object.values(props.look).filter((id): id is string => id !== undefined && lookOf(id) !== undefined));
        const worn = createMemo(() => items().length > 0);

        return Show({
            get when() { return worn(); },
            children: () => h('section', { class: 'mx-1 mb-1', 'aria-labelledby': 'worn-looks', 'data-worn-looks': true },
                h('h3', { id: 'worn-looks', class: 'px-2 pb-1.5 text-ui-xs font-semibold text-muted', dir: 'auto' },
                    () => locale.t('shop.worn.title', { name: props.name })
                ),
                h('ul', { class: 'flex gap-2 overflow-x-auto px-1 pb-1' },
                    For({
                        get each() { return items(); },
                        key: (id) => id,
                        children: (id) => h('li', { class: 'shrink-0' },
                            h('button',
                                {
                                    type: 'button',
                                    class: 'flex w-20 flex-col items-center gap-1 rounded-tile border border-line bg-field p-1.5 text-center transition-colors hover:border-line-strong',
                                    'data-worn': () => id(),
                                    onClick: () =>
                                    {
                                        props.onOpen();
                                        void openLook(id());
                                    }
                                },
                                h('img',
                                    {
                                        alt: '',
                                        class: 'size-14',
                                        decoding: 'async',
                                        draggable: 'false',
                                        src: () => `/looks/${ id() }.svg`
                                    }
                                ),
                                h('span', { class: 'line-clamp-2 text-ui-2xs leading-tight text-muted' },
                                    () => itemName(id(), locale)
                                )
                            )
                        )
                    })
                )
            )
        });
    });
}
