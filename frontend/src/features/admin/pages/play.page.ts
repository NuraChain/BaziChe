import { createResource, useHead, createMemo, h, Show, For, componentScope } from 'azerothjs';

import type { AdminPlay } from '../../../../../backend/src/contract.ts';
import { client } from '../../../shared/api/api.ts';
import GameSwitch, { GAME_COLUMNS } from '../components/game-switch.component.ts';
import PlayMatches from '../components/play-matches.component.ts';
import PlayTables from '../components/play-tables.component.ts';
import ReasonSheet from '../components/reason-sheet.component.ts';
import AdminHead from '../components/admin-head.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import FilterBar from '../../../shared/ui/filter-bar.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import { GAMES } from '../../../shared/data/games.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { createGuesses, type Guess } from '../../../shared/lib/guess.ts';
import { useAddress } from '../../../shared/lib/page-param.ts';
import { whyStaffRefused } from '../lib/staff-words.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { useSession } from '../../account/stores/session.store.ts';

const VIEWS = ['games', 'matches', 'tables', 'stuck'] as const;

export default function PlayPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const overlay = useOverlay();
        const address = useAddress();
        const session = useSession();

        useHead({ title: () => locale.t('admin.section.play') });

        const read = createResource(() => client.admin.play(), { name: 'admin.play' });

        const guesses = createGuesses<AdminPlay>();
        const shown = createMemo(() => VIEWS.find((one) => one === address.text('view')) ?? 'games');
        const held = createMemo(() => read.data() ?? null);
        const trouble = createMemo(() => read.error());
        const waiting = createMemo(() => held() === null && trouble() === null);
        const failed = createMemo(() => held() === null && trouble() !== null);
        const games = createMemo(() =>
        {
            const heldNow = held();
            return heldNow === null ? [] : guesses.over(heldNow).games;
        });
        const listed = createMemo(() => games().length > 0);
        const onGames = createMemo(() => shown() === 'games');
        const onMatches = createMemo(() =>
        {
            const shownNow = shown();
            return shownNow === 'matches' || shownNow === 'stuck';
        });
        const onTables = createMemo(() => shown() === 'tables');
        const matchList = createMemo(() => shown() === 'stuck' ? 'stuck' as const : 'all' as const);
        const stuck = createMemo(() => held()?.stuck ?? 0);
        const me = createMemo(() => session.account());
        const reader = createMemo(() =>
        {
            const meNow = me();
            return meNow === null ? undefined : { handle: meNow.handle, role: meNow.staff ?? null };
        });
        const views = createMemo(() => { const heldNow = held(); const stuckNow = stuck(); return [
            { id: 'games', label: locale.t('admin.play.view.games') },
            { id: 'matches', label: locale.t('admin.play.view.matches'), ...(heldNow === null ? {} : { count: heldNow.games.reduce((total, one) => total + one.matches, 0) }) },
            { id: 'tables', label: locale.t('admin.play.view.tables'), ...(heldNow === null ? {} : { count: heldNow.games.reduce((total, one) => total + one.tables, 0) }) },
            ...(stuckNow > 0 || shown() === 'stuck' ? [{ id: 'stuck', label: locale.t('admin.play.view.stuck'), count: stuckNow }] : [])
        ]; });
        const nameOf = (game: string) =>
        {
            const known = GAMES.find((one) => one.id === game);

            return known === undefined ? game : locale.t(known.nameKey);
        };

        const reread = async () =>
        {
            await read.refetch();

            if (read.error() !== null)
            {
                throw read.error();
            }

            guesses.landed();
        };

        const switched = (game: string, on: boolean): Guess<AdminPlay> => (from) => ({
            ...from,
            games: from.games.map((one) => (one.game === game ? { ...one, status: on ? 'available' : 'disabled' } : one))
        });

        const flip = async (game: string, on: boolean) =>
        {
            const name = nameOf(game);
            const reason = await overlay.open(
                ReasonSheet,
                {
                    title: locale.t(on ? 'admin.play.ask.on' : 'admin.play.ask.off', { game: name }),
                    lead: locale.t(on ? 'admin.play.ask.onLead' : 'admin.play.ask.offLead', { game: name }),
                    confirm: locale.t(on ? 'admin.play.confirm.on' : 'admin.play.confirm.off'),
                    destructive: !on
                },
                { label: locale.t('admin.section.play') }
            ).closed;

            if (typeof reason !== 'string')
            {
                return;
            }

            const sent = guesses.during(switched(game, on), () => client.admin.switchGame({ params: { game }, input: { on, reason } }), reread);

            await attempt(sent, locale.t(on ? 'admin.play.done.on' : 'admin.play.done.off', { game: name }), whyStaffRefused);
        };

        return h('div', { class: 'flex flex-col gap-6 @container' },
            AdminHead({
                get title() { return locale.t('admin.section.play'); },
                get lead() { return locale.t('admin.play.lead'); },
                get how() { return locale.t('admin.play.how'); }
            }),
            FilterBar({
                get items() { return views(); },
                get value() { return shown(); },
                get label() { return locale.t('admin.play.views'); },
                onChange: (id) => address.write({ view: id === 'games' ? '' : id })
            }),
            Show({
                get when() { return onGames(); },
                children: () => [
                    Show({
                        get when() { return waiting(); },
                        children: () => Skeleton({ get lines() { return 4; }, avatar: true })
                    }),
                    Show({
                        get when() { return failed(); },
                        children: () => ErrorState({
                            get error() { return trouble(); },
                            get title() { return locale.t('admin.play.failed'); },
                            onRetry: () => void read.refetch()
                        })
                    }),
                    Show({
                        get when() { return listed(); },
                        children: () => h('section', { 'aria-labelledby': 'admin-play-games', class: 'flex flex-col gap-3' },
                            h('h2', { id: 'admin-play-games', class: 'text-ui-lg font-semibold text-text' },
                                () => locale.t('admin.play.games')
                            ),
                            h('div', { class: 'overflow-hidden rounded-panel border border-line bg-field' },
                                h('div',
                                    {
                                        'aria-hidden': 'true',
                                        'data-columns': true,
                                        class: () => `hidden gap-x-4 border-b border-line px-4 py-2.5 text-ui-xs font-semibold text-faint @2xl:grid ${ GAME_COLUMNS }`
                                    },
                                    h('span', { class: 'col-start-2' }, () => locale.t('admin.play.column.game')),
                                    h('span', {}, () => locale.t('admin.play.column.playing')),
                                    h('span', {}, () => locale.t('admin.play.column.waiting'))
                                ),
                                h('ul', { class: 'divide-y divide-line', 'data-games': true },
                                    For({
                                        get each() { return games(); },
                                        key: (one) => one.game,
                                        children: (row) => h('li', {},
                                            GameSwitch({
                                                get row() { return row(); },
                                                onSwitch: (on) => void flip(row().game, on)
                                            })
                                        )
                                    })
                                )
                            )
                        )
                    })
                ]
            }),
            Show({
                get when() { return onMatches(); },
                children: () => PlayMatches({
                    get list() { return matchList(); },
                    get reader() { return reader(); },
                    onEnded: () => read.refetch()
                })
            }),
            Show({
                get when() { return onTables(); },
                children: () => PlayTables({ get reader() { return reader(); }, onClosed: () => read.refetch() })
            })
        );
    });
}
