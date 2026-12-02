import { Portal, onMount, h, For, componentScope } from 'azerothjs';

import { isInside } from '../../lib/focus.ts';
import { useOverlay } from '../../stores/overlay.store.ts';
import OverlayLayer from './overlay-layer.component.ts';

export default function OverlayHost()
{
    return componentScope(() =>
    {
        const overlay = useOverlay();
        onMount(() => {
            const onKeyDown = (event: KeyboardEvent) =>
            {
                if (event.key !== 'Escape' || event.defaultPrevented)
                {
                    return;
                }
                const top = overlay.top();
                if (top !== null && top.dismissible)
                {
                    event.preventDefault();
                    top.props.close();
                }
            };
            const onFocusIn = (event: FocusEvent) =>
            {
                const top = overlay.top();
                if (top === null)
                {
                    return;
                }
                const layer = document.querySelector<HTMLElement>(`[data-overlay-layer='${ top.id }']`);
                if (layer !== null && !isInside(layer, event.target as Node | null))
                {
                    layer.querySelector<HTMLElement>('[role="dialog"]')?.focus();
                }
            };
            document.addEventListener('keydown', onKeyDown);
            document.addEventListener('focusin', onFocusIn);
            return () =>
            {
                document.removeEventListener('keydown', onKeyDown);
                document.removeEventListener('focusin', onFocusIn);
            };
        });

        return Portal({
            children: () => h('div', { class: 'fixed inset-0 z-(--z-overlay) pointer-events-none', 'data-overlay-root': true },
                For({
                    get each() { return overlay.items(); },
                    key: (entry) => entry.id,
                    children: (entry) => h('div', { class: 'contents' },
                        OverlayLayer({ get entry() { return entry(); } })
                    )
                })
            )
        });
    });
}
