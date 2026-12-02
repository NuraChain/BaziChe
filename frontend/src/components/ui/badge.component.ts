import { createMemo, Show, h, componentScope } from 'azerothjs';

import Tooltip from './tooltip.component.ts';
import { useLocale } from '../../stores/locale.store.ts';
import {
    BADGE_DOT_SIZE,
    BADGE_SIZE,
    TONE_DOT,
    TONE_FILL,
    TONE_OUTLINE,
    TONE_PILL,
    TONE_SOFT,
    type BadgeSize,
    type BadgeVariant,
    type Tone
} from './variants.ts';

export default function Badge(props: {
    count?: number;
    text?: string;
    dot?: boolean;
    max?: number;
    tone?: Tone;
    variant?: BadgeVariant;
    size?: BadgeSize;
    anchor?: boolean;
    showZero?: boolean;
    label?: string;
    tip?: string;
    class?: string;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const tone = createMemo(() => props.tone ?? 'accent');
        const size = createMemo(() => props.size ?? 'md');
        const limit = createMemo(() => props.max ?? 99);
        const pill = createMemo(() => props.dot === true && props.text !== undefined);
        const hidden = createMemo(() => props.dot !== true
            && props.text === undefined
            && (props.count ?? 0) <= 0
            && props.showZero !== true);
        const body = createMemo(() => { const limitNow = limit(); return props.text ?? (props.count === undefined
            ? ''
            : (props.count > limitNow ? `${ locale.n(limitNow) }+` : locale.n(props.count))); });
        const paint = createMemo(() => { const toneNow = tone(); return props.variant === 'soft'
            ? TONE_SOFT[toneNow]
            : (props.variant === 'outline' ? TONE_OUTLINE[toneNow] : TONE_FILL[toneNow]); });
        const anchored = createMemo(() => props.anchor === true ? 'absolute -end-0.5 -top-0.5' : '');
        const onHost = createMemo(() => props.tip === undefined ? 'contents' : anchored());
        const onBadge = createMemo(() => props.tip === undefined ? anchored() : '');
        const label = createMemo(() => props.label);
        const role = createMemo(() => props.label === undefined ? undefined : 'status');

        return Show({
            get when() { return !hidden(); },
            children: () => Tooltip({
                get label() { return props.tip ?? ''; },
                get class() { return onHost(); },
                children: () => Show({
                    get when() { return pill(); },
                    fallback: () => Show({
                        get when() { return props.dot === true; },
                        fallback: () => h('span',
                            {
                                class: () => [
                                        'tally inline-flex items-center justify-center rounded-full font-bold leading-none',
                                        BADGE_SIZE[size()],
                                        paint(),
                                        onBadge(),
                                        props.anchor === true ? 'ring-2 ring-void' : '',
                                        props.class ?? ''
                                    ].filter(Boolean).join(' '),
                                'aria-label': () => label(),
                                role: () => role()
                            },
                            () => body()
                        ),
                        children: () => h('span',
                            {
                                class: () => [
                                        'inline-block shrink-0 rounded-full',
                                        BADGE_DOT_SIZE[size()],
                                        TONE_DOT[tone()],
                                        onBadge(),
                                        props.anchor === true ? 'ring-2 ring-void' : '',
                                        props.class ?? ''
                                    ].filter(Boolean).join(' '),
                                'aria-label': () => label(),
                                role: () => role()
                            }
                        )
                    }),
                    children: () => h('span',
                        {
                            class: () => [
                                'inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-ui-xs font-semibold leading-none',
                                TONE_PILL[tone()],
                                onBadge(),
                                props.class ?? ''
                            ].filter(Boolean).join(' '),
                            'aria-label': () => label(),
                            role: () => role()
                        },
                        h('span',
                            {
                                'aria-hidden': 'true',
                                class: () => `h-1.5 w-1.5 shrink-0 rounded-full ${ TONE_DOT[tone()] }`
                            }
                        ),
                        () => body()
                    )
                })
            })
        });
    });
}
