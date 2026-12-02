import { createMemo, h, Show, For, componentScope } from 'azerothjs';

import HokmMark, { type SeatMark } from './hokm-mark.component.ts';
import type { PlateTone } from './plate-tag.ts';
import TablePlate, { type PlateTeam } from './table-plate.component.ts';
import TurnClock from './turn-clock.component.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import type { MatchPlayer } from '../../../engine/core/match.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';

export const SIDE_TONE = ['text-accent', 'text-gold', 'text-live'];

export default function HokmSeat(props: {
    side: string;
    who: string;
    ai?: boolean;
    name: string;
    turn: boolean;
    yours: boolean;
    remainingMs?: number;
    turnMs?: number;
    out: boolean;
    team?: PlateTeam;
    tag?: string;
    tone?: PlateTone;
    bubble?: string;
    mark: SeatMark;
    colour: number;
    tricks: number;
    held: number;
    backs: number;
    look?: MatchPlayer['look'];
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const timed = createMemo(() => props.turn);
        const pile = createMemo(() => Array.from({ length: props.backs }, (_, index) => index));

        return [
            TablePlate({
                get who() { return props.who; },
                get ai() { return props.ai; },
                get look() { return props.look; },
                get name() { return props.name; },
                get turn() { return props.turn; },
                get remainingMs() { return props.remainingMs; },
                get turnMs() { return props.turnMs; },
                get dim() { return props.out; },
                get team() { return props.team; },
                get tag() { return props.tag; },
                get tone() { return props.tone; },
                get bubble() { return props.bubble; },
                get below() { return props.side !== 'bottom'; },
                get anchor()
                {
                    return props.side.endsWith('right') ? 'end' : props.side.endsWith('left') ? 'start' : 'centre';
                },
                get marker()
                {
                    return HokmMark({ get mark() { return props.mark; }, get dealer() { return locale.t('hokm.dealer'); } });
                },
                get facts()
                {
                    return h('span', { class: 'contents' },
                        h('span', { class: 'flex items-center gap-0.5', 'aria-hidden': 'true' },
                            Icon({
                                name: 'trophy',
                                get size() { return 11; },
                                get class() { return SIDE_TONE[props.colour % SIDE_TONE.length]; }
                            }),
                            h('span', { class: 'tally' }, () => locale.n(props.tricks))
                        ),
                        h('span', { class: 'flex items-center gap-0.5', 'aria-hidden': 'true' },
                            Icon({ name: 'cards', get size() { return 11; } }),
                            h('span', { class: 'tally' }, () => locale.n(props.held))
                        ),
                        h('span', { class: 'sr-only' },
                            () => locale.plural('hokm.tricks', props.tricks),
                            ', ',
                            () => locale.plural('hokm.held', props.held),
                            () => props.mark === 'dealer' ? `, ${ locale.t('hokm.dealer') }` : ''
                        )
                    );
                }
            }),
            Show({
                get when() { return timed(); },
                children: () => TurnClock({
                    get remainingMs() { return props.remainingMs; },
                    get over() { return false; },
                    get yours() { return props.yours; },
                    brief: true,
                    dark: true,
                    class: 'hokm-clock'
                })
            }),
            h('span',
                {
                    class: 'hokm-pile',
                    'aria-hidden': 'true',
                    style: () => `--n: ${ props.backs }`,
                    'data-empty': () => props.backs === 0 ? 'true' : undefined
                },
                For({
                    get each() { return pile(); },
                    key: (back) => back,
                    children: (back) => h('span', { class: 'card-back', style: () => `--i: ${ back() }` })
                })
            )
        ];
    });
}
