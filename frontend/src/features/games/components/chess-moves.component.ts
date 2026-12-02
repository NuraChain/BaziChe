import { untrack, createMemo, createEffect, h, Show, For, componentScope } from 'azerothjs';

import ChessSan from './chess-san.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import { copyText } from '../../../shared/lib/clipboard.ts';
import { pgnOf, type PgnGame } from '../lib/pgn.ts';
import { chessOf } from '../../../engine/core/match.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useReview } from '../../admin/stores/review.store.ts';
import type { MatchView } from '../../../shared/api/api.ts';

const PIECE = /^[KQRBN]/;

const PROMOTED = /=([QRBN])/;

const NEAR_END = 24;

/** Where a key takes a finished game being stepped through, from how many of its moves are shown. */
const STEPS: Record<string, ((at: number, count: number) => number) | undefined> = {
    ArrowLeft: (at) => at - 1,
    ArrowRight: (at) => at + 1,
    Home: () => 0,
    End: (_, count) => count
};

/**
 * A move as a score sheet in figurine notation draws it: the piece that moved, the squares, the piece
 * a pawn became. Every figure is drawn from the ivory set, whichever side moved, as a printed sheet
 * draws one shape a piece: the column says the side, and an ebony figure is lost on a dark panel.
 */
export function figuresOf(san: string)
{
    const lead = PIECE.test(san) ? `w${ san[0].toLowerCase() }` : undefined;
    const body = lead === undefined ? san : san.slice(1);
    const promoted = PROMOTED.exec(body);

    return promoted === null
        ? { lead, head: body, promo: undefined, tail: '' }
        : { lead, head: body.slice(0, promoted.index), promo: `w${ promoted[1].toLowerCase() }`, tail: body.slice(promoted.index + 2) };
}

/** A game's result as PGN writes it: who won, a draw, or nothing for a game called off or still going. */
const resultOf = (match: MatchView): PgnGame['result'] =>
{
    const over = chessOf(match)?.over;

    if (match.finishedAt === undefined || over === undefined || over.reason === 'abort')
    {
        return '*';
    }

    if (over.winner === undefined)
    {
        return '1/2-1/2';
    }

    return over.winner === chessOf(match)?.white ? '1-0' : '0-1';
};

export default function ChessMoves(props: { match: MatchView })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const review = useReview();
        const view = createMemo(() => chessOf(props.match));
        const notation = createMemo(() => view()?.notation ?? []);
        const plies = createMemo(() => notation().map((san, ply) => ({ ply, n: Math.floor(ply / 2) + 1, white: ply % 2 === 0, ...figuresOf(san), san })));
        const played = createMemo(() => notation().length > 0);
        const finished = createMemo(() => played() && props.match.finishedAt !== undefined);
        const shown = createMemo(() => (() =>
        {
            const now = review.looking();

            return finished() && now !== null && now.match === props.match.id && now.ply < notation().length ? now.ply : notation().length;
        })());
        const stepping = createMemo(() => shown() < notation().length);
        const last = createMemo(() => shown() - 1);
        const said = createMemo(() => (() =>
        {
            if (!stepping())
            {
                return '';
            }

            const move = plies()[shown() - 1];

            return move === undefined
                ? locale.t('chess.review.atStart')
                : locale.t('chess.review.at', { move: `${ locale.n(move.n) }${ move.white ? '.' : '...' } ${ move.san }` });
        })());
        let list: HTMLElement | null = null;
        let near = true;
        createEffect(() => {
            void notation().length;

            untrack(() =>
            {
                if (list !== null && near && !stepping())
                {
                    list.scrollTop = list.scrollHeight;
                }
            });
        });
        createEffect(() => {
            const at = last();

            untrack(() =>
            {
                if (stepping())
                {
                    list?.querySelector<HTMLElement>(`[data-ply="${ at }"]`)?.scrollIntoView?.({ block: 'nearest' });
                }
            });
        });
        /** Shows the board after `ply` of the moves; all of them leave the game as it ended. */
        const go = (ply: number) =>
        {
            const count = untrack(() => notation().length);
            const to = Math.min(Math.max(ply, 0), count);

            if (to === count)
            {
                review.end();

                return;
            }

            review.show(untrack(() => props.match.id), to);
        };

        const step = (event: KeyboardEvent) =>
        {
            const move = STEPS[event.key];

            if (move === undefined || !untrack(() => finished()))
            {
                return;
            }

            event.preventDefault();
            go(move(untrack(() => shown()), untrack(() => notation().length)));
        };

        const whoAt = (seat: number) => props.match.players.find((one) => one.seat === seat)?.who ?? '';

        const copy = () =>
        {
            const match = props.match;
            const board = chessOf(match);

            if (board === null)
            {
                return;
            }

            void copyText(pgnOf({
                site: location.origin,
                date: new Date(match.startedAt),
                white: whoAt(board.white),
                black: whoAt(1 - board.white),
                result: resultOf(match),
                ...(board.clock === undefined ? {} : { clock: { base: board.clock.base, increment: board.clock.increment } }),
                notation: board.notation
            }), 'chess.moves.copied', { dedupe: 'pgn' });
        };

        return h('section',
            {
                class: 'flex min-h-0 flex-1 flex-col',
                'aria-label': () => locale.t('chess.moves.title'),
                onKeydown: step
            },
            Show({
                get when() { return played(); },
                fallback: () => h('p', { class: 'm-auto px-4 py-8 text-center text-ui-sm text-muted' },
                    () => locale.t('chess.moves.none')
                ),
                children: () => h('ol',
                    {
                        class: 'chess-moves',
                        role: 'list',
                        dir: 'ltr',
                        ref: (element: HTMLOListElement) => list = element,
                        onScroll: () =>
                        {
                            near = list === null || list.scrollHeight - list.scrollTop - list.clientHeight < NEAR_END;
                        }
                    },
                    For({
                        get each() { return plies(); },
                        key: (one) => one.ply,
                        children: (one) => h('li', { class: 'contents', role: 'listitem' },
                            h('span',
                                {
                                    class: 'chess-moves-n',
                                    'aria-hidden': 'true',
                                    'data-black': () => one().white ? undefined : 'true'
                                },
                                () => `${ locale.n(one().n) }.`
                            ),
                            Show({
                                get when() { return finished(); },
                                fallback: () => h('span',
                                    {
                                        class: 'chess-san',
                                        'data-ply': () => one().ply,
                                        'data-last': () => one().ply === last() ? 'true' : undefined
                                    },
                                    ChessSan({
                                        get lead() { return one().lead; },
                                        get head() { return one().head; },
                                        get promo() { return one().promo; },
                                        get tail() { return one().tail; },
                                        get n() { return one().n; },
                                        get white() { return one().white; },
                                        get san() { return one().san; }
                                    })
                                ),
                                children: () => h('button',
                                    {
                                        type: 'button',
                                        class: 'chess-san',
                                        'data-ply': () => one().ply,
                                        'data-last': () => one().ply === last() ? 'true' : undefined,
                                        'aria-current': () => one().ply === last() ? 'step' : undefined,
                                        onClick: () => go(one().ply + 1)
                                    },
                                    ChessSan({
                                        get lead() { return one().lead; },
                                        get head() { return one().head; },
                                        get promo() { return one().promo; },
                                        get tail() { return one().tail; },
                                        get n() { return one().n; },
                                        get white() { return one().white; },
                                        get san() { return one().san; }
                                    })
                                )
                            })
                        )
                    })
                )
            }),
            h('p', { class: 'sr-only', 'aria-live': 'polite' }, () => said()),
            h('footer', { class: 'flex shrink-0 items-center gap-2 border-t border-line px-3 py-2' },
                Show({
                    get when() { return finished(); },
                    children: () => h('div',
                        {
                            class: 'flex items-center gap-0.5',
                            dir: 'ltr',
                            role: 'group',
                            'aria-label': () => locale.t('chess.review.title')
                        },
                        IconButton({
                            icon: 'chevron-first',
                            get label() { return locale.t('chess.review.start'); },
                            variant: 'ghost',
                            size: 'sm',
                            get disabled() { return shown() === 0; },
                            onClick: () => go(0)
                        }),
                        IconButton({
                            icon: 'chevron-left',
                            get label() { return locale.t('chess.review.back'); },
                            variant: 'ghost',
                            size: 'sm',
                            get disabled() { return shown() === 0; },
                            onClick: () => go(untrack(() => shown()) - 1)
                        }),
                        IconButton({
                            icon: 'chevron-right',
                            get label() { return locale.t('chess.review.forward'); },
                            variant: 'ghost',
                            size: 'sm',
                            get disabled() { return !stepping(); },
                            onClick: () => go(untrack(() => shown()) + 1)
                        }),
                        IconButton({
                            icon: 'chevron-last',
                            get label() { return locale.t('chess.review.end'); },
                            variant: 'ghost',
                            size: 'sm',
                            get disabled() { return !stepping(); },
                            onClick: () => go(untrack(() => notation().length))
                        })
                    )
                }),
                Button({
                    variant: 'secondary',
                    size: 'sm',
                    leading: 'copy',
                    class: 'ms-auto',
                    get disabled() { return !played(); },
                    get onClick() { return copy; },
                    children: () => locale.t('chess.moves.copy')
                })
            )
        );
    });
}
