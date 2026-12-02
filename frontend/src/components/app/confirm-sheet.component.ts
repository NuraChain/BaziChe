import { h, Show, componentScope } from 'azerothjs';

import { haptic } from '../../lib/haptics.ts';
import { useLocale } from '../../stores/locale.store.ts';
import type { OverlayProps } from '../../stores/overlay.store.ts';
import Button from '../ui/button.component.ts';

export default function ConfirmSheet(props: OverlayProps & {
    title: string;
    lead?: string;
    confirm: string;
    cancel?: string;
    destructive?: boolean;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();

        return h('div', { class: 'flex flex-col gap-5 p-5' },
            h('div', {},
                h('h2', { class: 'title text-ui-xl text-text' }, () => props.title),
                Show({
                    get when() { return props.lead !== undefined; },
                    children: () => h('p', { class: 'mt-2 text-ui-base text-muted' }, () => props.lead)
                })
            ),
            h('div', { class: 'flex flex-col gap-2 sm:flex-row-reverse' },
                Button({
                    get variant() { return props.destructive === true ? 'destructive' : 'primary'; },
                    block: true,
                    onClick: () =>
                    {
                        if (props.destructive === true)
                        {
                            haptic('warn');
                        }
                        props.close(true);
                    },
                    children: () => props.confirm
                }),
                Button({
                    variant: 'ghost',
                    block: true,
                    get autofocus() { return props.destructive === true; },
                    onClick: () => props.close(false),
                    children: () => props.cancel ?? locale.t('common.cancel')
                })
            )
        );
    });
}
