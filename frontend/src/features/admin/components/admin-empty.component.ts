import { createMemo, h, Show, componentScope } from 'azerothjs';

import Icon from '../../../shared/icons/icon.component.ts';
import type { IconName } from '../../../shared/icons/all.ts';
import Button from '../../../shared/ui/button.component.ts';

export default function AdminEmpty(props: { icon: IconName; title: string; lead?: string; action?: string; onAction?: () => void })
{
    return componentScope(() =>
    {
        const lead = createMemo(() => props.lead ?? '');
        const led = createMemo(() => lead() !== '');
        const action = createMemo(() => props.action ?? '');
        const acting = createMemo(() => action() !== '');

        return h('div',
            { class: 'flex items-center gap-3 rounded-panel border border-line bg-field px-4 py-5', 'data-empty': true },
            h('span',
                {
                    class: 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-raised text-muted',
                    'aria-hidden': 'true'
                },
                Icon({ get name() { return props.icon; }, get size() { return 18; } })
            ),
            h('div', { class: 'flex min-w-0 flex-col gap-0.5' },
                h('p', { class: 'text-ui-sm font-semibold text-text' }, () => props.title),
                Show({
                    get when() { return led(); },
                    children: () => h('p', { class: 'text-ui-sm text-muted' }, () => lead())
                }),
                Show({
                    get when() { return acting(); },
                    children: () => h('div', { class: 'mt-2', 'data-way-back': true },
                        Button({
                            variant: 'outline',
                            size: 'sm',
                            onClick: () => props.onAction?.(),
                            children: () => action()
                        })
                    )
                })
            )
        );
    });
}
