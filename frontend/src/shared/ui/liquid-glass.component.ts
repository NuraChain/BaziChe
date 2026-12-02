import { type Child, componentScope, createSignal, h, onMount } from 'azerothjs';

import {
    buildFilterSvg,
    generateDisplacementBlobUrl,
    isSafariLike,
    prefersReducedTransparency,
    supportsUrlBackdropFilter
} from '../lib/liquid-glass.ts';

type Mode = 'pending' | 'simple' | 'opaque';

let serial = 0;

/**
 * A liquid glass surface: whatever lies behind it is bent through a lens drawn for its own size and
 * corners (`shared/lib/liquid-glass.ts`), used as its `backdrop-filter`. Ported from Aceternity UI's
 * Liquid Glass, from React to this framework.
 *
 * Chromium refracts. Safari and Firefox get frosted glass (`simpleClass`), and a viewer who asked for
 * less transparency gets a solid surface (`opaqueClass`): a page on a dark ground passes its own.
 *
 * The filter's id and the backdrop are set on the element directly, not as classes, because the id
 * changes with every size the surface comes to and no class can be written out ahead for it.
 */
export default function LiquidGlass(props: {
    children?: Child;
    class?: string;
    /** Corner radius in px. 999 is a pill. */
    radius?: number;
    /** The rim band that bends light, in px. */
    bevelDepth?: number;
    /** How far it bends, in px. */
    scale?: number;
    /** How far the colours split at the rim, in px. */
    aberration?: number;
    /** A blur after the bend, in px. */
    frost?: number;
    /** How much colour is in the glass, 0 to 1. */
    tint?: number;
    /** White glass, or the dark glass of the source's dark mode (neutral-900). */
    tone?: 'light' | 'dark';
    /** Any other colour for the glass, as `R G B` (`59 130 246`); it wins over `tone`. */
    color?: string;
    simpleClass?: string;
    opaqueClass?: string;
})
{
    return componentScope(() =>
    {
        serial += 1;
        const name = `lg-${ serial }`;
        const radius = props.radius ?? 999;
        const bevelDepth = props.bevelDepth ?? 14;
        const scale = props.scale ?? 48;
        const aberration = props.aberration ?? 4;
        const frost = props.frost ?? 0.4;
        const tint = props.tint ?? 0.12;
        const body = props.color ?? (props.tone === 'dark' ? '23 23 23' : '255 255 255');

        const [mode, setMode] = createSignal<Mode>('pending');
        let root: HTMLDivElement | undefined;

        const backdrop = (filter: string | null) =>
        {
            const now = mode();

            if (now === 'opaque')
            {
                return 'none';
            }

            if (now === 'simple')
            {
                return 'blur(20px) saturate(1.4)';
            }

            return filter === null
                ? 'blur(10px) saturate(1.6) brightness(1.04)'
                : `url(#${ filter }) blur(0.5px) saturate(1.85) brightness(1.02)`;
        };

        const paint = (filter: string | null) =>
        {
            if (root === undefined)
            {
                return;
            }

            const value = backdrop(filter);
            root.style.borderRadius = `${ radius }px`;
            root.style.backgroundColor = mode() === 'pending' ? `rgb(${ body } / ${ tint })` : '';
            root.style.backdropFilter = value;
            root.style.setProperty('-webkit-backdrop-filter', value);
            root.dataset.refract = mode() === 'pending' && filter !== null ? 'true' : 'false';
        };

        onMount(() =>
        {
            if (prefersReducedTransparency())
            {
                setMode.set('opaque');
            }
            else if (isSafariLike() || !supportsUrlBackdropFilter())
            {
                setMode.set('simple');
            }

            paint(null);

            if (mode() !== 'pending' || root === undefined)
            {
                return;
            }

            const element = root;
            let blob: string | null = null;
            let lens: HTMLSpanElement | null = null;
            let round = 0;
            let size = '';

            // A new lens for every size: the map is drawn to the pixel, so a stretched one would blur the rim.
            const build = async (width: number, height: number) =>
            {
                round += 1;
                const mine = round;
                const mapUrl = await generateDisplacementBlobUrl({
                    width,
                    height,
                    radius: Math.min(radius, width / 2, height / 2),
                    bevelDepth: Math.min(bevelDepth, Math.min(width, height) / 2),
                    dpr: Math.min(window.devicePixelRatio || 1, 2)
                });

                // Decoded before the filter points at it, so the glass never shows a frame without its lens.
                await new Promise<void>((resolve) =>
                {
                    const image = new Image();
                    image.onload = image.onerror = () => resolve();
                    image.src = mapUrl;
                });

                if (mine !== round || !element.isConnected)
                {
                    URL.revokeObjectURL(mapUrl);
                    return;
                }

                if (blob !== null)
                {
                    URL.revokeObjectURL(blob);
                }
                blob = mapUrl;

                // A fresh id each time: browsers keep a filter's output by its id.
                const id = `${ name }-${ width }x${ height }-${ Date.now().toString(36) }`;
                const next = document.createElement('span');
                next.setAttribute('aria-hidden', 'true');
                next.className = 'pointer-events-none absolute size-0 overflow-hidden';
                next.innerHTML = buildFilterSvg({ id, mapUrl, width, height, scale, aberration, frost });
                element.prepend(next);
                lens?.remove();
                lens = next;
                paint(id);
            };

            const watch = new ResizeObserver(([entry]) =>
            {
                if (entry === undefined)
                {
                    return;
                }

                // The border box, so the map matches the layer the backdrop filter draws on.
                const box = entry.borderBoxSize?.[0];
                const width = Math.max(1, Math.round(box?.inlineSize ?? entry.contentRect.width));
                const height = Math.max(1, Math.round(box?.blockSize ?? entry.contentRect.height));

                if (width > 1 && height > 1 && `${ width }x${ height }` !== size)
                {
                    size = `${ width }x${ height }`;
                    void build(width, height);
                }
            });

            watch.observe(element);

            return () =>
            {
                watch.disconnect();
                round += 1;

                if (blob !== null)
                {
                    URL.revokeObjectURL(blob);
                }
            };
        });

        return h('div',
            {
                ref: (element: HTMLDivElement) => root = element,
                class: () => [
                    'relative overflow-hidden',
                    mode() === 'simple' ? (props.simpleClass ?? 'bg-white/70 dark:bg-neutral-900/60') : '',
                    mode() === 'opaque' ? (props.opaqueClass ?? 'bg-white dark:bg-neutral-900') : '',
                    props.class ?? ''
                ].filter(Boolean).join(' ')
            },
            () => props.children);
    });
}
