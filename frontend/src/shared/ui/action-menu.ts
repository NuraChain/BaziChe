import { For, componentScope } from 'azerothjs';

import Icon from '../icons/icon.component.ts';
import type { IconName } from '../icons/registry.ts';
import type { OverlayProps } from '../stores/overlay.store.ts';
import SheetHeader from './sheet-header.ts';
import { button, div, li, span, ul } from './tags.ts';

export interface MenuItem
{
    id: string;
    icon: IconName;
    label: string;
    run: () => void;
}

/**
 * A short list of things to do, opened from one button where several icons would crowd a bar (a
 * chat's head). Each row closes the menu and then does its thing, so what it opens is not stacked
 * on top of the menu.
 */
export default function ActionMenu(props: OverlayProps & { title: string; items: MenuItem[] })
{
    return componentScope(() =>
        div('flex flex-col gap-3 p-5',
            SheetHeader({ get title() { return props.title; }, onClose: () => props.close() }),
            ul({ class: 'flex flex-col gap-1', role: 'menu', 'aria-label': () => props.title },
                For({
                    get each() { return props.items; },
                    key: (item) => item.id,
                    children: (item) => li({ role: 'none' },
                        button({
                            type: 'button',
                            role: 'menuitem',
                            class: 'flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-tile px-3 text-start text-ui-md text-text transition-colors hover:bg-raised/70',
                            onClick: () =>
                            {
                                const run = item().run;

                                props.close();
                                queueMicrotask(run);
                            }
                        },
                        span('flex size-9 shrink-0 items-center justify-center rounded-full bg-raised text-muted',
                            Icon({ get name() { return item().icon; }, size: 18 })
                        ),
                        span('min-w-0 flex-1 truncate', () => item().label))
                    )
                })
            )
        )
    );
}
