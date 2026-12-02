import { Link, type Child, createMemo, h, Show, componentScope } from 'azerothjs';

import Icon from '../../../shared/icons/icon.component.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';

export default function AdminHead(props: {
    title: string;
    lead?: string;
    how?: string;
    actions?: Child;
    back?: { to: string; label: string };
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const lead = createMemo(() => props.lead);
        const how = createMemo(() => props.how);
        const actions = createMemo(() => props.actions);
        const back = createMemo(() => props.back ?? null);
        const led = createMemo(() => lead() !== undefined);
        const explained = createMemo(() => how() !== undefined);
        const acting = createMemo(() => actions() !== undefined);

        return h('header', { class: 'flex flex-col gap-3', 'data-admin-head': true },
            Show({
                get when() { return back(); },
                children: (way) => Link({
                    get to() { return way().to; },
                    class: 'inline-flex min-h-11 items-center gap-1.5 self-start text-ui-sm font-semibold text-accent hover:underline md:min-h-0',
                    'data-back': true,
                    children: () => [
                        Icon({ name: 'back', get size() { return 16; }, class: 'icon-flip' }),
                        h('span', {}, () => way().label)
                    ]
                })
            }),
            h('div', { class: 'flex flex-wrap items-center justify-between gap-x-4 gap-y-3' },
                h('div', { class: 'flex min-w-0 flex-[1_1_20rem] flex-col gap-1' },
                    h('h1', { class: 'title text-ui-2xl text-text' }, () => props.title),
                    Show({
                        get when() { return led(); },
                        children: () => h('p', { class: 'max-w-[44rem] text-ui-base text-muted', 'data-lead': true },
                            () => lead()
                        )
                    })
                ),
                Show({
                    get when() { return acting(); },
                    children: () => h('div', { class: 'flex flex-wrap items-center gap-2', 'data-actions': true },
                        () => actions()
                    )
                })
            ),
            Show({
                get when() { return explained(); },
                children: () => h('details', { class: 'group max-w-[44rem]', 'data-how': true },
                    h('summary',
                        {
                            class: 'inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-ui-sm font-semibold text-accent hover:underline md:min-h-0 [&::-webkit-details-marker]:hidden'
                        },
                        Icon({ name: 'info', get size() { return 16; } }),
                        h('span', {}, () => locale.t('admin.how')),
                        Icon({
                            name: 'chevron-down',
                            get size() { return 14; },
                            class: 'transition-transform duration-150 group-open:rotate-180'
                        })
                    ),
                    h('p', { class: 'mt-2 text-ui-sm text-muted' }, () => how())
                )
            })
        );
    });
}
