import { onCleanup, Portal, untrack, createSignal, createMemo, createEffect, Show, h, componentScope } from 'azerothjs';

import { boxOf, place, viewportOf, type Placed } from '../../../shared/lib/anchor.ts';
import { useEmojiPop } from '../stores/emoji-pop.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import LazyEmojiPicker from './lazy-emoji-picker.component.ts';

export default function EmojiPopover()
{
    return componentScope(() =>
    {
        const pop = useEmojiPop();
        const locale = useLocale();
        const [at, setAt] = createSignal({ x: -9999, y: -9999, side: 'top', align: 'end', arrow: 0 } as Placed);
        const [placed, setPlaced] = createSignal(false);
        let panel: HTMLElement | null = null;
        const current = createMemo(() => pop.current());
        const settle = () =>
        {
            const now = untrack(pop.current);

            if (now === null || panel === null || !now.anchor.isConnected)
            {
                return;
            }

            setAt.set(place(
                boxOf(now.anchor),
                { width: panel.offsetWidth, height: panel.offsetHeight },
                viewportOf(),
                { side: now.side, align: now.align, gap: 8, padding: 8, rtl: locale.dir() === 'rtl' }
            ));
            setPlaced.set(true);
        };

        const choose = (emoji: string) =>
        {
            const now = untrack(pop.current);

            if (now === null)
            {
                return;
            }

            if (!now.keep)
            {
                pop.close();
                now.anchor.focus();
            }

            now.pick(emoji);
        };
        createEffect(() => {
            const now = current();

            setPlaced.set(false);

            if (now === null)
            {
                return;
            }

            const outside = (event: PointerEvent) =>
            {
                const target = event.target as Node;

                if (panel?.contains(target) === true || now.anchor.contains(target))
                {
                    return;
                }

                pop.close();
            };

            const key = (event: KeyboardEvent) =>
            {
                if (event.key === 'Escape')
                {
                    event.stopPropagation();
                    pop.close();
                    now.anchor.focus();
                }
            };

            const moved = () =>
            {
                requestAnimationFrame(settle);
            };

            const sized = new ResizeObserver(moved);

            const frame = requestAnimationFrame(() =>
            {
                if (panel !== null)
                {
                    sized.observe(panel);
                }
                settle();
            });

            document.addEventListener('pointerdown', outside, true);
            document.addEventListener('keydown', key, true);
            window.addEventListener('resize', moved, { passive: true });
            window.addEventListener('scroll', moved, true);

            onCleanup(() =>
            {
                cancelAnimationFrame(frame);
                sized.disconnect();
                document.removeEventListener('pointerdown', outside, true);
                document.removeEventListener('keydown', key, true);
                window.removeEventListener('resize', moved);
                window.removeEventListener('scroll', moved, true);
            });
        });

        return Show({
            get when() { return current() !== null; },
            children: () => Portal({
                children: () => h('div', { class: 'anchor-root fixed inset-0 z-(--z-anchor) pointer-events-none' },
                    h('div',
                        {
                            ref: (element: HTMLDivElement) => panel = element,
                            class: () => [
                                'pointer-events-auto absolute w-[min(22rem,calc(100vw-1rem))] rounded-panel shadow-2xl shadow-black/50 transition-[opacity,scale] duration-150 ease-out motion-reduce:transition-none',
                                at().side === 'bottom' ? 'origin-top' : 'origin-bottom',
                                placed() ? 'scale-100 opacity-100' : 'scale-95 opacity-0'
                            ].join(' '),
                            style: () =>
                            {
                                const atNow = at();
                                return `left: ${ atNow.x }px; top: ${ atNow.y }px`;
                            }
                        },
                        LazyEmojiPicker({ get onPick() { return choose; }, focus: true })
                    )
                )
            })
        });
    });
}
