import { createMemo, h, Show, componentScope } from 'azerothjs';

import type { GateReading } from '../services/voice.gate.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';

export const METER_FLOOR = -80;

const along = (db: number) => Math.min(1, Math.max(0, (db - METER_FLOOR) / -METER_FLOOR));

export default function VoiceMeter(props: { reading: GateReading | null; label: string; idle: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const known = createMemo(() => props.reading !== null);
        const open = createMemo(() => props.reading !== null && props.reading.open);
        const level = createMemo(() => props.reading === null ? METER_FLOOR : Math.round(Math.min(0, Math.max(METER_FLOOR, props.reading.level))));
        const fill = createMemo(() => props.reading === null ? 0 : along(props.reading.level));
        const bar = createMemo(() => props.reading === null ? 0 : Math.round(along(props.reading.threshold) * 1000) / 10);
        const idle = createMemo(() => props.idle);
        const said = createMemo(() => locale.t(open() ? 'voice.levelOpenAt' : 'voice.levelClosedAt', { n: locale.n(level()) }));

        return h('div', { class: 'flex flex-col gap-1.5' },
            h('div',
                {
                    class: 'relative h-2.5 w-full overflow-hidden rounded-full bg-sunk',
                    role: 'meter',
                    'aria-valuemax': '0',
                    'aria-label': () => props.label,
                    'aria-valuemin': METER_FLOOR,
                    'aria-valuenow': () => level(),
                    'aria-valuetext': () => said(),
                    'data-open': () => open() ? 'true' : undefined
                },
                h('span',
                    {
                        'aria-hidden': 'true',
                        class: () => [
                            'voice-meter-fill absolute inset-0 rounded-full transition-transform duration-75',
                            open() ? 'bg-live' : 'bg-faint',
                            locale.dir() === 'rtl' ? 'origin-right' : 'origin-left'
                        ].join(' '),
                        style: () => `transform: scaleX(${ fill() })`
                    }
                ),
                Show({
                    get when() { return known(); },
                    children: () => h('span',
                        {
                            class: 'voice-meter-bar absolute inset-y-0 w-0.5 -ms-px bg-text',
                            'aria-hidden': 'true',
                            style: () => `inset-inline-start: ${ bar() }%`
                        }
                    )
                })
            ),
            Show({
                get when() { return !known(); },
                children: () => h('p', { class: 'text-ui-xs text-faint' }, () => idle())
            })
        );
    });
}
