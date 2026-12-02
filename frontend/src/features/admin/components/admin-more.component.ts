import { Link, h, For, componentScope } from 'azerothjs';

import Icon from '../../../shared/icons/icon.component.ts';
import type { IconName } from '../../../shared/icons/all.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';

export interface MoreItem
{
    section: string;
    to: string;
    icon: IconName;
    label: string;
}

export default function AdminMore(props: OverlayProps & { items: MoreItem[]; here: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();

        return h('div', { class: 'flex flex-col gap-2 p-4 pb-6', 'data-more': true },
            h('div', { class: 'flex items-center justify-between gap-2 ps-1' },
                h('h2', { class: 'title text-ui-lg text-text' }, () => locale.t('admin.more')),
                IconButton({
                    icon: 'close',
                    get label() { return locale.t('common.close'); },
                    variant: 'ghost',
                    size: 'md',
                    onClick: () => props.close()
                })
            ),
            h('ul',
                {
                    class: 'flex flex-col divide-y divide-line overflow-hidden rounded-panel border border-line bg-field'
                },
                For({
                    get each() { return props.items; },
                    key: (item) => item.section,
                    children: (item) => h('li', {},
                        Link({
                            get to() { return item().to; },
                            get 'aria-current'() { return props.here === item().section ? 'page' : undefined; },
                            onClick: () => props.close(),
                            class: 'flex min-h-13 items-center gap-3 px-4 text-ui-md font-semibold text-text transition-colors duration-150 hover:bg-raised aria-[current=page]:text-accent',
                            children: () => [
                                Icon({ get name() { return item().icon; }, get size() { return 20; } }),
                                h('span', { class: 'min-w-0 flex-1 truncate' }, () => item().label),
                                Icon({ name: 'chevron-right', get size() { return 16; }, class: 'icon-flip text-faint' })
                            ]
                        })
                    )
                })
            )
        );
    });
}
