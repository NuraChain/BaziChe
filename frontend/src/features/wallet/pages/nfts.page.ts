import { createResource, useHead, createSignal, createEffect, createMemo, Show, h, For, componentScope } from 'azerothjs';

import { ApiError, client, type NftItem } from '../../../shared/api/api.ts';
import Page from '../../../shared/ui/page.component.ts';
import PageHeader from '../../../shared/ui/page-header.component.ts';
import EmptyState from '../../../shared/ui/empty-state.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import LoadMore from '../../../shared/ui/load-more.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import { NURA_CHAIN } from '../data/chain.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { shortAddress } from '../lib/wallet.ts';
import { useAccount } from '../../account/stores/account.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';

const PAGE = 24;

const keyOf = (item: NftItem) => `${ item.contract }:${ item.tokenId }`;

export default function NftsPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const account = useAccount();

        useHead({ title: () => locale.t('nfts.title') });

        const first = createResource(
            () => account.address(),
            () => client.chain.nfts({ query: { limit: String(PAGE) } }),
            { name: 'chain.nfts.page' }
        );
        const [extra, setExtra] = createSignal([] as NftItem[]);
        const [paging, setPaging] = createSignal(false);
        const [pageFailed, setPageFailed] = createSignal(false);
        createEffect(() => {
            void first.data();

            setExtra.set([]);
            setPageFailed.set(false);
        });
        const items = createMemo(() => [...(first.data()?.items ?? []), ...extra()]);
        const total = createMemo(() => first.data()?.total ?? 0);
        const failed = createMemo(() => first.error() !== null && items().length === 0);
        const trouble = createMemo(() => first.error());
        const unreached = createMemo(() =>
        {
            const troubleNow = trouble();
            return troubleNow instanceof ApiError && troubleNow.code === 'chain-unreachable';
        });
        const offline = createMemo(() => first.data()?.configured === false);
        const holding = createMemo(() => items().length > 0);
        const awaited = createMemo(() => first.loading() && !holding());
        const refused = createMemo(() => !first.loading() && failed());
        const bare = createMemo(() => !first.loading() && !failed() && !offline() && !holding());
        const further = createMemo(() => items().length < total());
        const more = async () =>
        {
            if (paging())
            {
                return;
            }

            setPaging.set(true);
            setPageFailed.set(false);

            try
            {
                const page = await client.chain.nfts({ query: { offset: String(items().length), limit: String(PAGE) } });
                const held = new Set(items().map(keyOf));

                setExtra.set([...extra(), ...page.items.filter((item) => !held.has(keyOf(item)))]);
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

        const nameOf = (item: NftItem) => item.name !== '' ? item.name : `#${ item.tokenId }`;

        const hide = (event: Event) =>
        {
            (event.currentTarget as HTMLElement).remove();
        };

        return Page({
            get label() { return locale.t('nfts.title'); },
            onRefresh: () => first.refetch(),
            children: () => [
                PageHeader({
                    get title() { return locale.t('nfts.title'); },
                    get lead()
                    {
                        return locale.t(
                            'nfts.lead',
                            { address: shortAddress(account.address() ?? ''), chain: NURA_CHAIN.name }
                        );
                    }
                }),
                Show({
                    get when() { return offline(); },
                    children: () => EmptyState({
                        icon: 'image',
                        get title() { return locale.t('nfts.off'); },
                        get action() { return locale.t('app.nav.profile'); },
                        to: '/app/me'
                    })
                }),
                Show({
                    get when() { return awaited(); },
                    children: () => h('div',
                        {
                            class: 'grid grid-cols-2 gap-3 @xl:grid-cols-3 @4xl:grid-cols-4 @6xl:grid-cols-5',
                            'data-reading': true
                        },
                        h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                        Skeleton({ class: 'aspect-[4/5] w-full rounded-panel' }),
                        Skeleton({ class: 'aspect-[4/5] w-full rounded-panel' }),
                        Skeleton({ class: 'aspect-[4/5] w-full rounded-panel' }),
                        Skeleton({ class: 'aspect-[4/5] w-full rounded-panel' })
                    )
                }),
                Show({
                    get when() { return refused(); },
                    children: () => ErrorState({
                        get error() { return first.error(); },
                        get title() { return locale.t('nfts.failed'); },
                        get lead()
                        {
                            return unreached() ? locale.t('nfts.unreached', { chain: NURA_CHAIN.name }) : undefined;
                        },
                        onRetry: () => first.refetch()
                    })
                }),
                Show({
                    get when() { return bare(); },
                    children: () => EmptyState({
                        icon: 'image',
                        get title() { return locale.t('nfts.empty'); },
                        get lead() { return locale.t('nfts.emptyLead', { chain: NURA_CHAIN.name }); }
                    })
                }),
                Show({
                    get when() { return holding(); },
                    children: () => h('div', { class: 'flex flex-col gap-3' },
                        h('p', { class: 'text-ui-sm text-muted' },
                            h('span', { class: 'tally' }, () => locale.n(total())),
                            ' ',
                            () => locale.t('nfts.held')
                        ),
                        h('ul', { class: 'grid grid-cols-2 gap-3 @xl:grid-cols-3 @4xl:grid-cols-4 @6xl:grid-cols-5' },
                            For({
                                get each() { return items(); },
                                get key() { return keyOf; },
                                children: (item) => h('li',
                                    {
                                        class: 'flex min-w-0 flex-col overflow-hidden rounded-panel border border-line bg-field'
                                    },
                                    h('div',
                                        {
                                            class: 'relative flex aspect-square items-center justify-center bg-sunk text-faint'
                                        },
                                        Icon({ name: 'image', get size() { return 32; } }),
                                        Show({
                                            get when() { return item().image !== ''; },
                                            children: () => h('img',
                                                {
                                                    alt: '',
                                                    loading: 'lazy',
                                                    decoding: 'async',
                                                    class: 'absolute inset-0 h-full w-full object-cover',
                                                    src: () => item().image,
                                                    onError: hide
                                                }
                                            )
                                        }),
                                        Show({
                                            get when()
                                            {
                                                const itemNow = item();
                                                return itemNow.standard === 'erc1155' && itemNow.amount !== '1';
                                            },
                                            children: () => h('span',
                                                {
                                                    class: 'absolute end-2 top-2 rounded-full bg-void/80 px-2 py-0.5 text-ui-xs font-semibold text-text backdrop-blur'
                                                },
                                                h('span', { class: 'tally' }, () => locale.n(Number(item().amount))),
                                                ' ',
                                                () => locale.t('nfts.copies')
                                            )
                                        })
                                    ),
                                    h('div', { class: 'flex min-w-0 flex-col gap-0.5 p-3' },
                                        h('p', { class: 'truncate text-ui-sm font-semibold text-text', dir: 'auto' },
                                            () => nameOf(item())
                                        ),
                                        h('p', { class: 'flex min-w-0 gap-1 text-ui-xs text-muted' },
                                            h('span', { class: 'min-w-0 truncate', dir: 'auto' },
                                                () =>
                                                {
                                                    const itemNow = item();
                                                    return itemNow.collection !== ''
                                                        ? itemNow.collection
                                                        : shortAddress(itemNow.contract);
                                                }
                                            ),
                                            h('span', { class: 'tally max-w-[45%] shrink-0 truncate' },
                                                '#',
                                                () => item().tokenId
                                            )
                                        )
                                    )
                                )
                            })
                        ),
                        Show({
                            get when() { return pageFailed(); },
                            children: () => h('p', { class: 'text-center text-ui-xs text-danger' },
                                () => locale.t('nfts.moreFailed')
                            )
                        }),
                        Show({
                            get when() { return further(); },
                            children: () => LoadMore({
                                get label() { return locale.t('nfts.more'); },
                                get loading() { return paging(); },
                                onMore: () => void more()
                            })
                        })
                    )
                })
            ]
        });
    });
}
