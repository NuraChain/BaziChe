import { createSignal, onMount, createMemo, h, Show, For, componentScope } from 'azerothjs';

import { POOL_LEAST, POOL_MOST, SKILLS, WAIT_LEAST, WAIT_MOST } from '../../../../../backend/src/contract.ts';
import { GAMES } from '../../../shared/data/games.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { SKILL_WORDS, whyStaffRefused } from '../lib/staff-words.ts';
import { readSettings, sameSettings, typedSettings, type TypedSettings } from '../lib/system-admin.ts';
import { useAdminSystem } from '../stores/admin-system.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import Badge from '../../../shared/ui/badge.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import Field from '../../../shared/ui/field.component.ts';
import Input from '../../../shared/ui/input.component.ts';
import Select from '../../../shared/ui/select.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import Toggle from '../../../shared/ui/switch.component.ts';
import AdminEmpty from './admin-empty.component.ts';
import ReasonSheet from './reason-sheet.component.ts';

/** The master switch, the games and how system players are seated; only the owner changes them, the staff read them. */
export default function AdminSystemSettings(props: { owner: boolean })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const overlay = useOverlay();
        const store = useAdminSystem();

        /** The form being edited; undefined while it is as saved. */
        const [typed, setTyped] = createSignal(undefined as TypedSettings | undefined);
        const [checked, setChecked] = createSignal(false);
        onMount(() => {
            store.want('system');
        });
        const held = createMemo(() => store.system());
        const waiting = createMemo(() => held() === null && !store.systemFailed());
        const failed = createMemo(() => store.systemFailed());
        const shown = createMemo(() => held() !== null);
        const on = createMemo(() => held()?.on ?? false);
        const standing = createMemo(() => locale.t(on() ? 'admin.systemPage.state.on' : 'admin.systemPage.state.off'));
        const reader = createMemo(() => !props.owner);
        const nameOf = (game: string) =>
        {
            const known = GAMES.find((one) => one.id === game);

            return known === undefined ? game : locale.t(known.nameKey);
        };
        const games = createMemo(() => (held()?.games ?? []).map((one) => ({ id: one.game, name: nameOf(one.game), on: one.on })));
        const gamesListed = createMemo(() => games().length > 0);
        const gamesBare = createMemo(() => held() !== null && !gamesListed());
        const form = createMemo(() =>
        {
            const heldNow = held();
            return typed() ?? (heldNow === null ? { wait: '', skill: 'intermediate', most: '' } : typedSettings(heldNow));
        });
        const read = createMemo(() => readSettings(form()));
        const waitTold = createMemo(() => checked() && read().bad.includes('wait') ? locale.t('admin.systemPage.waitBad', { least: WAIT_LEAST, most: WAIT_MOST }) : null);
        const mostTold = createMemo(() => checked() && read().bad.includes('most') ? locale.t('admin.systemPage.mostBad', { least: POOL_LEAST, most: POOL_MOST }) : null);
        const changed = createMemo(() =>
        {
            const heldNow = held();
            const readNow = read();
            return heldNow !== null && typed() !== undefined && (readNow.settings === null || !sameSettings(readNow.settings, heldNow));
        });
        const skills = createMemo(() => SKILLS.map((skill) => ({ value: skill, label: locale.t(SKILL_WORDS[skill]) })));
        const skillWord = createMemo(() =>
        {
            const heldNow = held();
            return heldNow === null ? '' : locale.t(SKILL_WORDS[heldNow.skill]);
        });
        const edit = (field: keyof TypedSettings, value: string) =>
        {
            setTyped.set({ ...form(), [field]: value });
        };

        const undo = () =>
        {
            setTyped.set(undefined);
            setChecked.set(false);
        };

        const reason = async (title: string, confirm: string, destructive = false, lead?: string) =>
        {
            const said = await overlay.open(ReasonSheet, { title, confirm, destructive, ...(lead === undefined ? {} : { lead }) }, { label: locale.t('admin.section.system') }).closed;

            return typeof said === 'string' ? said : null;
        };

        const flip = async (to: boolean) =>
        {
            const why = await reason(
                locale.t(to ? 'admin.systemPage.askOn' : 'admin.systemPage.askOff'),
                locale.t(to ? 'admin.systemPage.confirmOn' : 'admin.systemPage.confirmOff'),
                !to,
                locale.t(to ? 'admin.systemPage.switchOn' : 'admin.systemPage.switchOff')
            );

            if (why !== null)
            {
                await attempt(store.switchTo(to, why), locale.t(to ? 'admin.systemPage.doneOn' : 'admin.systemPage.doneOff'), whyStaffRefused);
            }
        };

        const flipGame = async (game: string, to: boolean) =>
        {
            const name = nameOf(game);
            const why = await reason(
                locale.t(to ? 'admin.systemPage.askGameOn' : 'admin.systemPage.askGameOff', { game: name }),
                locale.t(to ? 'admin.systemPage.confirmOn' : 'admin.systemPage.confirmOff'),
                !to
            );

            if (why !== null)
            {
                await attempt(store.setGame(game, to, why), locale.t(to ? 'admin.systemPage.doneGameOn' : 'admin.systemPage.doneGameOff', { game: name }), whyStaffRefused);
            }
        };

        const save = async () =>
        {
            setChecked.set(true);

            const settings = read().settings;

            if (settings === null)
            {
                return;
            }

            const why = await reason(locale.t('admin.systemPage.askSettings'), locale.t('admin.systemPage.save'));

            if (why !== null && await attempt(store.setSettings(settings, why), locale.t('admin.systemPage.doneSettings'), whyStaffRefused))
            {
                undo();
            }
        };

        return h('section',
            { class: 'flex flex-col gap-4', 'aria-labelledby': 'admin-system-settings', 'data-system-settings': true },
            h('div', { class: 'flex flex-col gap-1' },
                h('h2', { id: 'admin-system-settings', class: 'title text-ui-2xl text-text' },
                    () => locale.t('admin.systemPage.settings')
                ),
                Show({
                    get when() { return reader(); },
                    children: () => h('p', { class: 'text-ui-md text-muted' },
                        () => locale.t('admin.systemPage.ownerOnly')
                    )
                })
            ),
            Show({ get when() { return waiting(); }, children: () => Skeleton({ get lines() { return 3; } }) }),
            Show({
                get when() { return failed(); },
                children: () => ErrorState({
                    get error() { return store.systemError(); },
                    compact: true,
                    get title() { return locale.t('admin.systemPage.configFailed'); },
                    onRetry: () => void store.refresh()
                })
            }),
            Show({
                get when() { return shown(); },
                children: () => h('div', { class: 'flex flex-col gap-4' },
                    h('div', { class: 'rounded-panel border border-line bg-field p-4', 'data-system-switch': true },
                        Show({
                            get when() { return props.owner; },
                            fallback: () => h('p', { class: 'text-ui-sm font-semibold text-text' }, () => standing()),
                            children: () => Toggle({
                                get checked() { return on(); },
                                get label() { return standing(); },
                                get description()
                                {
                                    return locale.t(on() ? 'admin.systemPage.switchOn' : 'admin.systemPage.switchOff');
                                },
                                onChange: (to) => void flip(to)
                            })
                        })
                    ),
                    h('div',
                        {
                            class: 'flex flex-col gap-3 rounded-panel border border-line bg-field p-4',
                            'data-system-games': true
                        },
                        h('div', { class: 'flex flex-col gap-1' },
                            h('h3', { class: 'text-ui-lg font-semibold text-text' },
                                () => locale.t('admin.systemPage.games')
                            ),
                            h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('admin.systemPage.gamesLead'))
                        ),
                        Show({
                            get when() { return gamesBare(); },
                            children: () => AdminEmpty({
                                icon: 'games',
                                get title() { return locale.t('admin.systemPage.gamesEmpty'); }
                            })
                        }),
                        Show({
                            get when() { return gamesListed(); },
                            children: () => h('ul', { class: 'flex flex-col divide-y divide-line' },
                                For({
                                    get each() { return games(); },
                                    key: (game) => game.id,
                                    children: (game) => h('li',
                                        {
                                            class: 'flex min-h-11 items-center justify-between gap-3 py-2',
                                            'data-system-game': () => game().id
                                        },
                                        Show({
                                            get when() { return props.owner; },
                                            fallback: () => h('div', { class: 'flex w-full items-center justify-between gap-2' },
                                                h('span', { class: 'text-ui-sm font-semibold text-text' },
                                                    () => game().name
                                                ),
                                                Badge({
                                                    get text()
                                                    {
                                                        return locale.t(
                                                            game().on ? 'admin.systemPage.on' : 'admin.systemPage.off'
                                                        );
                                                    },
                                                    get tone() { return game().on ? 'live' : 'neutral'; }
                                                })
                                            ),
                                            children: () => Toggle({
                                                class: 'w-full',
                                                get checked() { return game().on; },
                                                get label() { return game().name; },
                                                get description()
                                                {
                                                    return locale.t(
                                                        game().on
                                                            ? 'admin.systemPage.gameOn'
                                                            : 'admin.systemPage.gameOff'
                                                    );
                                                },
                                                onChange: (to) => void flipGame(game().id, to)
                                            })
                                        })
                                    )
                                })
                            )
                        })
                    ),
                    h('div',
                        {
                            class: 'flex flex-col gap-3 rounded-panel border border-line bg-field p-4',
                            'data-system-form': true
                        },
                        h('div', { class: 'flex flex-col gap-1' },
                            h('h3', { class: 'text-ui-lg font-semibold text-text' },
                                () => locale.t('admin.systemPage.form')
                            ),
                            h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('admin.systemPage.formLead'))
                        ),
                        Show({
                            get when() { return props.owner; },
                            fallback: () => h('dl', { class: 'grid grid-cols-1 gap-2 @2xl:grid-cols-3' },
                                h('div', { class: 'flex flex-col gap-0.5' },
                                    h('dt', { class: 'text-ui-xs text-muted' }, () => locale.t('admin.systemPage.wait')),
                                    h('dd', { class: 'tabular-nums text-ui-sm font-semibold text-text' },
                                        () => locale.plural('admin.systemPage.seconds', held()?.wait ?? 0)
                                    )
                                ),
                                h('div', { class: 'flex flex-col gap-0.5' },
                                    h('dt', { class: 'text-ui-xs text-muted' },
                                        () => locale.t('admin.systemPage.skill')
                                    ),
                                    h('dd', { class: 'text-ui-sm font-semibold text-text' }, () => skillWord())
                                ),
                                h('div', { class: 'flex flex-col gap-0.5' },
                                    h('dt', { class: 'text-ui-xs text-muted' }, () => locale.t('admin.systemPage.most')),
                                    h('dd', { class: 'tabular-nums text-ui-sm font-semibold text-text' },
                                        () => locale.n(held()?.most ?? 0)
                                    )
                                )
                            ),
                            children: () => h('div', { class: 'flex flex-col gap-3' },
                                h('div', { class: 'grid grid-cols-1 gap-3 @2xl:grid-cols-3' },
                                    Field({
                                        id: 'admin-system-wait',
                                        get label() { return locale.t('admin.systemPage.wait'); },
                                        get hint()
                                        {
                                            return locale.t(
                                                'admin.systemPage.waitHint',
                                                { least: WAIT_LEAST, most: WAIT_MOST }
                                            );
                                        },
                                        get error() { return waitTold(); },
                                        children: () => Input({
                                            id: 'admin-system-wait',
                                            get value() { return form().wait; },
                                            inputmode: 'numeric',
                                            autocomplete: 'off',
                                            get invalid() { return waitTold() !== null; },
                                            get describedBy()
                                            {
                                                return waitTold() !== null
                                                    ? 'admin-system-wait-error'
                                                    : 'admin-system-wait-hint';
                                            },
                                            onInput: (value) => edit('wait', value),
                                            onEnter: () => void save()
                                        })
                                    }),
                                    Select({
                                        get label() { return locale.t('admin.systemPage.skill'); },
                                        get value() { return form().skill; },
                                        get options() { return skills(); },
                                        onChange: (value) => edit('skill', value)
                                    }),
                                    Field({
                                        id: 'admin-system-most',
                                        get label() { return locale.t('admin.systemPage.most'); },
                                        get hint()
                                        {
                                            return locale.t(
                                                'admin.systemPage.mostHint',
                                                { least: POOL_LEAST, most: POOL_MOST }
                                            );
                                        },
                                        get error() { return mostTold(); },
                                        children: () => Input({
                                            id: 'admin-system-most',
                                            get value() { return form().most; },
                                            inputmode: 'numeric',
                                            autocomplete: 'off',
                                            get invalid() { return mostTold() !== null; },
                                            get describedBy()
                                            {
                                                return mostTold() !== null
                                                    ? 'admin-system-most-error'
                                                    : 'admin-system-most-hint';
                                            },
                                            onInput: (value) => edit('most', value),
                                            onEnter: () => void save()
                                        })
                                    })
                                ),
                                Show({
                                    get when() { return changed(); },
                                    children: () => h('div', { class: 'flex flex-wrap items-center gap-2' },
                                        Badge({
                                            get text() { return locale.t('admin.systemPage.unsaved'); },
                                            tone: 'gold'
                                        }),
                                        Button({
                                            variant: 'primary',
                                            size: 'sm',
                                            onClick: () => void save(),
                                            children: () => locale.t('admin.systemPage.save')
                                        }),
                                        Button({
                                            variant: 'ghost',
                                            size: 'sm',
                                            get onClick() { return undo; },
                                            children: () => locale.t('admin.systemPage.undo')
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
