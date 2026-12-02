import { useNavigate, createSignal, createMemo, h, Show, For, componentScope } from 'azerothjs';

import FeatureOff from '../../wallet/components/feature-off.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import Toggle from '../../../shared/ui/switch.component.ts';
import Chip from '../../../shared/ui/chip.component.ts';
import Segmented, { type SegmentItem } from '../../../shared/ui/segmented.component.ts';
import SheetHeader from '../../../shared/ui/sheet-header.component.ts';
import { STAKE_LADDER } from '../../../../../backend/src/contract.ts';
import type { GameId } from '../../../shared/data/games.ts';
import { formatsOf, type TableMode } from '../data/tables.ts';
import { faceOf, paceOf } from '../lib/clocks.ts';
import { nuraOf } from '../../wallet/lib/nura.ts';
import { openTable } from '../lib/open-table.ts';
import { cubeAsked, fitted, recallAsk, rememberAsk } from '../lib/quick-asks.ts';
import { useCatalogue } from '../stores/catalogue.store.ts';
import { useLobby } from '../stores/lobby.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import { useVault } from '../../wallet/stores/vault.store.ts';

const BLINDS = ['low', 'mid', 'high'] as const;

export default function QuickFinder(props: OverlayProps & { game: GameId })
{
    return componentScope(() =>
    {
        const catalogue = useCatalogue();
        const lobby = useLobby();
        const locale = useLocale();
        const toasts = useToasts();
        const vaults = useVault();
        const { navigate } = useNavigate();
        const [game, setGame] = createSignal(props.game);
        const [ask, setAsk] = createSignal(recallAsk(props.game, catalogue.rules(props.game)));
        const [pending, setPending] = createSignal(false);
        const [stake, setStake] = createSignal(null as string | null);
        const rules = createMemo(() => catalogue.rules(game()));
        const playable = createMemo(() => catalogue.games.filter((entry) => catalogue.playable(entry.id)));
        const formats = createMemo(() => formatsOf(rules()));
        const several = createMemo(() => playable().length > 1);
        const sized = createMemo(() => formats().length > 1);
        const paced = createMemo(() => rules().modes.length > 1);
        const aimed = createMemo(() => rules().targets.length > 1);
        const cubed = createMemo(() => cubeAsked(ask(), rules()));
        const staked = createMemo(() => rules().hasBlinds);
        const clocked = createMemo(() => rules().clocks.length > 0 && (ask().mode ?? 'live') === 'live');
        const mode = createMemo(() => ask().mode ?? 'live');
        const handed = createMemo(() => game() === 'hokm');
        const busy = createMemo(() => pending() || lobby.finding().includes(game()));
        const held = createMemo(() => vaults.state());
        const vault = createMemo(() =>
        {
            const heldNow = held();
            return heldNow !== null && heldNow.configured ? heldNow : null;
        });
        const paidOff = createMemo(() =>
        {
            const heldNow = held();
            return heldNow !== null && !heldNow.configured;
        });
        const paying = createMemo(() =>
        {
            const vaultNow = vault();
            return vaultNow !== null && vaultNow.may === 'yes' && mode() === 'live';
        });
        const offering = createMemo(() => mode() === 'live' && (paying() || paidOff()));
        const ladder = createMemo(() => vault()?.ladder ?? (paidOff() ? [...STAKE_LADDER] : []));
        const staking = createMemo(() =>
        {
            const stakeNow = stake();
            return paying() && stakeNow !== null && ladder().includes(stakeNow) ? stakeNow : null;
        });
        const wagering = createMemo(() => staking() !== null);
        const choose = (next: Record<string, unknown>) =>
        {
            if (!busy())
            {
                setAsk.set(fitted(next, rules()));
            }
        };

        const pick = (next: GameId) =>
        {
            if (!busy())
            {
                setGame.set(next);
                setAsk.set(recallAsk(next, catalogue.rules(next)));
            }
        };

        const find = async () =>
        {
            if (busy())
            {
                return;
            }

            const asked = game();
            const wager = staking();

            setPending.set(true);
            rememberAsk(asked, ask());

            const signed = wager === null ? null : await vaults.signSearch(asked, wager);

            if (signed !== null && 'said' in signed)
            {
                setPending.set(false);
                toasts.show({ kind: 'warning', text: locale.t(signed.said) });
                return;
            }

            openTable(
                lobby.quick(asked, ask(), wager === null || signed === null ? undefined : { stake: wager, signature: signed.signature }).then((id) =>
                {
                    const elsewhere = lobby.seated().find((table) => table.id === id && table.game !== asked);
                    const named = catalogue.games.find((entry) => entry.id === elsewhere?.game);

                    if (named !== undefined)
                    {
                        toasts.show({ kind: 'info', text: locale.t('quickMatch.stillPlaying', { game: locale.t(named.nameKey) }) });
                    }

                    return id;
                }),
                (to) =>
                {
                    props.close(true);
                    navigate(to);
                },
                () => setPending.set(false)
            );
        };

        return h('div', { class: 'flex flex-col gap-5 p-5' },
            SheetHeader({
                get title() { return locale.t('quickMatch.title'); },
                get lead() { return locale.t('quickMatch.lead'); },
                onClose: () => props.close(false)
            }),
            h('div',
                {
                    class: () => busy() ? 'flex flex-col gap-5 opacity-60' : 'flex flex-col gap-5',
                    inert: () => busy() ? '' : undefined
                },
                Show({
                    get when() { return several(); },
                    children: () => h('fieldset', { class: 'flex flex-col gap-2' },
                        h('legend', { class: 'label mb-2 text-ui-sm text-muted' }, () => locale.t('quickMatch.game')),
                        h('ul', { class: 'flex flex-wrap gap-2' },
                            For({
                                get each() { return playable(); },
                                key: (entry) => entry.id,
                                children: (entry) => h('li', {},
                                    Chip({
                                        get selected() { return entry().id === game(); },
                                        onClick: () => pick(entry().id),
                                        children: () => h('span', {}, () => locale.t(entry().nameKey))
                                    })
                                )
                            })
                        )
                    )
                }),
                Show({
                    get when() { return sized(); },
                    children: () => h('fieldset', { class: 'flex flex-col gap-2' },
                        h('legend', { class: 'label mb-2 text-ui-sm text-muted' }, () => locale.t('create.seats')),
                        h('ul', { class: 'flex flex-wrap gap-2' },
                            h('li', {},
                                Chip({
                                    get selected() { return ask().seats === undefined; },
                                    onClick: () => choose({ ...ask(), seats: undefined, teams: undefined }),
                                    children: () => h('span', {}, () => locale.t('quickMatch.any'))
                                })
                            ),
                            For({
                                get each() { return formats(); },
                                key: (format) => `${ format.seats }/${ format.teams }`,
                                children: (format) => h('li', {},
                                    Chip({
                                        get icon() { return format().teams ? 'versus' : 'people'; },
                                        get selected()
                                        {
                                            const askNow = ask();
                                            const formatNow = format();
                                            return askNow.seats === formatNow.seats && askNow.teams === formatNow.teams;
                                        },
                                        onClick: () =>
                                        {
                                            const formatNow = format();
                                            return choose({ ...ask(), seats: formatNow.seats, teams: formatNow.teams });
                                        },
                                        children: () => h('span', {},
                                            () =>
                                            {
                                                const formatNow = format();
                                                return formatNow.teams
                                                    ? locale.t('create.format.teams')
                                                    : locale.plural('common.players', formatNow.seats);
                                            }
                                        )
                                    })
                                )
                            })
                        )
                    )
                }),
                Show({
                    get when() { return paced(); },
                    children: () => h('fieldset', { class: 'flex flex-col gap-2' },
                        h('legend', { class: 'label mb-2 text-ui-sm text-muted' }, () => locale.t('create.pace')),
                        Segmented({
                            block: true,
                            get label() { return locale.t('create.pace'); },
                            get value() { return mode(); },
                            get items(): SegmentItem[]
                            {
                                return [
                                    { id: 'live', label: locale.t('games.mode.live'), icon: 'zap' },
                                    { id: 'turns', label: locale.t('games.mode.turns'), icon: 'clock' }
                                ];
                            },
                            onChange: (id) => choose({ ...ask(), mode: id as TableMode })
                        }),
                        h('p', { class: 'text-ui-xs text-faint' },
                            () => locale.t(mode() === 'live' ? 'games.mode.liveHint' : 'games.mode.turnsHint')
                        )
                    )
                }),
                Show({
                    get when() { return clocked(); },
                    children: () => h('fieldset', { class: 'flex flex-col gap-2' },
                        h('legend', { class: 'label mb-2 text-ui-sm text-muted' }, () => locale.t('create.clock')),
                        h('ul', { class: 'flex flex-wrap gap-2' },
                            h('li', {},
                                Chip({
                                    get selected() { return ask().clock === undefined; },
                                    onClick: () => choose({ ...ask(), clock: undefined }),
                                    children: () => h('span', {}, () => locale.t('quickMatch.any'))
                                })
                            ),
                            For({
                                get each() { return [...rules().clocks]; },
                                key: (id) => id,
                                children: (id) => h('li', {},
                                    Chip({
                                        icon: 'timer',
                                        get selected() { return ask().clock === id(); },
                                        onClick: () => choose({ ...ask(), clock: id() }),
                                        children: () => h('span', {},
                                            h('span', { class: 'tally' }, () => faceOf(locale, id())),
                                            ' ',
                                            () => locale.t(`clock.${ paceOf(id()) }`)
                                        )
                                    })
                                )
                            })
                        )
                    )
                }),
                Show({
                    get when() { return offering(); },
                    children: () => h('fieldset', { class: 'flex flex-col gap-2' },
                        h('legend', { class: 'label mb-2 text-ui-sm text-muted' }, () => locale.t('create.stake')),
                        h('ul', { class: 'flex flex-wrap gap-2' },
                            h('li', {},
                                Chip({
                                    get selected() { return !wagering(); },
                                    onClick: () => setStake.set(null),
                                    children: () => h('span', {}, () => locale.t('create.stake.free'))
                                })
                            ),
                            For({
                                get each() { return ladder(); },
                                key: (amount) => amount,
                                children: (amount) => h('li', {},
                                    Chip({
                                        icon: 'coins',
                                        get selected() { return staking() === amount(); },
                                        get disabled() { return !paying(); },
                                        onClick: () => setStake.set(amount()),
                                        children: () => h('span', {},
                                            h('span', { class: 'tally' }, () => locale.n(nuraOf(amount()))),
                                            ' NURA'
                                        )
                                    })
                                )
                            })
                        ),
                        Show({
                            get when() { return paidOff(); },
                            children: () => FeatureOff({ feature: 'paid', brief: true })
                        }),
                        Show({
                            get when() { return wagering(); },
                            children: () => h('p', { class: 'text-ui-xs text-faint' },
                                () => locale.t('quickMatch.stakeHint')
                            )
                        })
                    )
                }),
                Show({
                    get when() { return aimed(); },
                    children: () => h('fieldset', { class: 'flex flex-col gap-2' },
                        h('legend', { class: 'label mb-2 text-ui-sm text-muted' }, () => locale.t('create.target')),
                        h('ul', { class: 'flex flex-wrap gap-2' },
                            h('li', {},
                                Chip({
                                    get selected() { return ask().target === undefined; },
                                    onClick: () => choose({ ...ask(), target: undefined }),
                                    children: () => h('span', {}, () => locale.t('quickMatch.any'))
                                })
                            ),
                            For({
                                get each() { return [...rules().targets]; },
                                key: (value) => value,
                                children: (value) => h('li', {},
                                    Chip({
                                        icon: 'target',
                                        get selected() { return ask().target === value(); },
                                        onClick: () => choose({ ...ask(), target: value() }),
                                        children: () => h('span', {},
                                            () => locale.plural(
                                                handed() ? 'create.target.hands' : 'create.target.points',
                                                value()
                                            )
                                        )
                                    })
                                )
                            })
                        )
                    )
                }),
                Show({
                    get when() { return cubed(); },
                    children: () => h('fieldset', { class: 'flex flex-col gap-2' },
                        h('legend', { class: 'label mb-2 text-ui-sm text-muted' }, () => locale.t('create.cube')),
                        h('ul', { class: 'flex flex-wrap gap-2' },
                            h('li', {},
                                Chip({
                                    get selected() { return ask().cube === undefined; },
                                    onClick: () => choose({ ...ask(), cube: undefined }),
                                    children: () => h('span', {}, () => locale.t('quickMatch.any'))
                                })
                            ),
                            h('li', {},
                                Chip({
                                    get selected() { return ask().cube === true; },
                                    onClick: () => choose({ ...ask(), cube: true }),
                                    children: () => h('span', {}, () => locale.t('quickMatch.cube.on'))
                                })
                            ),
                            h('li', {},
                                Chip({
                                    get selected() { return ask().cube === false; },
                                    onClick: () => choose({ ...ask(), cube: false }),
                                    children: () => h('span', {}, () => locale.t('quickMatch.cube.off'))
                                })
                            )
                        )
                    )
                }),
                Show({
                    get when() { return staked(); },
                    children: () => h('fieldset', { class: 'flex flex-col gap-2' },
                        h('legend', { class: 'label mb-2 text-ui-sm text-muted' }, () => locale.t('create.blinds')),
                        h('ul', { class: 'flex flex-wrap gap-2' },
                            h('li', {},
                                Chip({
                                    get selected() { return ask().blinds === undefined; },
                                    onClick: () => choose({ ...ask(), blinds: undefined }),
                                    children: () => h('span', {}, () => locale.t('quickMatch.any'))
                                })
                            ),
                            For({
                                get each() { return [...BLINDS]; },
                                key: (level) => level,
                                children: (level) => h('li', {},
                                    Chip({
                                        get selected() { return ask().blinds === level(); },
                                        onClick: () => choose({ ...ask(), blinds: level() }),
                                        children: () => h('span', {}, () => locale.t(`create.blinds.${ level() }`))
                                    })
                                )
                            })
                        )
                    )
                })
            ),
            Show({
                get when() { return !wagering(); },
                children: () => Toggle({
                    get checked() { return ask().humansOnly === true; },
                    get disabled() { return busy(); },
                    get label() { return locale.t('quickMatch.humansOnly'); },
                    get description()
                    {
                        return locale.t(ask().humansOnly === true ? 'quickMatch.humansOnlyHint' : 'quickMatch.aiSeats');
                    },
                    onChange: (checked) => choose({ ...ask(), humansOnly: checked })
                })
            }),
            Button({
                variant: 'primary',
                size: 'lg',
                block: true,
                leading: 'play',
                get loading() { return busy(); },
                onClick: () => void find(),
                children: () => locale.t('quickMatch.find')
            }),
            h('span', { class: 'sr-only', role: 'status' }, () => pending() ? locale.t('quickMatch.busy') : '')
        );
    });
}
