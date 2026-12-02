import { createResource, createSignal, createMemo, h, Show, For, componentScope } from 'azerothjs';

import { client } from '../../../shared/api/api.ts';
import { lastOf, type MinterCard as MinterContract } from '../lib/minter-words.ts';
import { ownerSends } from '../../calls/lib/owner-call.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { useSession } from '../../account/stores/session.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import { useVault } from '../../wallet/stores/vault.store.ts';
import MinterCard from './minter-card.component.ts';
import ReasonSheet from './reason-sheet.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import Panel from '../../../shared/ui/panel.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';

export default function AdminMinters()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const overlay = useOverlay();
        const session = useSession();
        const toasts = useToasts();
        const vaults = useVault();
        const board = createResource(() => true, () => client.admin.minters(), { name: 'admin.minters' });
        const [working, setWorking] = createSignal(null as { contract: string; operation: 'grant' | 'revoke' } | null);
        const held = createMemo(() => board.data() ?? null);
        const trouble = createMemo(() => board.error());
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
        const owner = createMemo(() => session.account()?.staff === 'owner');
        const ask = async (contract: MinterContract, operation: 'grant' | 'revoke') =>
        {
            const reason = await overlay.open(
                ReasonSheet,
                {
                    title: locale.t(operation === 'grant' ? 'admin.minters.askGrant' : 'admin.minters.askRevoke', { name: contract.name }),
                    lead: locale.t('admin.minters.askLead'),
                    confirm: locale.t(operation === 'grant' ? 'admin.minters.grant' : 'admin.minters.revoke'),
                    destructive: operation === 'revoke'
                },
                { label: locale.t('admin.section.minters') }
            ).closed;

            if (typeof reason !== 'string')
            {
                return;
            }

            setWorking.set({ contract: contract.key, operation });

            try
            {
                let change = '';

                const answer = await ownerSends(
                    vaults,
                    async () =>
                    {
                        const asked = operation === 'grant'
                            ? await client.admin.minterGrant({ params: { contract: contract.key }, input: { reason } })
                            : await client.admin.minterRevoke({ params: { contract: contract.key }, input: { reason } });

                        change = asked.change;

                        return asked.call;
                    },
                    (hash) => client.admin.minterSent({ params: { id: change }, input: { hash } })
                );

                await board.refetch();

                if (answer !== null)
                {
                    toasts.show({ kind: 'error', text: locale.t(answer) });
                    return;
                }

                toasts.show({ kind: 'success', text: locale.t(operation === 'grant' ? 'admin.minters.doneGrant' : 'admin.minters.doneRevoke') });
            }
            finally
            {
                setWorking.set(null);
            }
        };

        return h('section', { class: 'flex flex-col gap-4 pt-8', 'aria-labelledby': 'admin-minters', 'data-minters': true },
            h('div', { class: 'flex flex-col gap-1' },
                h('h2', { id: 'admin-minters', class: 'title text-ui-2xl text-text' },
                    () => locale.t('admin.minters.title')
                ),
                h('div', { class: 'flex flex-wrap items-center justify-between gap-2' },
                    h('p', { class: 'text-ui-md text-muted' }, () => locale.t('admin.minters.lead')),
                    Button({
                        variant: 'ghost',
                        size: 'sm',
                        leading: 'refresh',
                        get loading() { return board.loading(); },
                        onClick: () => void board.refetch(),
                        children: () => locale.t('admin.minters.read')
                    })
                )
            ),
            Show({ get when() { return waiting(); }, children: () => Skeleton({ get lines() { return 2; } }) }),
            Show({
                get when() { return failed(); },
                children: () => ErrorState({
                    get error() { return trouble(); },
                    get title() { return locale.t('admin.minters.failed'); },
                    onRetry: () => void board.refetch()
                })
            }),
            Show({
                get when() { return off(); },
                children: () => Panel({
                    pad: 'md',
                    stack: 'sm',
                    children: () => [
                        h('h3', { class: 'text-ui-md font-semibold text-text' }, () => locale.t('admin.minters.off')),
                        h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('admin.minters.offLead'))
                    ]
                })
            }),
            Show({
                get when() { return open(); },
                children: () => [
                    Panel({
                        pad: 'md',
                        stack: 'sm',
                        children: () => [
                            h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('admin.minters.how')),
                            h('dl', { class: 'grid gap-3 @lg:grid-cols-2' },
                                h('div', { class: 'rounded-tile border border-line bg-sunk p-3' },
                                    h('dt', { class: 'text-ui-xs text-muted' }, () => locale.t('admin.minters.minter')),
                                    h('dd',
                                        { class: 'break-all text-ui-sm text-text', dir: 'ltr', 'data-minter': true },
                                        () => open()!.minter
                                    )
                                ),
                                h('div', { class: 'rounded-tile border border-line bg-sunk p-3' },
                                    h('dt', { class: 'text-ui-xs text-muted' }, () => locale.t('admin.minters.chain')),
                                    h('dd', { class: 'text-ui-sm text-text', 'data-chain': true },
                                        () => locale.n(open()!.chainId, { useGrouping: false })
                                    )
                                )
                            )
                        ]
                    }),
                    Show({
                        get when() { return !owner(); },
                        children: () => h('p', { class: 'text-ui-sm text-muted', 'data-owner-only': true },
                            () => locale.t('admin.minters.ownerOnly')
                        )
                    }),
                    h('div', { class: 'flex flex-col gap-3' },
                        For({
                            get each() { return open()!.contracts; },
                            key: (contract) => contract.key,
                            children: (contract) => h('div', {},
                                MinterCard({
                                    get card() { return contract(); },
                                    get last() { return lastOf(open()!, contract().key); },
                                    get chainId() { return open()!.chainId; },
                                    get owner() { return owner(); },
                                    get locked() { return vaults.busy(); },
                                    get working()
                                    {
                                        const workingNow = working();
                                        return workingNow?.contract === contract().key ? workingNow.operation : null;
                                    },
                                    onGrant: () => void ask(contract(), 'grant'),
                                    onRevoke: () => void ask(contract(), 'revoke')
                                })
                            )
                        })
                    )
                ]
            })
        );
    });
}
