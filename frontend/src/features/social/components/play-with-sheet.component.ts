import { useNavigate, createSignal, createMemo, h, Show, For, componentScope } from 'azerothjs';

import type { Game, GameId } from '../../../shared/data/games.ts';
import { formatsOf } from '../../games/data/tables.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { openTable } from '../../games/lib/open-table.ts';
import { useCatalogue } from '../../games/stores/catalogue.store.ts';
import { useLobby } from '../../games/stores/lobby.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import { useParty } from '../stores/party.store.ts';
import { usePeople } from '../stores/people.store.ts';
import GameIcon from '../../games/components/game-icon.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import Panel from '../../../shared/ui/panel.component.ts';
import SheetHeader from '../../../shared/ui/sheet-header.component.ts';
import PartyPanel from './party-panel.component.ts';

export default function PlayWithSheet(props: OverlayProps & { personId: string; teamable: boolean })
{
    return componentScope(() =>
    {
        const party = useParty();
        const people = usePeople();
        const catalogue = useCatalogue();
        const lobby = useLobby();
        const locale = useLocale();
        const { navigate } = useNavigate();
        const [asking, setAsking] = createSignal('');
        const [opening, setOpening] = createSignal('');
        const name = createMemo(() => people.byHandle(props.personId)?.displayName ?? props.personId);
        const mine = createMemo(() => party.party());
        const teamed = createMemo(() => mine() !== null);
        const together = createMemo(() =>
        {
            const mineNow = mine();
            return mineNow !== null && (mineNow.leader === props.personId || mineNow.member === props.personId);
        });
        const unread = createMemo(() => !party.known() && party.failed() !== null);
        const paired = (game: Game) => props.teamable && formatsOf(catalogue.rules(game.id)).some((format) => format.teams);
        const playable = createMemo(() => catalogue.games.filter((game) => catalogue.playable(game.id)));
        const pairs = createMemo(() => playable().filter(paired));
        const solos = createMemo(() => playable().filter((game) => !paired(game)));
        const offered = createMemo(() => !together() && playable().length > 0);
        const lead = createMemo(() => offered() && pairs().length > 0 ? locale.t('party.sheet.lead') : undefined);
        const team = (game: GameId) =>
        {
            if (party.working('invite'))
            {
                return;
            }

            setAsking.set(game);
            void party.invite(props.personId, game);
        };

        const host = (game: GameId) =>
        {
            if (opening() !== '')
            {
                return;
            }

            setOpening.set(game);
            openTable(
                lobby.host(game, catalogue.defaults(game), [props.personId]),
                (to) =>
                {
                    props.close(true);
                    navigate(to);
                },
                () => setOpening.set('')
            );
        };

        return h('div', { class: 'flex flex-col gap-5 p-5' },
            SheetHeader({
                get title() { return locale.t('party.sheet.title', { name: name() }); },
                get lead() { return lead(); },
                onClose: () => props.close(false)
            }),
            Show({
                get when() { return unread(); },
                children: () => Panel({
                    tone: 'danger',
                    class: 'flex flex-col gap-3',
                    children: () => [
                        h('p', { class: 'flex items-start gap-2 text-ui-sm text-text', role: 'alert' },
                            Icon({ name: 'alert', get size() { return 16; }, class: 'mt-0.5 shrink-0 text-danger' }),
                            h('span', {}, () => locale.t('party.loadFailed'))
                        ),
                        Button({
                            variant: 'secondary',
                            size: 'sm',
                            leading: 'refresh',
                            class: 'self-start',
                            onClick: () => void party.refresh().catch(() => undefined),
                            children: () => locale.t('common.retry')
                        })
                    ]
                })
            }),
            Show({ get when() { return teamed(); }, children: () => PartyPanel() }),
            Show({
                get when() { return offered(); },
                children: () => h('ul',
                    {
                        class: 'flex flex-col divide-y divide-line rounded-panel border border-line bg-field px-3',
                        'aria-label': () => locale.t('app.nav.games')
                    },
                    For({
                        get each() { return pairs(); },
                        key: (game) => game.id,
                        children: (game) => h('li', {},
                            h('div',
                                {
                                    class: 'flex flex-wrap items-center gap-x-3 gap-y-2 py-3',
                                    role: 'group',
                                    'aria-label': () => locale.t(game().nameKey)
                                },
                                GameIcon({ get game() { return game().id; }, class: 'h-9 w-9 shrink-0' }),
                                h('span', { class: 'min-w-0 flex-1 truncate text-ui-base font-semibold text-text' },
                                    () => locale.t(game().nameKey)
                                ),
                                h('div', { class: 'flex basis-full gap-2' },
                                    Button({
                                        variant: 'primary',
                                        size: 'sm',
                                        leading: 'versus',
                                        class: 'flex-1 whitespace-nowrap',
                                        get loading() { return asking() === game().id && party.working('invite'); },
                                        onClick: () => team(game().id),
                                        children: () => locale.t('party.teamUp')
                                    }),
                                    Button({
                                        variant: 'outline',
                                        size: 'sm',
                                        leading: 'lock',
                                        class: 'flex-1 whitespace-nowrap',
                                        get loading() { return opening() === game().id; },
                                        onClick: () => host(game().id),
                                        children: () => locale.t('party.private')
                                    })
                                )
                            )
                        )
                    }),
                    For({
                        get each() { return solos(); },
                        key: (game) => game.id,
                        children: (game) => h('li', {},
                            h('div',
                                {
                                    class: 'flex items-center gap-3 py-3',
                                    role: 'group',
                                    'aria-label': () => locale.t(game().nameKey)
                                },
                                GameIcon({ get game() { return game().id; }, class: 'h-9 w-9 shrink-0' }),
                                h('span', { class: 'min-w-0 flex-1 truncate text-ui-base font-semibold text-text' },
                                    () => locale.t(game().nameKey)
                                ),
                                Button({
                                    variant: 'outline',
                                    size: 'sm',
                                    leading: 'lock',
                                    class: 'shrink-0 whitespace-nowrap',
                                    get loading() { return opening() === game().id; },
                                    onClick: () => host(game().id),
                                    children: () => locale.t('party.private')
                                })
                            )
                        )
                    })
                )
            })
        );
    });
}
