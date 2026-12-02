import { createMemo, h, Show, For, componentScope } from 'azerothjs';

import { useLocale } from '../../stores/locale.store.ts';

function quantise(value: number, min: number, max: number, step: number)
{
    const steps = Math.round((value - min) / step);
    return Math.min(max, Math.max(min, Number((min + steps * step).toFixed(6))));
}

export default function Slider(props: {
    value: number;
    min?: number;
    max?: number;
    step?: number;
    label: string;
    hint?: string;
    valueText?: string;
    unit?: string;
    ticks?: number[];
    disabled?: boolean;
    class?: string;
    onChange: (value: number) => void;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();

        let track: HTMLElement | null = null;
        const min = createMemo(() => props.min ?? 0);
        const max = createMemo(() => props.max ?? 1);
        const step = createMemo(() => props.step ?? 0.01);
        const ratio = createMemo(() =>
        {
            const maxNow = max();
            const minNow = min();
            return maxNow === minNow ? 0 : (props.value - minNow) / (maxNow - minNow);
        });
        const percent = createMemo(() => Math.round(Math.min(1, Math.max(0, ratio())) * 100));
        const measured = createMemo(() => props.unit !== undefined);
        const unit = createMemo(() => props.unit ?? '');
        const figure = createMemo(() => measured() ? locale.n(props.value) : (props.valueText ?? locale.n(props.value)));
        const said = createMemo(() => props.valueText ?? (measured() ? `${ locale.n(props.value) } ${ unit() }` : undefined));
        const fromPointer = (clientX: number) =>
        {
            if (track === null || props.disabled === true)
            {
                return;
            }
            const box = track.getBoundingClientRect();
            const raw = (clientX - box.left) / Math.max(1, box.width);
            const along = locale.dir() === 'rtl' ? 1 - raw : raw;
            props.onChange(quantise(min() + along * (max() - min()), min(), max(), step()));
        };

        const nudge = (direction: number) =>
        {
            if (props.disabled === true)
            {
                return;
            }
            props.onChange(quantise(props.value + direction * step(), min(), max(), step()));
        };

        return h('div', { class: () => [ 'flex flex-col gap-2', props.class ?? '' ].filter(Boolean).join(' ') },
            h('div', { class: 'flex items-center justify-between gap-3' },
                h('span', { class: 'text-ui-base font-semibold text-text' }, () => props.label),
                h('span', { class: 'flex items-baseline gap-1 text-ui-sm text-muted' },
                    h('span', { class: 'tally' }, () => figure()),
                    Show({ get when() { return measured(); }, children: () => h('span', {}, () => unit()) })
                )
            ),
            h('div',
                {
                    role: 'slider',
                    ref: (element: HTMLDivElement) => track = element,
                    tabindex: () => props.disabled === true ? -1 : 0,
                    'aria-label': () => props.label,
                    'aria-valuemin': () => min(),
                    'aria-valuemax': () => max(),
                    'aria-valuenow': () => props.value,
                    'aria-valuetext': () => said(),
                    'aria-disabled': () => props.disabled === true,
                    class: () => [
                        'relative flex h-11 w-full touch-none items-center',
                        props.disabled === true ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                    ].join(' '),
                    onPointerdown: (event: PointerEvent) =>
                    {
                        if (props.disabled === true)
                        {
                            return;
                        }
                        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
                        fromPointer(event.clientX);
                    },
                    onPointermove: (event: PointerEvent) =>
                    {
                        if (event.buttons > 0)
                        {
                            fromPointer(event.clientX);
                        }
                    },
                    onKeydown: (event: KeyboardEvent) =>
                    {
                        const forward = locale.dir() === 'rtl' ? -1 : 1;
                        if (event.key === 'ArrowRight')
                        {
                            event.preventDefault();
                            nudge(forward);
                        }
                        else if (event.key === 'ArrowLeft')
                        {
                            event.preventDefault();
                            nudge(-forward);
                        }
                        else if (event.key === 'ArrowUp')
                        {
                            event.preventDefault();
                            nudge(1);
                        }
                        else if (event.key === 'ArrowDown')
                        {
                            event.preventDefault();
                            nudge(-1);
                        }
                        else if (event.key === 'Home')
                        {
                            event.preventDefault();
                            props.onChange(min());
                        }
                        else if (event.key === 'End')
                        {
                            event.preventDefault();
                            props.onChange(max());
                        }
                    }
                },
                h('span', { class: 'absolute inset-x-0 h-1.5 rounded-full bg-sunk', 'aria-hidden': 'true' }),
                h('span',
                    {
                        class: 'absolute inset-inline-start-0 h-1.5 rounded-full bg-accent',
                        'aria-hidden': 'true',
                        style: () => `inline-size: ${ percent() }%`
                    }
                ),
                Show({
                    get when() { return props.ticks !== undefined; },
                    children: () => For({
                        get each() { return props.ticks!; },
                        key: (tick) => tick,
                        children: (tick) => h('span',
                            {
                                class: 'absolute h-2.5 w-0.5 -translate-x-1/2 rounded-full bg-line-strong',
                                'aria-hidden': 'true',
                                style: () =>
                                {
                                    const minNow = min();
                                    return `inset-inline-start: ${ Math.round(((tick() - minNow) / Math.max(1, max() - minNow)) * 100) }%`;
                                }
                            }
                        )
                    })
                }),
                h('span',
                    {
                        class: 'absolute -ms-2.5 h-5 w-5 rounded-full border-2 border-accent bg-field shadow-1 transition-transform duration-100 active:scale-110',
                        'aria-hidden': 'true',
                        style: () => `inset-inline-start: ${ percent() }%`
                    }
                )
            ),
            Show({
                get when() { return props.hint !== undefined; },
                children: () => h('p', { class: 'text-ui-xs text-faint' }, () => props.hint)
            })
        );
    });
}
