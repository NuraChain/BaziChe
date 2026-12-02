import { useNavigate, createSignal, createMemo, h, For, Show, componentScope } from 'azerothjs';

import Button from '../../../shared/ui/button.component.ts';
import Segmented from '../../../shared/ui/segmented.component.ts';
import { openTable } from '../lib/open-table.ts';
import { useCatalogue } from '../stores/catalogue.store.ts';
import { useChat } from '../../chat/stores/chat.store.ts';
import { useLobby } from '../stores/lobby.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { Game, GameId } from '../../../shared/data/games.ts';
import { TEAMS_HINT, formatsWithin, type TableFormat } from '../data/tables.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import SheetHeader from '../../../shared/ui/sheet-header.component.ts';

/** The widest table any game in this product plays, used only while the room's size is unknown. */
const MOST_SEATS = 8;

const keyOf = (format: TableFormat) => `${ format.seats }/${ format.teams }`;

/**
 * Opens a table IN this room, joinable by the people in it and by nobody else.
 *
 * The separation is the whole point and the copy says it in as many words: a table opened here is
 * not in the open list, so quick play cannot drop a stranger into it. The conversation it was
 * opened from IS the guest list - a direct thread means those two people, a group room means that
 * group - which is one membership rather than a second one to keep in step with the first.
 *
 * There is no privacy control on this sheet, deliberately. A table with a room is a room table by
 * construction, and offering the choice would be offering to announce a public table in a private
 * group: the two facts are one, and the server derives the second from the first for exactly that
 * reason.
 *
 * It does not mount until the catalogue has answered, because the seat counts a game plays are the
 * server's word and a `derived` over a resource that has not landed reads an empty list - the
 * create form is gated the same way and for the same reason.
 */
export default function OpenHereSheet(props: OverlayProps & { conversationId: string; game?: GameId; heads?: number })
{
    return componentScope(() =>
    {
        const catalogue = useCatalogue();
        const lobby = useLobby();
        const locale = useLocale();
        const { navigate } = useNavigate();

        const chat = useChat();
        const [game, setGame] = createSignal((props.game ?? 'ludo') as GameId);
        const [pending, setPending] = createSignal(false);
        /**
         * The room is the guest list, so the room's size is the table's ceiling.
         *
         * Nobody outside this conversation can ever take a chair here - that is the whole point of a
         * room table - so a four-seat game opened in a thread between two people is a table that can
         * never be ready and a game that can never start. The sheet simply does not offer it: seat
         * counts above the head count are gone, and a game with no seat count that fits is gone with
         * them, which is what takes four-handed hokm off the list in a direct thread.
         *
         * Falling back to the largest seat count any game plays while the conversation is still loading
         * rather than to some small number, because the fallback must not narrow the offer - a group of
         * eight would otherwise see a two-seat choice for a moment and pick it.
         */
        const capacity = createMemo(() => props.heads ?? chat.conversation(props.conversationId)?.participants.length ?? MOST_SEATS);
        const fits = (id: GameId) => formatsWithin(catalogue.rules(id), capacity());
        const playable = createMemo(() => catalogue.games
            .filter((entry) => catalogue.playable(entry.id))
            .filter((entry) => fits(entry.id).length > 0));
        const allowed = createMemo(() => fits(game()));
        const [picked, setPicked] = createSignal('');
        const choices = createMemo(() => allowed().map((format) => ({
            id: keyOf(format),
            label: format.teams ? locale.t('create.format.teams') : locale.n(format.seats)
        })));
        const choosable = createMemo(() => choices().length > 1);
        /**
         * Null rather than a fallback, because there is no safe number to fall back TO.
         *
         * It was `?? 2`, which reads as a harmless default and defeats the whole cap: the only way
         * `allowed` is empty is that no seat count this game plays fits in this room, and answering
         * that with two opens exactly the unfillable table the cap exists to refuse. Nothing can reach
         * it today - a game with no fitting count is filtered out of `playable` - but a default that is
         * wrong whenever it is used is a trap set for whoever changes the filter.
         */
        const chosen = createMemo(() => { const allowedNow = allowed(); return allowedNow.find((format) => keyOf(format) === picked())
            ?? allowedNow.find((format) => { const allowedNow = allowed(); return format.seats === allowedNow[allowedNow.length - 1].seats; })
            ?? null; });
        const current = createMemo(() =>
        {
            const chosenNow = chosen();
            return chosenNow === null ? '' : keyOf(chosenNow);
        });
        const teamsHint = createMemo(() => chosen()?.teams === true ? TEAMS_HINT[game()] ?? null : null);
        /**
         * How many people play it, as a range or as one number.
         *
         * Built here rather than in the catalogue, because it is interpolation and punctuation and
         * nothing else: a `'{min}-{max}'` entry would be the same string in every language. It wears
         * `tally` so the range does not reverse inside a Persian line.
         */
        const playersOf = (entry: Game) =>
        {
            const counts = fits(entry.id).map((format) => format.seats);
            const low = counts[0] ?? entry.minPlayers;
            const high = counts[counts.length - 1] ?? entry.maxPlayers;

            return low === high ? locale.n(low) : `${ locale.n(low) }-${ locale.n(high) }`;
        };

        const open = () =>
        {
            if (chosen() === null)
            {
                return;
            }

            setPending.set(true);
            openTable(
                lobby.host(game(), { ...catalogue.defaults(game()), seats: chosen()!.seats, teams: chosen()!.teams, roomId: props.conversationId }, []),
                (to) =>
                {
                    props.close(true);
                    navigate(to);
                },
                () => { setPending.set(false); }
            );
        };

        return h('div', { class: 'flex flex-col gap-5 p-5' },
            SheetHeader({
                get title() { return locale.t('openHere.title'); },
                get lead() { return locale.t('openHere.lead'); },
                onClose: () => props.close(false)
            }),
            h('fieldset', { class: 'flex flex-col gap-2' },
                h('legend', { class: 'label mb-2 text-ui-sm text-muted' }, () => locale.t('openHere.game')),
                h('ul', { class: 'grid grid-cols-2 gap-2' },
                    For({
                        get each() { return playable(); },
                        key: (entry) => entry.id,
                        children: (entry) => h('li', {},
                            h('button',
                                {
                                    type: 'button',
                                    class: () => [
                                        'flex w-full items-center gap-2 rounded-tile border px-3 py-3 text-start text-ui-base coarse:py-4',
                                        entry().id === game()
                                            ? 'border-accent bg-accent/10 text-text'
                                            : 'border-line bg-field text-muted'
                                    ].join(' '),
                                    'aria-pressed': () => entry().id === game(),
                                    onClick: () => setGame.set(entry().id)
                                },
                                h('span', { class: 'min-w-0 truncate' }, () => locale.t(entry().nameKey)),
                                h('span', { class: 'tally shrink-0 text-ui-2xs text-faint' }, () => playersOf(entry()))
                            )
                        )
                    })
                )
            ),
            Show({
                get when() { return choosable(); },
                children: () => h('fieldset', { class: 'flex flex-col gap-2' },
                    h('legend', { class: 'label mb-2 text-ui-sm text-muted' }, () => locale.t('create.seats')),
                    Segmented({
                        block: true,
                        get label() { return locale.t('create.seats'); },
                        get value() { return current(); },
                        get items() { return choices(); },
                        onChange: (id) => setPicked.set(id)
                    }),
                    Show({
                        get when() { return teamsHint(); },
                        children: (hint) => h('p', { class: 'text-ui-xs text-faint' }, () => locale.t(hint()))
                    })
                )
            }),
            Button({
                variant: 'primary',
                size: 'lg',
                block: true,
                get loading() { return pending(); },
                onClick: () => open(),
                children: () => locale.t('openHere.open')
            })
        );
    });
}
