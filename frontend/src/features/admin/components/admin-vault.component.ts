import { createResource, createSignal, createMemo, h, Show, For, componentScope } from 'azerothjs';

import { may } from '../../../../../backend/src/contract.ts';
import { MAX_STAKE_NURA, MAX_STAKE_WEI } from '../../../../../backend/src/contract.ts';
import { client, type WalletCall } from '../../../shared/api/api.ts';
import type { GameId } from '../../../shared/data/games.ts';
import { bpsOf, explorerTx, nuraOf, parseNura, typedNura } from '../../wallet/lib/nura.ts';
import { shortAddress } from '../../wallet/lib/wallet.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useCatalogue } from '../../games/stores/catalogue.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { useSession } from '../../account/stores/session.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import { useVault } from '../../wallet/stores/vault.store.ts';
import ConfirmSheet from '../../../shared/ui/confirm-sheet.ts';
import Badge from '../../../shared/ui/badge.ts';
import Button from '../../../shared/ui/button.ts';
import ErrorState from '../../../shared/ui/error-state.ts';
import Field from '../../../shared/ui/field.ts';
import Input from '../../../shared/ui/input.ts';
import Panel from '../../../shared/ui/panel.ts';
import Select from '../../../shared/ui/select.ts';
import Skeleton from '../../../shared/ui/skeleton.ts';
import AdminEmpty from './admin-empty.component.ts';
import When from '../../../shared/ui/when.ts';

const STATE_WORDS = {
    locking: 'admin.vault.state.locking',
    open: 'admin.vault.state.open',
    settling: 'admin.vault.state.settling',
    settled: 'admin.vault.state.settled',
    refunding: 'admin.vault.state.refunding',
    refunded: 'admin.vault.state.refunded',
    reclaimed: 'admin.vault.state.reclaimed',
    failed: 'admin.vault.state.failed'
} as const satisfies Record<string, MessageKey>;

export default function AdminVault()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const catalogue = useCatalogue();
        const vaults = useVault();
        const session = useSession();
        const toasts = useToasts();
        const overlay = useOverlay();

        const admin = createResource(() => true, () => client.admin.vault(), { name: 'admin.vault' });
        const [feeText, setFeeText] = createSignal('');
        const [feeTold, setFeeTold] = createSignal(null as string | null);
        const [ceilingText, setCeilingText] = createSignal('');
        const [ceilingTold, setCeilingTold] = createSignal(null as string | null);
        const [feesText, setFeesText] = createSignal('');
        const [gamePick, setGamePick] = createSignal('');
        const [gameText, setGameText] = createSignal('');
        const [gameTold, setGameTold] = createSignal(null as string | null);
        const [refereeText, setRefereeText] = createSignal('');
        const [refereeTold, setRefereeTold] = createSignal(null as string | null);
        const [feesTold, setFeesTold] = createSignal(null as string | null);
        const nura = (wei: string | bigint) => locale.n(nuraOf(wei), { maximumFractionDigits: 4 });

        const percent = (bps: number) => locale.n(bps / 10_000, { style: 'percent', maximumFractionDigits: 2 });
        const held = createMemo(() => admin.data() ?? null);
        const trouble = createMemo(() => admin.error());
        const waiting = createMemo(() => held() === null && trouble() === null);
        const failed = createMemo(() => held() === null && trouble() !== null);
        const off = createMemo(() =>
        {
            const heldNow = held();
            return heldNow !== null && !heldNow.configured;
        });
        const open = createMemo(() =>
        {
            const heldNow = held();
            return heldNow !== null && heldNow.configured ? heldNow : null;
        });
        const shown = createMemo(() => open() !== null);
        const chainId = createMemo(() => open()?.chainId ?? 0);
        const fee = createMemo(() =>
        {
            const openNow = open();
            return openNow === null ? '' : percent(openNow.fee);
        });
        const minFee = createMemo(() =>
        {
            const openNow = open();
            return openNow === null ? '' : percent(openNow.minFee);
        });
        const maxFee = createMemo(() =>
        {
            const openNow = open();
            return openNow === null ? '' : percent(openNow.maxFee);
        });
        const ceiling = createMemo(() =>
        {
            const openNow = open();
            return openNow === null ? '' : nura(openNow.maxStake);
        });
        const locked = createMemo(() =>
        {
            const openNow = open();
            return openNow === null ? '' : nura(openNow.locked);
        });
        const playing = createMemo(() => locale.plural('admin.vault.playing', open()?.playing ?? 0));
        const free = createMemo(() =>
        {
            const openNow = open();
            return openNow === null ? '' : nura(openNow.free);
        });
        const fees = createMemo(() =>
        {
            const openNow = open();
            return openNow === null ? '' : nura(openNow.fees);
        });
        const holds = createMemo(() =>
        {
            const openNow = open();
            return openNow === null ? '' : nura(openNow.held);
        });
        const solvent = createMemo(() => open()?.solvent ?? true);
        const paused = createMemo(() => open()?.paused ?? false);
        const referee = createMemo(() =>
        {
            const openNow = open();
            return openNow === null ? '' : shortAddress(openNow.referee.address);
        });
        const gas = createMemo(() =>
        {
            const openNow = open();
            return openNow === null ? '' : nura(openNow.referee.gas);
        });
        const priced = createMemo(() => open()?.referee.games !== undefined);
        const games = createMemo(() =>
        {
            const openNow = open();
            return openNow?.referee.games === undefined
                ? ''
                : locale.plural('admin.vault.games', Number(openNow.referee.games));
        });
        const low = createMemo(() => open()?.referee.low ?? false);
        const lost = createMemo(() =>
        {
            const openNow = open();
            return openNow !== null && !openNow.referee.allowed;
        });
        const owner = createMemo(() => may(session.account()?.staff ?? null, 'wallet'));
        const mayChange = createMemo(() => owner() && (open()?.roles.admin ?? false));
        const mayPause = createMemo(() => owner() && (open()?.roles.pauser ?? false));
        const mayNothing = createMemo(() =>
        {
            const openNow = open();
            return owner() && openNow !== null && !openNow.roles.admin && !openNow.roles.pauser;
        });
        const states = createMemo(() => (open()?.states ?? []).filter((one) => one.count > 0).map((one) => ({
            state: one.state,
            word: locale.t(STATE_WORDS[one.state]),
            count: locale.n(one.count)
        })));
        const counted = createMemo(() => states().length > 0);
        const stuck = createMemo(() => (open()?.stuck ?? []).map((row) =>
        {
            const tx = row.closeTx ?? row.openTx;

            return {
                id: row.id,
                game: locale.t(catalogue.byId(row.game as GameId).nameKey),
                word: locale.t(STATE_WORDS[row.state]),
                stake: locale.t('admin.vault.stake', { amount: nura(row.amount), seats: locale.n(row.seats) }),
                since: row.since,
                error: row.error === undefined ? '' : locale.t('admin.vault.error', { error: row.error }),
                link: tx === undefined ? null : explorerTx(chainId(), tx)
            };
        }));
        const anyStuck = createMemo(() => stuck().length > 0);
        const gameFees = createMemo(() => (open()?.games ?? []).map((row) => ({
            game: row.game,
            name: locale.t(catalogue.byId(row.game as GameId).nameKey),
            fee: percent(row.fee),
            own: row.own
        })));
        const gameOptions = createMemo(() => gameFees().map((row) => ({ value: row.game, label: row.name })));
        const picked = createMemo(() =>
        {
            const gamePickNow = gamePick();
            return gamePickNow !== '' ? gamePickNow : gameOptions()[0]?.value ?? '';
        });
        const act = async (compose: () => Promise<WalletCall>, done: string) =>
        {
            const answer = await vaults.send(compose);

            if (answer !== null)
            {
                toasts.show({ kind: 'error', text: locale.t(answer) });
                return false;
            }

            await admin.refetch();
            toasts.show({ kind: 'success', text: done });
            return true;
        };

        const typedFee = (value: string) =>
        {
            setFeeText.set(value);
            setFeeTold.set(null);
        };

        const typedCeiling = (value: string) =>
        {
            setCeilingText.set(value);
            setCeilingTold.set(null);
        };

        const typedFees = (value: string) =>
        {
            setFeesText.set(value);
            setFeesTold.set(null);
        };

        const changeFee = async () =>
        {
            const bps = bpsOf(feeText());

            if (bps === null || open() === null || bps < open()!.minFee || bps > open()!.maxFee)
            {
                setFeeTold.set(locale.t('admin.vault.feeBad', { min: minFee(), max: maxFee() }));
                return;
            }

            if (await act(() => client.admin.fee({ input: { bps } }), locale.t('admin.vault.feeDone', { fee: percent(bps) })))
            {
                setFeeText.set('');
            }
        };

        const typedGame = (value: string) =>
        {
            setGameText.set(value);
            setGameTold.set(null);
        };

        const nameOf = (game: string) => gameFees().find((row) => row.game === game)?.name ?? game;

        const setGameFee = async () =>
        {
            const bps = bpsOf(gameText());

            if (bps === null || open() === null || bps < open()!.minFee || bps > open()!.maxFee)
            {
                setGameTold.set(locale.t('admin.vault.feeBad', { min: minFee(), max: maxFee() }));
                return;
            }

            const game = picked();

            if (await act(() => client.admin.gameFee({ input: { game, bps } }), locale.t('admin.vault.games.done', { game: nameOf(game), fee: percent(bps) })))
            {
                setGameText.set('');
            }
        };

        const clearGameFee = async (game: string) =>
        {
            await act(() => client.admin.gameFee({ input: { game, bps: 0 } }), locale.t('admin.vault.games.cleared', { game: nameOf(game) }));
        };

        const typedReferee = (value: string) =>
        {
            setRefereeText.set(value);
            setRefereeTold.set(null);
        };

        const changeReferee = async () =>
        {
            const address = refereeText().trim();

            if (!/^0x[0-9a-fA-F]{40}$/.test(address) || BigInt(address) === 0n)
            {
                setRefereeTold.set(locale.t('admin.vault.refereeBad'));
                return;
            }

            const yes = await overlay.open(
                ConfirmSheet,
                {
                    title: locale.t('admin.vault.refereeAsk', { address: shortAddress(address) }),
                    lead: locale.t('admin.vault.refereeAskLead'),
                    confirm: locale.t('admin.vault.refereeYes'),
                    cancel: locale.t('admin.vault.refereeNo'),
                    destructive: true
                },
                { label: locale.t('admin.vault.refereeSend') }
            ).closed === true;

            if (yes && await act(() => client.admin.referee({ input: { address } }), locale.t('admin.vault.refereeDone', { address: shortAddress(address) })))
            {
                setRefereeText.set('');
            }
        };

        const changeCeiling = async () =>
        {
            const wei = parseNura(ceilingText());

            if (wei === null)
            {
                setCeilingTold.set(locale.t('vault.amountBad'));
                return;
            }

            if (wei > MAX_STAKE_WEI)
            {
                setCeilingTold.set(locale.t('admin.vault.ceilingHigh', { amount: locale.n(MAX_STAKE_NURA) }));
                return;
            }

            if (await act(() => client.admin.ceiling({ input: { amount: wei.toString() } }), locale.t('admin.vault.ceilingDone', { amount: nura(wei) })))
            {
                setCeilingText.set('');
            }
        };

        const takeFees = async () =>
        {
            const wei = parseNura(feesText());

            if (wei === null)
            {
                setFeesTold.set(locale.t('vault.amountBad'));
                return;
            }

            if (open() !== null && wei > BigInt(open()!.fees))
            {
                setFeesTold.set(locale.t('tables.refused.vault-fees'));
                return;
            }

            if (await act(() => client.admin.fees({ input: { amount: wei.toString() } }), locale.t('admin.vault.feesDone')))
            {
                setFeesText.set('');
            }
        };

        const allFees = () =>
        {
            setFeesText.set(open() === null ? '' : typedNura(BigInt(open()!.fees)));
            setFeesTold.set(null);
        };

        const pause = async (on: boolean) =>
        {
            const yes = !on || await overlay.open(
                ConfirmSheet,
                {
                    title: locale.t('admin.vault.pauseAsk'),
                    lead: locale.t('admin.vault.pauseLead'),
                    confirm: locale.t('admin.vault.pauseYes'),
                    cancel: locale.t('admin.vault.pauseNo'),
                    destructive: true
                },
                { label: locale.t('admin.vault.pause') }
            ).closed === true;

            if (yes)
            {
                await act(() => client.admin.pause({ input: { paused: on } }), locale.t(on ? 'admin.vault.pausedDone' : 'admin.vault.resumed'));
            }
        };

        return h('section', { class: 'flex flex-col gap-4', 'aria-labelledby': 'admin-vault' },
            h('div', { class: 'flex flex-col gap-1' },
                h('h2', { id: 'admin-vault', class: 'title text-ui-2xl text-text' },
                    () => locale.t('admin.vault.title')
                ),
                h('p', { class: 'text-ui-md text-muted' }, () => locale.t('admin.vault.lead'))
            ),
            Show({ get when() { return waiting(); }, children: () => Skeleton({ get lines() { return 4; } }) }),
            Show({
                get when() { return failed(); },
                children: () => ErrorState({
                    get error() { return trouble(); },
                    get title() { return locale.t('admin.vault.failed'); },
                    onRetry: () => void admin.refetch()
                })
            }),
            Show({
                get when() { return off(); },
                children: () => AdminEmpty({
                    icon: 'coins',
                    get title() { return locale.t('admin.vault.off'); },
                    get lead() { return locale.t('admin.vault.offLead'); }
                })
            }),
            Show({
                get when() { return shown(); },
                children: () => h('div', { class: 'flex flex-col gap-4' },
                    h('dl', { class: 'grid grid-cols-2 gap-3 sm:grid-cols-3' },
                        h('div',
                            {
                                class: 'flex flex-col gap-1 rounded-tile border border-line bg-field p-3',
                                'data-fact': 'fee'
                            },
                            h('dt', { class: 'text-ui-xs text-muted' }, () => locale.t('admin.vault.fee')),
                            h('dd', { class: 'text-ui-lg font-semibold text-text' },
                                h('span', { class: 'tally' }, () => fee())
                            )
                        ),
                        h('div',
                            {
                                class: 'flex flex-col gap-1 rounded-tile border border-line bg-field p-3',
                                'data-fact': 'ceiling'
                            },
                            h('dt', { class: 'text-ui-xs text-muted' }, () => locale.t('admin.vault.ceiling')),
                            h('dd', { class: 'text-ui-lg font-semibold text-text' },
                                h('span', { class: 'tally' }, () => ceiling()),
                                ' ', () => locale.plural('wallet.unit', nuraOf(open()?.maxStake ?? '0'))
                            )
                        ),
                        h('div',
                            {
                                class: 'flex flex-col gap-1 rounded-tile border border-line bg-field p-3',
                                'data-fact': 'locked'
                            },
                            h('dt', { class: 'text-ui-xs text-muted' }, () => locale.t('admin.vault.locked')),
                            h('dd', { class: 'text-ui-lg font-semibold text-text' },
                                h('span', { class: 'tally' }, () => locked()),
                                ' ', () => locale.plural('wallet.unit', nuraOf(open()?.locked ?? '0'))
                            ),
                            h('dd', { class: 'text-ui-xs text-muted' }, () => playing())
                        ),
                        h('div',
                            {
                                class: 'flex flex-col gap-1 rounded-tile border border-line bg-field p-3',
                                'data-fact': 'free'
                            },
                            h('dt', { class: 'text-ui-xs text-muted' }, () => locale.t('admin.vault.free')),
                            h('dd', { class: 'text-ui-lg font-semibold text-text' },
                                h('span', { class: 'tally' }, () => free()),
                                ' ', () => locale.plural('wallet.unit', nuraOf(open()?.free ?? '0'))
                            )
                        ),
                        h('div',
                            {
                                class: 'flex flex-col gap-1 rounded-tile border border-line bg-field p-3',
                                'data-fact': 'fees'
                            },
                            h('dt', { class: 'text-ui-xs text-muted' }, () => locale.t('admin.vault.fees')),
                            h('dd', { class: 'text-ui-lg font-semibold text-text' },
                                h('span', { class: 'tally' }, () => fees()),
                                ' ', () => locale.plural('wallet.unit', nuraOf(open()?.fees ?? '0'))
                            )
                        ),
                        h('div',
                            {
                                class: 'flex flex-col gap-1 rounded-tile border border-line bg-field p-3',
                                'data-fact': 'held'
                            },
                            h('dt', { class: 'text-ui-xs text-muted' }, () => locale.t('admin.vault.held')),
                            h('dd', { class: 'text-ui-lg font-semibold text-text' },
                                h('span', { class: 'tally' }, () => holds()),
                                ' ', () => locale.plural('wallet.unit', nuraOf(open()?.held ?? '0'))
                            ),
                            h('dd', { class: 'flex', 'data-solvent': () => solvent() ? 'yes' : 'no' },
                                Badge({
                                    dot: true,
                                    get text()
                                    {
                                        return solvent()
                                            ? locale.t('admin.vault.solvent')
                                            : locale.t('admin.vault.short');
                                    },
                                    get tone() { return solvent() ? 'live' : 'danger'; }
                                })
                            )
                        )
                    ),
                    h('p', { class: 'flex', 'data-paused': () => paused() ? 'yes' : 'no' },
                        Badge({
                            dot: true,
                            get text()
                            {
                                return paused() ? locale.t('admin.vault.paused') : locale.t('admin.vault.open');
                            },
                            get tone() { return paused() ? 'gold' : 'live'; }
                        })
                    ),
                    Panel({
                        pad: 'md',
                        stack: 'sm',
                        children: () => [
                            h('h3', { class: 'text-ui-md font-semibold text-text' },
                                () => locale.t('admin.vault.referee')
                            ),
                            h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('admin.vault.refereeLead')),
                            h('p', { class: 'truncate text-ui-sm text-text', dir: 'ltr', 'data-referee': true },
                                () => referee()
                            ),
                            h('p', { class: 'flex flex-wrap items-baseline gap-x-1.5 text-ui-sm text-muted' },
                                h('span', {}, () => locale.t('admin.vault.gas')),
                                h('span', { class: 'font-semibold text-text' },
                                    h('span', { class: 'tally' }, () => gas()),
                                    ' ', () => locale.plural('wallet.unit', nuraOf(open()?.referee.gas ?? '0'))
                                )
                            ),
                            Show({
                                get when() { return priced(); },
                                children: () => h('p', { class: 'text-ui-sm text-muted', 'data-games': true },
                                    () => games()
                                )
                            }),
                            Show({
                                get when() { return low(); },
                                children: () => h('p', { class: 'text-ui-sm font-semibold text-gold', role: 'alert', 'data-low': true },
                                    () => locale.t('admin.vault.low')
                                )
                            }),
                            Show({
                                get when() { return lost(); },
                                children: () => h('p',
                                    { class: 'text-ui-sm font-semibold text-danger', role: 'alert', 'data-lost': true },
                                    () => locale.t('admin.vault.lost')
                                )
                            }),
                            Show({
                                get when() { return mayChange(); },
                                children: () => Field({
                                    id: 'admin-referee',
                                    get label() { return locale.t('admin.vault.refereeLabel'); },
                                    get hint() { return locale.t('admin.vault.refereeHint'); },
                                    get error() { return refereeTold(); },
                                    children: () => h('div', { class: 'flex flex-wrap items-center gap-2' },
                                        Input({
                                            id: 'admin-referee',
                                            class: 'min-w-40 flex-1',
                                            get value() { return refereeText(); },
                                            autocomplete: 'off',
                                            enterkeyhint: 'send',
                                            get invalid() { return refereeTold() !== null; },
                                            get describedBy()
                                            {
                                                return refereeTold() !== null
                                                    ? 'admin-referee-error'
                                                    : 'admin-referee-hint';
                                            },
                                            get onInput() { return typedReferee; },
                                            onEnter: () => void changeReferee()
                                        }),
                                        Button({
                                            variant: 'outline',
                                            get loading() { return vaults.busy(); },
                                            onClick: () => void changeReferee(),
                                            children: () => locale.t('admin.vault.refereeSend')
                                        })
                                    )
                                })
                            })
                        ]
                    }),
                    Panel({
                        pad: 'md',
                        stack: 'sm',
                        children: () => [
                            h('h3', { id: 'admin-game-fees', class: 'text-ui-md font-semibold text-text' },
                                () => locale.t('admin.vault.games.title')
                            ),
                            h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('admin.vault.games.lead')),
                            h('ul', { class: 'divide-y divide-line', 'aria-labelledby': 'admin-game-fees' },
                                For({
                                    get each() { return gameFees(); },
                                    key: (row) => row.game,
                                    children: (row) => h('li',
                                        {
                                            class: 'flex flex-wrap items-center gap-x-3 gap-y-1 py-2',
                                            'data-game-fee': () => row().game
                                        },
                                        h('span', { class: 'min-w-0 flex-1 text-ui-sm font-semibold text-text' },
                                            () => row().name
                                        ),
                                        h('span', { class: 'tally text-ui-sm text-text' }, () => row().fee),
                                        Badge({
                                            get text()
                                            {
                                                return row().own
                                                    ? locale.t('admin.vault.games.own')
                                                    : locale.t('admin.vault.games.shared');
                                            },
                                            get tone() { return row().own ? 'gold' : 'neutral'; }
                                        }),
                                        Show({
                                            get when() { return mayChange() && row().own; },
                                            children: () => Button({
                                                variant: 'ghost',
                                                size: 'sm',
                                                get loading() { return vaults.busy(); },
                                                onClick: () => void clearGameFee(row().game),
                                                children: () => locale.t('admin.vault.games.clear')
                                            })
                                        })
                                    )
                                })
                            ),
                            Show({
                                get when() { return mayChange(); },
                                children: () => h('div', { class: 'flex flex-wrap items-end gap-2' },
                                    Select({
                                        class: 'min-w-40',
                                        get label() { return locale.t('admin.vault.games.pick'); },
                                        get value() { return picked(); },
                                        get options() { return gameOptions(); },
                                        onChange: (game) => setGamePick.set(game)
                                    }),
                                    Field({
                                        id: 'admin-game-fee',
                                        class: 'min-w-40 flex-1',
                                        get label() { return locale.t('admin.vault.games.label'); },
                                        get error() { return gameTold(); },
                                        children: () => Input({
                                            id: 'admin-game-fee',
                                            get value() { return gameText(); },
                                            inputmode: 'decimal',
                                            autocomplete: 'off',
                                            enterkeyhint: 'send',
                                            get invalid() { return gameTold() !== null; },
                                            get describedBy()
                                            {
                                                return gameTold() !== null ? 'admin-game-fee-error' : undefined;
                                            },
                                            get onInput() { return typedGame; },
                                            onEnter: () => void setGameFee()
                                        })
                                    }),
                                    Button({
                                        variant: 'outline',
                                        get loading() { return vaults.busy(); },
                                        onClick: () => void setGameFee(),
                                        children: () => locale.t('admin.vault.games.send')
                                    })
                                )
                            })
                        ]
                    }),
                    Show({
                        get when() { return owner(); },
                        fallback: () => h('p', { class: 'text-ui-sm text-muted', 'data-role': 'owner-only' },
                            () => locale.t('admin.vault.ownerOnly')
                        ),
                        children: () => Panel({
                            pad: 'md',
                            stack: 'sm',
                            children: () => [
                                h('h3', { class: 'text-ui-md font-semibold text-text' },
                                    () => locale.t('admin.vault.roles')
                                ),
                                Show({
                                    get when() { return mayChange(); },
                                    children: () => h('p', { class: 'text-ui-sm text-text', 'data-role': 'admin' },
                                        () => locale.t('admin.vault.mayChange')
                                    )
                                }),
                                Show({
                                    get when() { return mayPause(); },
                                    children: () => h('p', { class: 'text-ui-sm text-text', 'data-role': 'pauser' },
                                        () => locale.t('admin.vault.mayPause')
                                    )
                                }),
                                Show({
                                    get when() { return mayNothing(); },
                                    children: () => h('p', { class: 'text-ui-sm text-muted', 'data-role': 'none' },
                                        () => locale.t('admin.vault.mayNothing')
                                    )
                                })
                            ]
                        })
                    }),
                    Show({
                        get when() { return mayChange(); },
                        children: () => Panel({
                            pad: 'md',
                            stack: 'md',
                            children: () => [
                                Field({
                                    id: 'admin-fee',
                                    get label() { return locale.t('admin.vault.feeLabel'); },
                                    get hint()
                                    {
                                        return locale.t('admin.vault.feeHint', { min: minFee(), max: maxFee() });
                                    },
                                    get error() { return feeTold(); },
                                    children: () => h('div', { class: 'flex flex-wrap items-center gap-2' },
                                        Input({
                                            id: 'admin-fee',
                                            class: 'min-w-40 flex-1',
                                            get value() { return feeText(); },
                                            inputmode: 'decimal',
                                            autocomplete: 'off',
                                            enterkeyhint: 'send',
                                            get invalid() { return feeTold() !== null; },
                                            get describedBy()
                                            {
                                                return feeTold() !== null ? 'admin-fee-error' : 'admin-fee-hint';
                                            },
                                            get onInput() { return typedFee; },
                                            onEnter: () => void changeFee()
                                        }),
                                        Button({
                                            variant: 'outline',
                                            get loading() { return vaults.busy(); },
                                            onClick: () => void changeFee(),
                                            children: () => locale.t('admin.vault.feeSend')
                                        })
                                    )
                                }),
                                Field({
                                    id: 'admin-ceiling',
                                    get label() { return locale.t('admin.vault.ceilingLabel'); },
                                    get hint() { return locale.t('vault.amountHint'); },
                                    get error() { return ceilingTold(); },
                                    children: () => h('div', { class: 'flex flex-wrap items-center gap-2' },
                                        Input({
                                            id: 'admin-ceiling',
                                            class: 'min-w-40 flex-1',
                                            get value() { return ceilingText(); },
                                            inputmode: 'decimal',
                                            autocomplete: 'off',
                                            enterkeyhint: 'send',
                                            get invalid() { return ceilingTold() !== null; },
                                            get describedBy()
                                            {
                                                return ceilingTold() !== null
                                                    ? 'admin-ceiling-error'
                                                    : 'admin-ceiling-hint';
                                            },
                                            get onInput() { return typedCeiling; },
                                            onEnter: () => void changeCeiling()
                                        }),
                                        Button({
                                            variant: 'outline',
                                            get loading() { return vaults.busy(); },
                                            onClick: () => void changeCeiling(),
                                            children: () => locale.t('admin.vault.ceilingSend')
                                        })
                                    )
                                }),
                                Field({
                                    id: 'admin-fees',
                                    get label() { return locale.t('admin.vault.feesLabel'); },
                                    get hint() { return locale.t('vault.amountHint'); },
                                    get error() { return feesTold(); },
                                    children: () => h('div', { class: 'flex flex-wrap items-center gap-2' },
                                        Input({
                                            id: 'admin-fees',
                                            class: 'min-w-40 flex-1',
                                            get value() { return feesText(); },
                                            inputmode: 'decimal',
                                            autocomplete: 'off',
                                            enterkeyhint: 'send',
                                            get invalid() { return feesTold() !== null; },
                                            get describedBy()
                                            {
                                                return feesTold() !== null ? 'admin-fees-error' : 'admin-fees-hint';
                                            },
                                            get onInput() { return typedFees; },
                                            onEnter: () => void takeFees()
                                        }),
                                        Button({
                                            variant: 'ghost',
                                            get onClick() { return allFees; },
                                            children: () => locale.t('vault.max')
                                        }),
                                        Button({
                                            variant: 'outline',
                                            get loading() { return vaults.busy(); },
                                            onClick: () => void takeFees(),
                                            children: () => locale.t('admin.vault.feesSend')
                                        })
                                    )
                                })
                            ]
                        })
                    }),
                    Show({
                        get when() { return mayPause(); },
                        children: () => Panel({
                            pad: 'md',
                            stack: 'sm',
                            children: () => [
                                h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('admin.vault.pauseLead')),
                                Show({
                                    get when() { return paused(); },
                                    fallback: () => Button({
                                        variant: 'destructive',
                                        class: 'self-start',
                                        get loading() { return vaults.busy(); },
                                        onClick: () => void pause(true),
                                        children: () => locale.t('admin.vault.pause')
                                    }),
                                    children: () => Button({
                                        variant: 'primary',
                                        class: 'self-start',
                                        get loading() { return vaults.busy(); },
                                        onClick: () => void pause(false),
                                        children: () => locale.t('admin.vault.resume')
                                    })
                                })
                            ]
                        })
                    }),
                    Show({
                        get when() { return counted(); },
                        children: () => h('section', { class: 'flex flex-col gap-2', 'aria-labelledby': 'admin-states' },
                            h('h3', { id: 'admin-states', class: 'text-ui-md font-semibold text-text' },
                                () => locale.t('admin.vault.states')
                            ),
                            h('ul', { class: 'flex flex-wrap gap-2' },
                                For({
                                    get each() { return states(); },
                                    key: (one) => one.state,
                                    children: (one) => h('li',
                                        {
                                            class: 'rounded-full border border-line bg-field px-3 py-1 text-ui-xs text-text',
                                            'data-state': () => one().state
                                        },
                                        h('span', {}, () => one().word),
                                        ' ',
                                        h('span', { class: 'tally font-semibold' }, () => one().count)
                                    )
                                })
                            )
                        )
                    }),
                    h('section', { class: 'flex flex-col gap-2', 'aria-labelledby': 'admin-stuck' },
                        h('h3', { id: 'admin-stuck', class: 'text-ui-md font-semibold text-text' },
                            () => locale.t('admin.vault.stuck')
                        ),
                        h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('admin.vault.stuckLead')),
                        Show({
                            get when() { return anyStuck(); },
                            fallback: () => h('p', { class: 'text-ui-sm text-text', 'data-stuck': 'none' },
                                () => locale.t('admin.vault.stuckNone')
                            ),
                            children: () => h('ul', { class: 'divide-y divide-line rounded-panel border border-line bg-field' },
                                For({
                                    get each() { return stuck(); },
                                    key: (row) => row.id,
                                    children: (row) => h('li', { class: 'flex flex-col gap-1 px-4 py-3', 'data-stuck': () => row().id },
                                        h('div', { class: 'flex flex-wrap items-baseline justify-between gap-2' },
                                            h('span', { class: 'text-ui-sm font-semibold text-text' }, () => row().game),
                                            Badge({ dot: true, get text() { return row().word; }, tone: 'gold' })
                                        ),
                                        h('p', { class: 'flex flex-wrap gap-x-3 text-ui-xs text-muted' },
                                            h('span', {}, () => row().stake),
                                            h('span', { class: 'tally' }, When({ get at() { return row().since; } }))
                                        ),
                                        h('p', { class: 'text-ui-xs text-danger empty:hidden', dir: 'auto' },
                                            () => row().error
                                        ),
                                        Show({
                                            get when() { return row().link; },
                                            children: (href) => h('a',
                                                {
                                                    class: 'inline-flex min-h-11 items-center self-start text-ui-xs font-semibold text-accent hover:underline',
                                                    target: '_blank',
                                                    rel: 'noopener noreferrer',
                                                    href: () => href()
                                                },
                                                () => locale.t('vault.tx')
                                            )
                                        })
                                    )
                                })
                            )
                        })
                    )
                )
            })
        );
    });
}
