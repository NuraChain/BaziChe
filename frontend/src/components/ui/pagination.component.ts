import { createMemo, Show, h, For, componentScope } from 'azerothjs';

import Icon from '../../icons/icon.component.ts';
import { windowOf, type Paging } from '../../lib/pagination.ts';
import { useLocale } from '../../stores/locale.store.ts';
import Button from './button.component.ts';

export default function Pagination(props: {
    total: number;
    size: number;
    page: number;
    mode?: Paging;
    label: string;
    moreLabel?: string;
    class?: string;
    onPage: (page: number) => void;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const view = createMemo(() => windowOf(props.total, props.size, props.page));
        const shown = createMemo(() => Math.min(props.total, props.page * props.size));
        const remaining = createMemo(() => Math.max(0, props.total - shown()));
        const more = createMemo(() => remaining() > 0);
        const paged = createMemo(() => view().pages > 1);
        const growing = createMemo(() => props.mode === 'more');
        let nav: HTMLElement | null = null;

        const go = (page: number) =>
        {
            props.onPage(page);
            const list = nav?.previousElementSibling;
            const scroller = nav?.closest('.page');
            if (list instanceof HTMLElement && scroller instanceof HTMLElement && list.getBoundingClientRect().top < scroller.getBoundingClientRect().top)
            {
                list.scrollIntoView({ block: 'start' });
            }
        };

        return Show({
            get when() { return paged(); },
            children: () => Show({
                get when() { return growing(); },
                fallback: () => h('nav',
                    {
                        ref: (element: HTMLElement) => nav = element,
                        class: [ '@container flex flex-wrap items-center justify-between gap-3 pt-3', props.class ?? '' ].filter(Boolean).join(' '),
                        'aria-label': () => props.label
                    },
                    h('p', { class: 'text-ui-xs text-faint' },
                        () =>
                        {
                            const viewNow = view();
                            return locale.t(
                                'page.range',
                                {
                                    from: locale.n(viewNow.from),
                                    to: locale.n(viewNow.to),
                                    total: locale.n(viewNow.total)
                                }
                            );
                        }
                    ),
                    h('ul', { class: 'flex items-center gap-1' },
                        h('li', {},
                            h('button',
                                {
                                    type: 'button',
                                    class: 'flex h-9 w-9 cursor-pointer items-center justify-center rounded-control text-muted transition-colors hover:bg-raised hover:text-text disabled:cursor-not-allowed disabled:opacity-40 coarse:h-11 coarse:w-11',
                                    'aria-label': () => locale.t('page.previous'),
                                    disabled: () => view().page <= 1,
                                    onClick: () => go(view().page - 1)
                                },
                                Icon({ name: 'chevron-right', get size() { return 17; }, class: 'icon-flip rotate-180' })
                            )
                        ),
                        h('li',
                            {
                                class: 'flex h-9 items-center px-2 text-ui-sm font-semibold text-text coarse:h-11 @md:hidden',
                                'aria-hidden': 'true'
                            },
                            () =>
                            {
                                const viewNow = view();
                                return locale.t(
                                    'page.of',
                                    { page: locale.n(viewNow.page), pages: locale.n(viewNow.pages) }
                                );
                            }
                        ),
                        For({
                            get each() { return view().items; },
                            key: (item, index) => `${ item }-${ index }`,
                            children: (item) => h('li', { class: 'hidden @md:block' },
                                Show({
                                    get when() { return item() === 'gap'; },
                                    fallback: () => h('button',
                                        {
                                            type: 'button',
                                            class: () => [
                                                'tally flex h-9 min-w-9 cursor-pointer items-center justify-center rounded-control px-2 text-ui-sm font-semibold transition-colors coarse:h-11 coarse:min-w-11',
                                                item() === view().page
                                                    ? 'bg-accent-fill text-accent-ink'
                                                    : 'text-muted hover:bg-raised hover:text-text'
                                            ].join(' '),
                                            'aria-current': () => item() === view().page ? 'page' : undefined,
                                            'aria-label': () => locale.t(
                                                'page.go',
                                                { page: locale.n(item() as number) }
                                            ),
                                            onClick: () => go(item() as number)
                                        },
                                        () => locale.n(item() as number)
                                    ),
                                    children: () => h('span',
                                        {
                                            class: 'flex h-9 w-6 items-center justify-center text-faint',
                                            'aria-hidden': 'true'
                                        },
                                        '…'
                                    )
                                })
                            )
                        }),
                        h('li', {},
                            h('button',
                                {
                                    type: 'button',
                                    class: 'flex h-9 w-9 cursor-pointer items-center justify-center rounded-control text-muted transition-colors hover:bg-raised hover:text-text disabled:cursor-not-allowed disabled:opacity-40 coarse:h-11 coarse:w-11',
                                    'aria-label': () => locale.t('page.next'),
                                    disabled: () =>
                                    {
                                        const viewNow = view();
                                        return viewNow.page >= viewNow.pages;
                                    },
                                    onClick: () => go(view().page + 1)
                                },
                                Icon({ name: 'chevron-right', get size() { return 17; }, class: 'icon-flip' })
                            )
                        )
                    )
                ),
                children: () => h('div', { class: [ 'flex flex-col gap-2 pt-3', props.class ?? '' ].filter(Boolean).join(' ') },
                    h('p', { class: 'text-center text-ui-xs text-faint' },
                        () => locale.t('page.shown', { shown: locale.n(shown()), total: locale.n(props.total) })
                    ),
                    Show({
                        get when() { return more(); },
                        children: () => Button({
                            variant: 'outline',
                            block: true,
                            leading: 'chevron-down',
                            onClick: () => props.onPage(view().page + 1),
                            children: () => props.moreLabel ?? locale.t('page.more', { count: locale.n(remaining()) })
                        })
                    })
                )
            })
        });
    });
}
