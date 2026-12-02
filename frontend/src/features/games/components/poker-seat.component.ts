import { createMemo, h, Show, componentScope } from 'azerothjs';

import CardFace from './card-face.component.ts';
import type { PlateTone } from './plate-tag.ts';
import TablePlate from './table-plate.component.ts';
import TurnClock from './turn-clock.component.ts';
import type { MatchPlayer } from '../../../engine/core/match.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';

export default function PokerSeat(props: {
    who: string;
    ai?: boolean;
    name: string;
    turn: boolean;
    own: boolean;
    remainingMs?: number;
    turnMs?: number;
    dim: boolean;
    tag?: string;
    tone?: PlateTone;
    bubble?: string;
    below: boolean;
    anchor: 'start' | 'end' | 'centre';
    button: boolean;
    stack: string;
    onBank?: (event: MouseEvent) => void;
    bankLabel: string;
    holds: boolean;
    cards: number;
    shown: readonly number[];
    shownSays: string;
    named: string;
    won: boolean;
    bet: string;
    discs: number;
    landing: boolean;
    look?: MatchPlayer['look'];
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const dealing = createMemo(() => props.button);
        const timed = createMemo(() => props.turn);
        const tabled = createMemo(() => props.shown.length > 0);
        const leading = createMemo(() => props.shown[0] ?? 0);
        const trailing = createMemo(() => props.shown[1] ?? 0);
        const holding = createMemo(() => props.holds && !tabled());
        const first = createMemo(() => props.cards < 1);
        const second = createMemo(() => props.cards < 2);
        const bet = createMemo(() => props.bet);
        const discs = createMemo(() => props.discs);
        const landing = createMemo(() => props.landing);
        const betting = createMemo(() => bet() !== '');
        const named = createMemo(() => props.named);
        const naming = createMemo(() => named() !== '' && !betting() && !second());
        const won = createMemo(() => props.won);

        return [
            TablePlate({
                get who() { return props.who; },
                get ai() { return props.ai; },
                get look() { return props.look; },
                get name() { return props.name; },
                get turn() { return props.turn; },
                get remainingMs() { return props.remainingMs; },
                get turnMs() { return props.turnMs; },
                get dim() { return props.dim; },
                get tag() { return props.tag; },
                get tone() { return props.tone; },
                get bubble() { return props.bubble; },
                get below() { return props.below; },
                get anchor() { return props.anchor; },
                get facts()
                {
                    return h('span', { class: 'contents' },
                        h('span',
                            {
                                class: 'poker-bankroll tally font-bold text-gold',
                                role: () => props.onBank ? 'button' : undefined,
                                tabindex: () => props.onBank ? 0 : undefined,
                                'aria-label': () => props.onBank ? `${ props.bankLabel } · ${ props.stack }` : undefined,
                                onClick: (event: MouseEvent) => props.onBank?.(event),
                                onKeydown: (event: KeyboardEvent) =>
                                {
                                    if (props.onBank && (event.key === 'Enter' || event.key === ' '))
                                    {
                                        event.preventDefault();
                                        (event.currentTarget as HTMLElement).click();
                                    }
                                }
                            },
                            () => props.stack
                        ),
                        Show({
                            get when() { return dealing(); },
                            children: () => h('span', { class: 'sr-only' }, () => locale.t('poker.dealer'))
                        })
                    );
                },
                get trail()
                {
                    return h('span', { class: 'contents' },
                        Show({
                            get when() { return timed(); },
                            children: () => TurnClock({
                                get remainingMs() { return props.remainingMs; },
                                get over() { return false; },
                                get yours() { return props.own; },
                                brief: true,
                                get class() { return props.own ? 'poker-clock' : 'sr-only'; }
                            })
                        })
                    );
                }
            }),
            Show({
                get when() { return holding(); },
                children: () => h('span', { class: 'poker-backs', 'aria-hidden': 'true' },
                    h('span', { class: 'card-back', 'data-coming': () => first() ? 'true' : undefined }),
                    h('span', { class: 'card-back', 'data-coming': () => second() ? 'true' : undefined })
                )
            }),
            Show({
                get when() { return tabled(); },
                children: () => h('span', { class: 'poker-backs poker-shown', role: 'img', 'aria-label': props.shownSays },
                    h('span', { class: 'poker-face', 'data-coming': () => first() ? 'true' : undefined },
                        CardFace({ get card() { return leading(); } })
                    ),
                    h('span', { class: 'poker-face', 'data-coming': () => second() ? 'true' : undefined },
                        CardFace({ get card() { return trailing(); } })
                    )
                )
            }),
            Show({
                get when() { return naming(); },
                children: () => h('span', { class: 'poker-named', 'data-won': () => won() ? 'true' : undefined },
                    () => named()
                )
            }),
            Show({
                get when() { return betting(); },
                children: () => h('span', { class: 'poker-bet', 'data-landing': () => landing() ? 'true' : undefined },
                    h('span', { class: 'chip-stack', 'aria-hidden': 'true', 'data-discs': () => discs() }),
                    h('span', { class: 'tally' }, () => bet())
                )
            })
        ];
    });
}
