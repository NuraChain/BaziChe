import { createResource, createSignal, createEffect, createMemo, h, Show, For, componentScope } from 'azerothjs';

import { client, type VaultGame } from '../../../shared/api/api.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import { useVault } from '../stores/vault.store.ts';
import EmptyState from '../../../shared/ui/empty-state.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import LoadMore from '../../../shared/ui/load-more.component.ts';
import SectionHeading from '../../../shared/ui/section-heading.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import VaultGameRow from './vault-game-row.component.ts';

export default function VaultGames(props: { owner: string; chainId: number; reclaimAfter: number })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const vaults = useVault();
        const toasts = useToasts();

        const first = createResource(
            () => `${ props.owner } ${ vaults.moved() }`,
            () => client.vault.games({ query: {} }),
            { name: 'vault.games' }
        );
        const [extra, setExtra] = createSignal([] as VaultGame[]);
        const [further, setFurther] = createSignal(null as string | null);
        const [paging, setPaging] = createSignal(false);
        const [pageFailed, setPageFailed] = createSignal(false);
        const [reclaiming, setReclaiming] = createSignal(null as string | null);
        createEffect(() => {
            const page = first.data();

            setExtra.set([]);
            setFurther.set(page?.cursor ?? null);
            setPageFailed.set(false);
        });
        const games = createMemo(() => [...(first.data()?.games ?? []), ...extra()]);
        const awaited = createMemo(() => first.loading() && games().length === 0);
        const refused = createMemo(() => !first.loading() && first.error() !== null && games().length === 0);
        const bare = createMemo(() => !first.loading() && first.error() === null && games().length === 0);
        const listed = createMemo(() => games().length > 0);
        const more = createMemo(() => further() !== null);
        const older = async () =>
        {
            const from = further();

            if (paging() || from === null)
            {
                return;
            }

            setPaging.set(true);
            setPageFailed.set(false);

            try
            {
                const page = await client.vault.games({ query: { cursor: from } });
                const held = new Set(games().map((one) => one.id));

                setExtra.set([...extra(), ...page.games.filter((one) => !held.has(one.id))]);
                setFurther.set(page.cursor ?? null);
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

        const reclaim = async (id: string) =>
        {
            if (reclaiming() !== null)
            {
                return;
            }

            setReclaiming.set(id);

            const said = await vaults.reclaim(id);

            setReclaiming.set(null);

            if (said === null)
            {
                toasts.show({ kind: 'success', text: locale.t('vault.reclaimed') });
                await first.refetch();
                return;
            }

            toasts.show({ kind: 'error', text: locale.t(said) });
        };

        return h('section', { class: 'flex flex-col', 'aria-labelledby': 'vault-games' },
            SectionHeading({ id: 'vault-games', get title() { return locale.t('vault.games'); } }),
            Show({
                get when() { return awaited(); },
                children: () => Skeleton({
                    get lines() { return 3; },
                    avatar: true,
                    class: 'rounded-panel border border-line bg-field p-4'
                })
            }),
            Show({
                get when() { return refused(); },
                children: () => ErrorState({
                    get error() { return first.error(); },
                    get title() { return locale.t('vault.games.failed'); },
                    onRetry: () => void first.refetch()
                })
            }),
            Show({
                get when() { return bare(); },
                children: () => EmptyState({
                    icon: 'history',
                    get title() { return locale.t('vault.games.empty'); },
                    get lead() { return locale.t('vault.games.emptyLead'); },
                    get action() { return locale.t('vault.games.find'); },
                    to: '/app/games',
                    class: 'py-8'
                })
            }),
            Show({
                get when() { return listed(); },
                children: () => h('ul',
                    {
                        class: 'divide-y divide-line rounded-panel border border-line bg-field',
                        'aria-labelledby': 'vault-games'
                    },
                    For({
                        get each() { return games(); },
                        key: (one) => one.id,
                        children: (one) => h('li', {},
                            VaultGameRow({
                                get game() { return one(); },
                                get chainId() { return props.chainId; },
                                get reclaimAfter() { return props.reclaimAfter; },
                                get busy() { return reclaiming() === one().id; },
                                onReclaim: (id) => void reclaim(id)
                            })
                        )
                    })
                )
            }),
            Show({
                get when() { return pageFailed(); },
                children: () => h('p', { class: 'mt-2 text-center text-ui-xs text-danger', role: 'alert' },
                    () => locale.t('vault.games.failed')
                )
            }),
            Show({
                get when() { return more(); },
                children: () => LoadMore({
                    get label() { return locale.t('vault.games.more'); },
                    get loading() { return paging(); },
                    onMore: () => void older()
                })
            })
        );
    });
}
