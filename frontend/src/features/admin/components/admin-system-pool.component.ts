import { createSignal, onMount, createMemo, h, Show, For, componentScope } from 'azerothjs';

import type { AdminSystemPlayer } from '../../../../../backend/src/contract.ts';
import { GAMES } from '../../../shared/data/games.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { SKILL_WORDS, whyStaffRefused } from '../lib/staff-words.ts';
import { useAdminSystem } from '../stores/admin-system.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import Badge from '../../../shared/ui/badge.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import LoadMore from '../../../shared/ui/load-more.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import AdminEmpty from './admin-empty.component.ts';
import ReasonSheet from './reason-sheet.component.ts';
import RewardPerson from './reward-person.component.ts';
import When from '../../../shared/ui/when.component.ts';

/** The pool of system players, newest first, a page at a time: how each plays, where it is now, and retiring one. */
export default function AdminSystemPool()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const overlay = useOverlay();
        const store = useAdminSystem();
        const [paging, setPaging] = createSignal(false);
        const [pageFailed, setPageFailed] = createSignal(false);
        onMount(() => {
            store.want('players');
        });
        const nameOf = (game: string) =>
        {
            const known = GAMES.find((one) => one.id === game);

            return known === undefined ? game : locale.t(known.nameKey);
        };

        const whereOf = (row: AdminSystemPlayer) =>
        {
            if (row.at === undefined)
            {
                return locale.t('admin.systemPage.idle');
            }

            return locale.t(row.at.playing ? 'admin.systemPage.atMatch' : 'admin.systemPage.atTable', { game: nameOf(row.at.game), table: row.at.table.toUpperCase() });
        };
        const rows = createMemo(() => store.players.rows().map((row) => ({
            ...row,
            skillWord: locale.t(SKILL_WORDS[row.skill]),
            styleWord: locale.t('admin.systemPage.style', { style: row.style }),
            playedWord: locale.plural('admin.systemPage.played', row.played),
            where: whereOf(row),
            busy: row.at !== undefined
        })));
        const waiting = createMemo(() => store.players.loading() && rows().length === 0);
        const failed = createMemo(() => store.players.failed());
        const bare = createMemo(() => !store.players.loading() && !failed() && rows().length === 0);
        const listed = createMemo(() => rows().length > 0);
        const more = createMemo(() => store.players.more());
        const retire = async (handle: string) =>
        {
            const said = await overlay.open(
                ReasonSheet,
                {
                    title: locale.t('admin.systemPage.askRetire', { person: handle }),
                    lead: locale.t('admin.systemPage.retireLead'),
                    confirm: locale.t('admin.systemPage.retire'),
                    destructive: true
                },
                { label: locale.t('admin.section.system') }
            ).closed;

            if (typeof said === 'string')
            {
                await attempt(store.retire(handle, said), locale.t('admin.systemPage.doneRetire'), whyStaffRefused);
            }
        };

        const older = async () =>
        {
            if (paging())
            {
                return;
            }

            setPaging.set(true);
            setPageFailed.set(false);

            try
            {
                await store.players.older();
            }
            catch
            {
                setPageFailed.set(true);
            }
            finally
            {
                setPaging.set(false);
            }
        };

        return h('section', { class: 'flex flex-col gap-4', 'aria-labelledby': 'admin-system-pool', 'data-system-pool': true },
            h('div', { class: 'flex flex-col gap-1' },
                h('h2', { id: 'admin-system-pool', class: 'title text-ui-2xl text-text' },
                    () => locale.t('admin.systemPage.pool')
                ),
                h('p', { class: 'text-ui-md text-muted' }, () => locale.t('admin.systemPage.poolLead'))
            ),
            Show({
                get when() { return waiting(); },
                children: () => Skeleton({ get lines() { return 4; }, avatar: true })
            }),
            Show({
                get when() { return failed(); },
                children: () => ErrorState({
                    get error() { return store.players.error(); },
                    compact: true,
                    get title() { return locale.t('admin.systemPage.poolFailed'); },
                    onRetry: () => void store.players.refetch()
                })
            }),
            Show({
                get when() { return bare(); },
                children: () => AdminEmpty({ icon: 'people', get title() { return locale.t('admin.systemPage.poolEmpty'); } })
            }),
            Show({
                get when() { return listed(); },
                children: () => [
                    h('ul', { class: 'divide-y divide-line overflow-hidden rounded-panel border border-line bg-field' },
                        For({
                            get each() { return rows(); },
                            key: (row) => row.handle,
                            children: (row) => h('li',
                                {
                                    class: 'flex flex-col gap-2 px-4 py-3 @2xl:flex-row @2xl:items-center @2xl:justify-between',
                                    'data-system-player': () => row().handle
                                },
                                h('div', { class: 'flex min-w-0 flex-col gap-1' },
                                    RewardPerson({ get person() { return row(); } }),
                                    h('p', { class: 'text-ui-xs text-muted' },
                                        () => row().skillWord,
                                        ' · ',
                                        () => row().styleWord,
                                        ' · ',
                                        () => row().playedWord
                                    ),
                                    h('p',
                                        {
                                            class: () => row().busy
                                                ? 'text-ui-xs font-medium text-text'
                                                : 'text-ui-xs text-muted'
                                        },
                                        () => row().where
                                    )
                                ),
                                h('div', { class: 'flex shrink-0 flex-wrap items-center gap-2' },
                                    Show({
                                        get when() { return row().retired; },
                                        fallback: () => Button({
                                            variant: 'destructive-ghost',
                                            size: 'sm',
                                            onClick: () => void retire(row().handle),
                                            children: () => locale.t('admin.systemPage.retire')
                                        }),
                                        children: () => [
                                            Badge({
                                                get text() { return locale.t('admin.systemPage.retired'); },
                                                tone: 'neutral'
                                            }),
                                            Show({
                                                get when() { return row().retiredAt !== undefined; },
                                                children: () => h('span', { class: 'text-ui-xs text-muted' },
                                                    When({ get at() { return row().retiredAt ?? ''; } })
                                                )
                                            })
                                        ]
                                    })
                                )
                            )
                        })
                    ),
                    Show({
                        get when() { return more(); },
                        children: () => LoadMore({
                            get label() { return locale.t('admin.systemPage.more'); },
                            get loading() { return paging(); },
                            onMore: () => void older()
                        })
                    }),
                    Show({
                        get when() { return pageFailed(); },
                        children: () => h('p', { class: 'text-ui-sm text-muted', role: 'status' },
                            () => locale.t('admin.systemPage.moreFailed')
                        )
                    })
                ]
            })
        );
    });
}
