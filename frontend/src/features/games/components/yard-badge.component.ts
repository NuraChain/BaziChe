import { createMemo, h, For, Show, componentScope } from 'azerothjs';

import DieFace from './die-face.component.ts';
import TablePlate, { type PlateTeam } from './table-plate.component.ts';
import TurnClock from './turn-clock.component.ts';
import { goneKey, type PlateTone } from './plate-tag.ts';
import { INITIAL } from './seats.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { nextMissForfeits } from '../../../../../backend/src/contract.ts';
import type { LudoSeat, MatchPlayer } from '../../../engine/core/match.ts';

const PIPS = [0, 1, 2, 3];

export default function YardBadge(props: {
    player: MatchPlayer;
    seat: LudoSeat;
    home?: number;
    corner: string;
    mine?: number;
    active: boolean;
    controls: number;
    colours: string[];
    partner: boolean;
    die?: number;
    finished: boolean;
    bubble?: string;
    remainingMs?: number;
    turnMs?: number;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const people = usePeople();
        const person = createMemo(() => people.byHandle(props.player.who));
        const mine = createMemo(() => props.player.seat === props.mine);
        const turn = createMemo(() => props.active && !props.finished);
        const home = createMemo(() => props.home ?? props.seat.home);
        const rolled = createMemo(() => props.die !== undefined && !props.finished);
        const name = createMemo(() => { const personNow = person(); return mine()
            ? locale.t('match.you')
            : (personNow === null ? props.player.who : locale.text(personNow.displayName)); });
        const thrown = createMemo(() => props.die === undefined
            ? ''
            : (mine()
                ? locale.t('match.turn.rolled', { die: locale.n(props.die) })
                : locale.t('match.rolled.them', { name: name(), die: locale.n(props.die) })));
        const missed = createMemo(() => props.player.timeouts ?? 0);
        const warned = createMemo(() => nextMissForfeits(missed()) && !props.finished);
        const routine = createMemo(() => props.player.result === undefined && !props.seat.out && missed() === 0);
        const helping = createMemo(() => routine() && turn() && props.controls !== props.player.seat);
        const partnered = createMemo(() => routine() && !helping() && props.partner);
        const sided = createMemo(() => props.colours.length > 1);
        const paint = createMemo(() => sided()
            ? `--ink: var(--ludo-${ props.seat.colour }); --team-a: var(--ludo-${ props.colours[0] }); --team-b: var(--ludo-${ props.colours[1] })`
            : `--ink: var(--ludo-${ props.seat.colour })`);
        const says = createMemo(() => (() =>
        {
            if (props.player.result === 'won')
            {
                return locale.t('card.won');
            }

            if (props.seat.out || props.player.result === 'abandoned')
            {
                return locale.t(goneKey(props.player.exit));
            }

            if (props.player.result === 'lost')
            {
                return locale.t('card.lost');
            }

            if (props.player.result === 'void')
            {
                return locale.t('card.void');
            }

            if (missed() > 0)
            {
                return locale.plural('card.missed', missed());
            }

            if (!turn())
            {
                return locale.t('card.waiting');
            }

            return mine() ? locale.t('card.yourTurn') : locale.t('card.turn');
        })());
        const tag = createMemo(() => (() =>
        {
            if (!routine())
            {
                return says();
            }

            if (helping())
            {
                return locale.t('card.helping');
            }

            return partnered() ? locale.t('card.partner') : undefined;
        })());
        const tagged = createMemo(() =>
        {
            const tagNow = tag();
            return tagNow !== undefined && tagNow !== '';
        });
        const team = createMemo(() => ((): PlateTeam | undefined =>
        {
            if (!sided())
            {
                return undefined;
            }

            if (mine() || partnered())
            {
                return { side: props.seat.side };
            }

            if (props.partner)
            {
                return { side: props.seat.side, says: locale.t('card.partner') };
            }

            return {
                side: props.seat.side,
                says: props.mine === undefined ? locale.t('team.n', { n: locale.n(props.seat.side + 1) }) : locale.t('card.opponent')
            };
        })());
        const tone = createMemo(() => ((): PlateTone =>
        {
            if (warned())
            {
                return 'danger';
            }

            if (props.player.result === 'won')
            {
                return 'live';
            }

            return missed() > 0 && !props.finished ? 'gold' : 'neutral';
        })());

        return h('div',
            {
                class: 'yard-badge flex min-inline-0 data-[corner=top-left]:[grid-area:tl] data-[corner=top-right]:[grid-area:tr] data-[corner=bottom-left]:[grid-area:bl] data-[corner=bottom-right]:[grid-area:br] data-[corner$=left]:justify-start data-[corner$=right]:justify-end fit-wide:data-[corner^=top]:[align-self:start] fit-wide:data-[corner^=bottom]:[align-self:end]',
                'data-corner': () => props.corner,
                style: () => paint()
            },
            TablePlate({
                get who() { return props.player.who; },
                get ai() { return props.player.ai; },
                get look() { return props.player.look; },
                get name() { return name(); },
                get turn() { return turn(); },
                get remainingMs() { return props.remainingMs; },
                get turnMs() { return props.turnMs; },
                get ink() { return `var(--ludo-${ props.seat.colour })`; },
                get dim() { return props.seat.out; },
                get team() { return team(); },
                get bubble() { return props.bubble; },
                get below() { return props.corner.startsWith('top'); },
                get anchor() { return props.corner.endsWith('right') ? 'end' : 'start'; },
                get marker()
                {
                    return h('span',
                        {
                            class: 'grid place-items-center inline-[1.1rem] block-[1.1rem] rounded-[999px] bg-[color:color-mix(in_srgb,var(--ink)_70%,white)] text-bright-ink text-[0.625rem] font-extrabold leading-none [box-shadow:0_0_0_2px_var(--void)]',
                            'aria-hidden': 'true'
                        },
                        () => INITIAL[props.seat.colour]
                    );
                },
                get facts()
                {
                    return h('span', { class: 'contents' },
                        h('span',
                            {
                                class: 'plate-pips flex flex-none items-center gap-[3px]',
                                role: 'img',
                                'aria-label': () => locale.plural('match.tokens', home())
                            },
                            For({
                                get each() { return PIPS; },
                                key: (pip) => pip,
                                children: (pip) => h('span',
                                    {
                                        class: 'flex-none rounded-[999px] border-[color:color-mix(in_oklab,var(--ink)_75%,transparent)] data-[home=true]:border-[color:var(--ink)] data-[home=true]:bg-(--ink) data-[home=true]:[box-shadow:0_0_6px_-1px_var(--ink)] inline-[0.5rem] block-[0.5rem] border-[1.5px]',
                                        'aria-hidden': 'true',
                                        'data-home': () => pip() < home() ? 'true' : 'false'
                                    }
                                )
                            })
                        ),
                        Show({
                            get when() { return routine(); },
                            children: () => h('span', { class: 'sr-only' }, () => says())
                        }),
                        h('span', { class: 'plate-tabs' },
                            Show({
                                get when() { return tagged(); },
                                children: () => h('span',
                                    { class: 'table-plate-tag', 'data-tone': () => tone(), dir: () => locale.dir() },
                                    () => tag()
                                )
                            }),
                            Show({
                                get when() { return turn(); },
                                children: () => h('span', { class: 'contents', dir: () => locale.dir() },
                                    TurnClock({
                                        get remainingMs() { return props.remainingMs; },
                                        get over() { return false; },
                                        get yours() { return mine(); },
                                        brief: true,
                                        class: 'plate-timer'
                                    })
                                )
                            })
                        )
                    );
                },
                get trail()
                {
                    return rolled()
                        ? h('span',
                            {
                                class: 'block flex-none inline-[1.75rem] block-[1.75rem] [filter:drop-shadow(0_4px_6px_rgb(0_0_0/0.55))]'
                            },
                            DieFace({
                                get value() { return props.die!; },
                                size: 'fill',
                                get label() { return thrown(); }
                            })
                        )
                        : undefined;
                }
            })
        );
    });
}
