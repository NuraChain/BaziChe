import { h, Show, componentScope } from 'azerothjs';

import { useLocale } from '../../stores/locale.store.ts';
import IconButton from './icon-button.component.ts';

export default function SheetHeader(props: { title: string; lead?: string; onClose: () => void })
{
    return componentScope(() =>
    {
        const locale = useLocale();

        return h('header', { class: 'flex items-start justify-between gap-3' },
            h('div', { class: 'min-w-0' },
                h('h2', { class: 'title text-ui-xl text-text' }, () => props.title),
                Show({
                    get when() { return props.lead !== undefined; },
                    children: () => h('p', { class: 'mt-2 text-ui-base text-muted' }, props.lead)
                })
            ),
            IconButton({
                icon: 'close',
                get label() { return locale.t('common.close'); },
                variant: 'ghost',
                onClick: () => props.onClose()
            })
        );
    });
}
