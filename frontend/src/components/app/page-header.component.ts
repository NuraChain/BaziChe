import { createMemo, h, Show, componentScope } from 'azerothjs';
import type { Child } from 'azerothjs';

export default function PageHeader(props: { title: string; lead?: string; eyebrow?: string; actions?: Child; flush?: boolean })
{
    return componentScope(() =>
    {
        const eyebrow = createMemo(() => props.eyebrow);
        const lead = createMemo(() => props.lead);
        const actions = createMemo(() => props.actions);
        const marked = createMemo(() => eyebrow() !== undefined);
        const led = createMemo(() => lead() !== undefined);
        const acting = createMemo(() => actions() !== undefined);

        return h('header',
            {
                class: () => [ 'flex flex-wrap items-end justify-between gap-3', props.flush === true ? '' : 'pb-6' ].filter(Boolean).join(' ')
            },
            h('div', { class: 'flex min-w-0 flex-[1_1_24rem] flex-col gap-2' },
                Show({
                    get when() { return marked(); },
                    children: () => h('p', { class: 'label -mb-1 text-ui-xs text-faint' }, () => eyebrow())
                }),
                h('h1', { class: 'title text-ui-3xl' }, () => props.title),
                Show({
                    get when() { return led(); },
                    children: () => h('p', { class: 'max-w-[40rem] text-ui-md text-muted' }, () => lead())
                })
            ),
            Show({
                get when() { return acting(); },
                children: () => h('div', { class: 'flex flex-wrap items-center gap-3' }, () => actions())
            })
        );
    });
}
