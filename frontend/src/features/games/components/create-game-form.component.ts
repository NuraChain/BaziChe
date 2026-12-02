import { Link, createMemo, createSignal, h, Show, For, componentScope } from 'azerothjs';

import { ApiError } from '../../../shared/api/api.ts';
import { whyRefused } from '../lib/open-table.ts';
import type { Game } from '../../../shared/data/games.ts';
import type { Person } from '../../../shared/data/person.ts';
import { cubeLive } from '../../../../../backend/src/contract.ts';
import { teamsOf } from '../../../../../backend/src/contract.ts';
import { MAX_STAKE_WEI, MIN_TABLE_STAKE_WEI, STAKE_STEP_WEI, cutOf, feeFor, potOf, shareOf } from '../../../../../backend/src/contract.ts';
import { TEAMS_HINT, formatsOf, isValidTable, type Blinds, type TableConfig, type TableFormat, type TableMode, type TablePrivacy } from '../data/tables.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { faceOf, paceOf } from '../lib/clocks.ts';
import { amountOf, nuraOf } from '../../wallet/lib/nura.ts';
import { useSocial } from '../../social/stores/social.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useAccount } from '../../account/stores/account.store.ts';
import { useCatalogue } from '../stores/catalogue.store.ts';
import { useLobby } from '../stores/lobby.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import { usePresence } from '../../social/stores/presence.store.ts';
import { useVault } from '../../wallet/stores/vault.store.ts';
import FeatureOff from '../../wallet/components/feature-off.component.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import Chip from '../../../shared/ui/chip.component.ts';
import Input from '../../../shared/ui/input.component.ts';
import SearchInput from '../../../shared/ui/search-input.component.ts';
import Segmented, { type SegmentItem } from '../../../shared/ui/segmented.component.ts';
import Toggle from '../../../shared/ui/switch.component.ts';
import { PANEL_TONE } from '../../../shared/ui/variants.ts';

/** The dollar shortcuts a paid table is offered, once the staff have said what a dollar is in NURA. */
const USD_SHORTCUTS = [1, 3, 10];

export default function CreateGameForm(props: { game: Game; onCreated: (tableId: string) => void })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const toasts = useToasts();
        const catalogue = useCatalogue();
        const lobby = useLobby();
        const account = useAccount();
        const presence = usePresence();
        const people = usePeople();
        const social = useSocial();
        const vaults = useVault();
        const rules = createMemo(() => catalogue.rules(props.game.id));
        const defaults = createMemo(() => catalogue.defaults(props.game.id));
        const [seats, setSeats] = createSignal(defaults().seats);
        const [paired, setPaired] = createSignal(defaults().teams);
        const [mode, setMode] = createSignal(defaults().mode as TableMode);
        const [privacy, setPrivacy] = createSignal(defaults().privacy as TablePrivacy);
        const [linkAudience, setLinkAudience] = createSignal('friends' as 'friends' | 'everyone');
        const [target, setTarget] = createSignal(defaults().target);
        const [cube, setCube] = createSignal(defaults().cube);
        const [blinds, setBlinds] = createSignal(defaults().blinds as Blinds);
        const [clock, setClock] = createSignal(defaults().clock);
        const [chat, setChat] = createSignal(defaults().chat);
        const [voice, setVoice] = createSignal(defaults().voice);
        const [invitees, setInvitees] = createSignal([] as string[]);
        const [query, setQuery] = createSignal('');
        const [pending, setPending] = createSignal(false);
        /** Free, one of the dollar shortcuts by how many dollars, or an amount typed in NURA. */
        const [pick, setPick] = createSignal('free' as 'free' | 'custom' | number);
        const [typed, setTyped] = createSignal('');
        const hasCube = createMemo(() => rules().hasCube);
        const hasBlinds = createMemo(() => rules().hasBlinds);
        const clocked = createMemo(() => rules().clocks.length > 0 && mode() === 'live');
        const cubeOffered = createMemo(() => cubeLive(target(), true));
        const cubed = createMemo(() => cubeLive(target(), cube()));
        const formats = createMemo(() => formatsOf(rules()));
        const choosable = createMemo(() => formats().length > 1);
        const teams = createMemo(() => teamsOf(rules().partners, seats(), paired()));
        const sideCall = createMemo(() => teams() && voice() !== 'off');
        const teamsHint = createMemo(() => teams() ? TEAMS_HINT[props.game.id] ?? null : null);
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
        const paying = createMemo(() => vault() !== null && mode() === 'live');
        const offering = createMemo(() => (vault() !== null || paidOff()) && mode() === 'live');
        const payable = createMemo(() => vault()?.may === 'yes');
        /** The least of the vault's ceiling and the app's own: a table is never opened past either. */
        const most = createMemo(() =>
        {
            const vaultNow = vault();
            return vaultNow === null
                ? '0'
                : BigInt(vaultNow.maxStake) < MAX_STAKE_WEI ? vaultNow.maxStake : MAX_STAKE_WEI.toString();
        });
        /** What the staff say a dollar is, rounded down to a step a stake can be: a guide, never the amount signed for. */
        const perDollar = createMemo(() => vault()?.usd ?? null);
        const shortcuts = createMemo(() => perDollar() === null
            ? []
            : USD_SHORTCUTS
                .map((usd) => ({ usd, wei: (BigInt(perDollar()!) * BigInt(usd) / STAKE_STEP_WEI * STAKE_STEP_WEI).toString() }))
                .filter((one) => BigInt(one.wei) >= MIN_TABLE_STAKE_WEI && BigInt(one.wei) <= BigInt(most())));
        const customWei = createMemo(() => amountOf(typed(), MIN_TABLE_STAKE_WEI.toString(), most()));
        const chosen = createMemo(() => pick() === 'custom' ? customWei() : (shortcuts().find((one) => one.usd === pick())?.wei ?? null));
        const wager = createMemo(() => paying() && payable() ? chosen() : null);
        const typing = createMemo(() => pick() === 'custom' && offering());
        const mistyped = createMemo(() => pick() === 'custom' && typed().trim() !== '' && customWei() === null);
        const mistypedLine = createMemo(() => locale.t('create.stake.amountBad', { min: locale.n(nuraOf(MIN_TABLE_STAKE_WEI.toString())), max: locale.n(nuraOf(most()), { maximumFractionDigits: 4 }) }));
        const staked = createMemo(() => wager() !== null);
        const fee = createMemo(() =>
        {
            const vaultNow = vault();
            return vaultNow === null ? 0 : feeFor(vaultNow, props.game.id);
        });
        const pot = createMemo(() => potOf(BigInt(wager() ?? '0'), seats()));
        const potLine = createMemo(() => { const teamsNow = teams(); const potNow = pot(); const feeNow = fee(); return locale.t(teamsNow ? 'create.stake.potTeams' : 'create.stake.pot', {
            pot: locale.n(nuraOf(potNow), { maximumFractionDigits: 4 }),
            fee: locale.n(nuraOf(cutOf(potNow, feeNow)), { maximumFractionDigits: 4 }),
            share: locale.n(nuraOf(shareOf(potNow, feeNow, teamsNow ? 2 : 1)), { maximumFractionDigits: 4 })
        }); });
        const free = createMemo(() => vault()?.balances?.free ?? '0');
        const short = createMemo(() => staked() && BigInt(free()) < BigInt(wager() ?? '0'));
        const shortLine = createMemo(() => locale.t('create.stake.short', { free: locale.n(nuraOf(free()), { maximumFractionDigits: 4 }) }));
        const barred = createMemo(() => paying() && !payable());
        const barredLine = createMemo(() =>
        {
            const vaultNow = vault();
            return vaultNow === null || vaultNow.may === 'yes' ? '' : locale.t(`tables.refused.${ vaultNow.may }`);
        });
        const pointed = createMemo(() => short() || barred());
        const config = createMemo(() =>
        {
            const wagerNow = wager();
            const clockNow = clock();
            return ({ game: props.game.id, seats: seats(), mode: mode(), privacy: privacy(), linkAudience: linkAudience(), target: target(), cube: cubed(), blinds: blinds(), chat: chat(), voice: voice(), teams: teams(), ...(wagerNow === null ? {} : { stake: wagerNow }), ...(clocked() && clockNow !== undefined ? { clock: clockNow } : {}) } satisfies TableConfig);
        });
        const tooMany = createMemo(() => invitees().length > seats() - 1);
        const valid = createMemo(() => isValidTable(config(), rules()) && !tooMany() && !(paying() && pick() !== 'free' && wager() === null));
        const friends = createMemo(() => ((): Person[] =>
        {
            const user = account.user();
            if (user === null)
            {
                return [];
            }
            const needle = query().trim().toLowerCase();
            const rank = (person: Person): number => (presence.isOnline(person.id) ? 0 : 1);
            return social.friends()
                .map((id) => people.byHandle(id))
                .filter((person): person is Person => person !== null)
                .filter((person) => needle === '' || person.displayName.toLowerCase().includes(needle) || person.handle.includes(needle))
                .sort((a, b) => rank(a) - rank(b));
        })());
        const alone = createMemo(() => friends().length === 0);
        const nobody = createMemo(() => locale.t(query().trim() === '' ? 'create.friendless' : 'create.noFriends'));
        const privacyHint = createMemo(() => { const privacyNow = privacy(); return locale.t(privacyNow === 'friends'
            ? 'create.privacy.friendsHint'
            : (privacyNow === 'public' ? 'create.privacy.publicHint' : 'create.privacy.inviteHint')); });
        const choose = (format: TableFormat) =>
        {
            setSeats.set(format.seats);
            setPaired.set(format.teams);
        };

        const toggleInvite = (id: string) =>
        {
            setInvitees.set(invitees().includes(id) ? invitees().filter((entry) => entry !== id) : [...invitees(), id]);
        };

        const submit = () =>
        {
            if (!valid() || pending())
            {
                return;
            }
            setPending.set(true);
            void lobby.host(props.game.id, config(), invitees())
                .then((tableId) => props.onCreated(tableId))
                .catch((error: unknown) =>
                {
                    setPending.set(false);
                    const refused = error instanceof ApiError && error.status >= 400 && error.status < 500;
                    toasts.show({ kind: 'warning', text: locale.t(whyRefused(error, refused ? 'create.refused' : 'state.errorLead')) });
                });
        };

        return h('form',
            {
                class: 'flex flex-col gap-7',
                onSubmit: (event: SubmitEvent) =>
                {
                    event.preventDefault();
                    submit();
                }
            },
            Show({
                get when() { return choosable(); },
                children: () => h('fieldset', { class: 'flex flex-col gap-2' },
                    h('legend', { class: 'label mb-2 text-ui-sm text-muted' }, () => locale.t('create.seats')),
                    h('ul', { class: 'flex flex-wrap gap-2' },
                        For({
                            get each() { return formats(); },
                            key: (format) => `${ format.seats }/${ format.teams }`,
                            children: (format) => h('li', {},
                                Chip({
                                    get icon() { return format().teams ? 'versus' : 'people'; },
                                    get selected()
                                    {
                                        const formatNow = format();
                                        return seats() === formatNow.seats && teams() === formatNow.teams;
                                    },
                                    onClick: () => choose(format()),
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
                    ),
                    Show({
                        get when() { return teamsHint(); },
                        children: (hint) => h('p', { class: 'text-ui-xs text-faint' }, () => locale.t(hint()))
                    })
                )
            }),
            Show({
                get when() { return rules().modes.length > 1; },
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
                        onChange: (id) => setMode.set(id as TableMode)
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
                        For({
                            get each() { return [...rules().clocks]; },
                            key: (id) => id,
                            children: (id) => h('li', {},
                                Chip({
                                    icon: 'timer',
                                    get selected() { return clock() === id(); },
                                    onClick: () => setClock.set(id()),
                                    children: () => h('span', {},
                                        h('span', { class: 'tally' }, () => faceOf(locale, id())),
                                        ' ',
                                        () => locale.t(`clock.${ paceOf(id()) }`)
                                    )
                                })
                            )
                        })
                    ),
                    h('p', { class: 'text-ui-xs text-faint' }, () => locale.t('create.clockHint'))
                )
            }),
            Show({
                get when() { return offering(); },
                children: () => h('fieldset', { class: 'flex flex-col gap-2' },
                    h('legend', { class: 'label mb-2 text-ui-sm text-muted' }, () => locale.t('create.stake')),
                    h('ul', { class: 'flex flex-wrap gap-2' },
                        h('li', {},
                            Chip({
                                get selected() { return pick() === 'free'; },
                                onClick: () => setPick.set('free'),
                                children: () => h('span', {}, () => locale.t('create.stake.free'))
                            })
                        ),
                        For({
                            get each() { return shortcuts(); },
                            key: (one) => one.usd,
                            children: (one) => h('li', {},
                                Chip({
                                    icon: 'coins',
                                    get selected() { return pick() === one().usd; },
                                    get disabled() { return !payable(); },
                                    onClick: () => setPick.set(one().usd),
                                    children: () => h('span', {},
                                        () =>
                                        {
                                            const oneNow = one();
                                            return locale.t(
                                                'create.stake.usd',
                                                {
                                                    usd: locale.n(oneNow.usd),
                                                    nura: locale.n(nuraOf(oneNow.wei), { maximumFractionDigits: 4 })
                                                }
                                            );
                                        }
                                    )
                                })
                            )
                        }),
                        h('li', {},
                            Chip({
                                icon: 'edit',
                                get selected() { return pick() === 'custom'; },
                                get disabled() { return !payable(); },
                                onClick: () => setPick.set('custom'),
                                children: () => h('span', {}, () => locale.t('create.stake.custom'))
                            })
                        )
                    ),
                    Show({
                        get when() { return typing(); },
                        children: () => Input({
                            id: 'create-stake-amount',
                            inputmode: 'decimal',
                            get value() { return typed(); },
                            onInput: (value) => setTyped.set(value),
                            placeholder: '0.0',
                            get label() { return locale.t('create.stake.amount'); },
                            get invalid() { return mistyped(); },
                            autofocus: true
                        })
                    }),
                    Show({
                        get when() { return mistyped(); },
                        children: () => h('p', { class: 'text-ui-xs font-semibold text-danger', role: 'alert' },
                            () => mistypedLine()
                        )
                    }),
                    Show({
                        get when() { return paidOff(); },
                        children: () => FeatureOff({ feature: 'paid', brief: true })
                    }),
                    Show({
                        get when() { return staked(); },
                        children: () => h('p', { class: 'text-ui-xs text-faint' }, () => potLine())
                    }),
                    Show({
                        get when() { return short(); },
                        children: () => h('p', { class: 'text-ui-xs font-semibold text-gold' }, () => shortLine())
                    }),
                    Show({
                        get when() { return barred(); },
                        children: () => h('p', { class: 'text-ui-xs text-muted' }, () => barredLine())
                    }),
                    Show({
                        get when() { return pointed(); },
                        children: () => Link({
                            to: '/app/me/wallet',
                            class: 'inline-flex min-h-11 items-center self-start text-ui-xs font-semibold text-accent hover:underline',
                            children: () => locale.t('vault.title')
                        })
                    })
                )
            }),
            h('fieldset', { class: 'flex flex-col gap-2' },
                h('legend', { class: 'label mb-2 text-ui-sm text-muted' }, () => locale.t('create.privacy')),
                Segmented({
                    block: true,
                    get label() { return locale.t('create.privacy'); },
                    get value() { return privacy(); },
                    get items(): SegmentItem[]
                    {
                        return [
                            { id: 'invite', label: locale.t('create.privacy.invite'), icon: 'lock' },
                            { id: 'friends', label: locale.t('create.privacy.friends'), icon: 'people' },
                            { id: 'public', label: locale.t('create.privacy.public'), icon: 'discover' }
                        ];
                    },
                    onChange: (id) => setPrivacy.set(id as TablePrivacy)
                }),
                h('p', { class: 'text-ui-xs text-faint' }, () => privacyHint())
            ),
            h('fieldset', { class: 'flex flex-col gap-2' },
                h('legend', { class: 'label mb-2 text-ui-sm text-muted' }, () => locale.t('create.linkAudience')),
                Segmented({
                    block: true,
                    get label() { return locale.t('create.linkAudience'); },
                    get value() { return linkAudience(); },
                    get items(): SegmentItem[]
                    {
                        return [
                            { id: 'friends', label: locale.t('create.linkFriends'), icon: 'people' },
                            { id: 'everyone', label: locale.t('create.linkEveryone'), icon: 'discover' }
                        ];
                    },
                    onChange: (id) => setLinkAudience.set(id === 'everyone' ? 'everyone' : 'friends')
                })
            ),
            Show({
                get when() { return rules().targets.length > 0; },
                children: () => h('fieldset', { class: 'flex flex-col gap-2' },
                    h('legend', { class: 'label mb-2 text-ui-sm text-muted' }, () => locale.t('create.target')),
                    h('ul', { class: 'flex flex-wrap gap-2' },
                        For({
                            get each() { return [...rules().targets]; },
                            key: (value) => value,
                            children: (value) => h('li', {},
                                Chip({
                                    icon: 'target',
                                    get selected() { return target() === value(); },
                                    onClick: () => setTarget.set(value()),
                                    children: () => h('span', {},
                                        () => locale.plural(
                                            props.game.id === 'hokm' ? 'create.target.hands' : 'create.target.points',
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
                get when() { return hasCube(); },
                children: () => Toggle({
                    get checked() { return cubed(); },
                    get disabled() { return !cubeOffered(); },
                    get label() { return locale.t('create.cube'); },
                    get description() { return locale.t(cubeOffered() ? 'create.cubeHint' : 'create.cubeNone'); },
                    onChange: (checked) => setCube.set(checked)
                })
            }),
            Show({
                get when() { return hasBlinds(); },
                children: () => h('fieldset', { class: 'flex flex-col gap-2' },
                    h('legend', { class: 'label mb-2 text-ui-sm text-muted' }, () => locale.t('create.blinds')),
                    Segmented({
                        block: true,
                        get label() { return locale.t('create.blinds'); },
                        get value() { return blinds(); },
                        get items()
                        {
                            return [
                                { id: 'low', label: locale.t('create.blinds.low') },
                                { id: 'mid', label: locale.t('create.blinds.mid') },
                                { id: 'high', label: locale.t('create.blinds.high') }
                            ];
                        },
                        onChange: (id) => setBlinds.set(id as Blinds)
                    }),
                    h('p', { class: 'text-ui-xs text-faint' },
                        () => locale.t(staked() ? 'create.stake.chips' : 'games.stakes.playMoneyHint')
                    )
                )
            }),
            Toggle({
                get checked() { return chat(); },
                get label() { return locale.t('create.chat'); },
                get description() { return locale.t('create.chatHint'); },
                onChange: (checked) => setChat.set(checked)
            }),
            Toggle({
                get checked() { return voice() !== 'off'; },
                get label() { return locale.t('create.voice'); },
                get description() { return locale.t('create.voiceHint'); },
                onChange: (checked) => setVoice.set(checked ? 'table' : 'off')
            }),
            Show({
                get when() { return sideCall(); },
                children: () => Toggle({
                    get checked() { return voice() === 'team'; },
                    get label() { return locale.t('create.voiceTeam'); },
                    get description() { return locale.t('create.voiceTeamHint'); },
                    onChange: (checked) => setVoice.set(checked ? 'team' : 'table')
                })
            }),
            h('fieldset', { class: 'flex flex-col gap-3' },
                h('legend', { class: 'label mb-2 flex w-full items-center justify-between text-ui-sm text-muted' },
                    h('span', {}, () => locale.t('create.invite')),
                    h('span',
                        {
                            class: () => ['tally text-ui-xs font-semibold', tooMany() ? 'text-danger' : 'text-accent'].join(' ')
                        },
                        () => locale.plural('create.invited', invitees().length)
                    )
                ),
                h('p', { class: 'text-ui-xs text-faint' }, () => locale.t('create.inviteHint')),
                Show({
                    get when() { return teams(); },
                    children: () => h('p', { class: 'text-ui-xs text-faint' }, () => locale.t('create.partnerHint'))
                }),
                SearchInput({
                    get value() { return query(); },
                    onInput: (value) => setQuery.set(value),
                    get placeholder() { return locale.t('create.search'); },
                    get label() { return locale.t('create.search'); }
                }),
                Show({
                    get when() { return tooMany(); },
                    children: () => h('p', { class: 'flex items-center gap-1.5 text-ui-sm font-semibold text-danger', role: 'alert' },
                        Icon({ name: 'alert', get size() { return 14; } }),
                        () => locale.t('create.tooMany')
                    )
                }),
                h('ul',
                    {
                        class: () => `flex max-h-72 flex-col gap-0.5 overflow-y-auto rounded-panel p-1.5 ${ PANEL_TONE.field }`,
                        'aria-label': () => locale.t('create.invite')
                    },
                    For({
                        get each() { return friends(); },
                        key: (person) => person.id,
                        children: (person) => h('li', {},
                            h('button',
                                {
                                    type: 'button',
                                    class: () => [
                                'flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-tile px-2 py-1.5 text-start transition-colors hover:bg-raised/70',
                                invitees().includes(person().id) ? 'bg-accent/10' : ''
                            ].filter(Boolean).join(' '),
                                    'aria-pressed': () => invitees().includes(person().id),
                                    onClick: () => toggleInvite(person().id)
                                },
                                Avatar({
                                    get person() { return person(); },
                                    size: 'sm',
                                    get presence() { return presence.dot(person().id); }
                                }),
                                h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                                    h('span', { class: 'truncate text-ui-base font-semibold text-text', dir: 'auto' },
                                        () => person().displayName
                                    ),
                                    h('span', { class: 'truncate text-ui-xs text-muted', dir: 'ltr' },
                                        '@',
                                        () => person().handle
                                    )
                                ),
                                h('span',
                                    {
                                        'aria-hidden': 'true',
                                        class: () => [
                                            'flex h-6 w-6 items-center justify-center rounded-full border transition-colors',
                                            invitees().includes(person().id)
                                                ? 'border-accent-fill bg-accent-fill text-accent-ink'
                                                : 'border-line text-transparent'
                                        ].join(' ')
                                    },
                                    Icon({ name: 'selected', get size() { return 14; } })
                                )
                            )
                        )
                    }),
                    Show({
                        get when() { return alone(); },
                        children: () => h('li', { class: 'px-3 py-4 text-center text-ui-sm text-faint' },
                            () => nobody()
                        )
                    })
                )
            ),
            Button({
                variant: 'primary',
                size: 'lg',
                block: true,
                submit: true,
                get leading() { return invitees().length > 0 ? 'invite' : 'add'; },
                get disabled() { return !valid(); },
                get loading() { return pending(); },
                children: () => invitees().length > 0 ? locale.t('create.submitInvite') : locale.t('create.submit')
            })
        );
    });
}
