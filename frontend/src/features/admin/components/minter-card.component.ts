import { createMemo, h, Show, componentScope } from 'azerothjs';

import Icon from '../../../shared/icons/icon.component.ts';
import { copyText } from '../../../shared/lib/clipboard.ts';
import { failureWord, STANDING_SAID, STANDING_TONES, STANDING_WORDS, standingOf, type MinterCard, type MinterChange } from '../lib/minter-words.ts';
import { explorerTx } from '../../wallet/lib/nura.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Badge from '../../../shared/ui/badge.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import Panel from '../../../shared/ui/panel.component.ts';
import When from '../../../shared/ui/when.component.ts';

export default function MinterCard(props: {
    card: MinterCard;
    last: MinterChange | undefined;
    chainId: number;
    owner: boolean;
    locked: boolean;
    working: 'grant' | 'revoke' | null;
    onGrant: () => void;
    onRevoke: () => void;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const card = createMemo(() => props.card);
        const last = createMemo(() => props.last);
        const open = createMemo(() => card().open);
        const standing = createMemo(() => standingOf(card()));
        const nameId = createMemo(() => `minter-${ card().key }`);
        const tone = createMemo(() => STANDING_TONES[standing()] === 'danger' ? 'danger' : 'field');
        const said = createMemo(() => locale.t(STANDING_SAID[standing()], { node: locale.n(card().node ?? 0, { useGrouping: false }), chain: locale.n(props.chainId, { useGrouping: false }) }));
        const ready = createMemo(() => card().state === 'ready');
        const held = createMemo(() => standing() === 'active');
        const waiting = createMemo(() => standing() === 'pending');
        const adminHeld = createMemo(() => card().admin === true);
        const acts = createMemo(() => props.owner && ready() && !waiting());
        const canGrant = createMemo(() => acts() && !held());
        const canRevoke = createMemo(() => acts() && held());
        const lacksAdmin = createMemo(() => acts() && !adminHeld());
        const failed = createMemo(() => !waiting() && last()?.state === 'failed');
        const failedWhy = createMemo(() => locale.t(failureWord(last()?.failure)));
        const failedAt = createMemo(() =>
        {
            const lastNow = last();
            return lastNow === undefined ? '' : lastNow.settledAt ?? lastNow.at;
        });
        const failedLink = createMemo(() =>
        {
            const lastNow = last();
            return lastNow?.hash === undefined ? null : explorerTx(props.chainId, lastNow.hash);
        });
        const sentAt = createMemo(() => open()?.at ?? '');
        const sentLink = createMemo(() =>
        {
            const openNow = open();
            return openNow?.hash === undefined ? null : explorerTx(props.chainId, openNow.hash);
        });
        const role = createMemo(() => card().role ?? '');
        const hasRole = createMemo(() => role() !== '');
        const grantWorking = createMemo(() => props.working === 'grant');
        const revokeWorking = createMemo(() => props.working === 'revoke');
        const copyAddress = () =>
        {
            void copyText(card().address, 'admin.minters.addressCopied', { dedupe: 'admin-minter-address' });
        };

        const copyRole = () =>
        {
            void copyText(role(), 'admin.minters.roleCopied', { dedupe: 'admin-minter-role' });
        };

        return Panel({
            section: true,
            get tone() { return tone(); },
            pad: 'md',
            stack: 'md',
            get labelledBy() { return nameId(); },
            children: () => [
                h('div', { class: 'flex flex-wrap items-start justify-between gap-x-3 gap-y-2' },
                    h('h3', { class: 'title min-w-0 text-ui-xl text-text', 'data-name': true, id: () => nameId() },
                        () => card().name
                    ),
                    h('div', { class: 'flex flex-wrap items-center gap-2', 'data-badges': true },
                        h('span', { class: 'flex', 'data-standing': () => standing() },
                            Badge({
                                dot: true,
                                get text() { return locale.t(STANDING_WORDS[standing()]); },
                                get tone() { return STANDING_TONES[standing()]; }
                            })
                        ),
                        Show({
                            get when() { return failed(); },
                            children: () => h('span', { class: 'flex', 'data-failed': true },
                                Badge({
                                    dot: true,
                                    variant: 'outline',
                                    get text() { return locale.t('admin.minters.state.failed'); },
                                    tone: 'danger'
                                })
                            )
                        })
                    )
                ),
                h('p', { class: 'text-ui-sm text-muted', 'data-said': true }, () => said()),
                h('dl', { class: 'grid gap-3 @lg:grid-cols-2' },
                    h('div',
                        {
                            class: 'flex min-w-0 flex-col gap-1 rounded-tile border border-line bg-sunk p-3',
                            'data-fact': 'contract'
                        },
                        h('dt', { class: 'text-ui-xs text-muted' }, () => locale.t('admin.minters.fact.contract')),
                        h('dd', { class: 'flex items-start gap-1' },
                            h('span', { class: 'tally min-w-0 flex-1 break-all text-ui-sm text-text', dir: 'ltr' },
                                () => card().address
                            ),
                            IconButton({
                                icon: 'copy',
                                get label() { return locale.t('admin.minters.copyContract'); },
                                variant: 'ghost',
                                size: 'sm',
                                get onClick() { return copyAddress; }
                            })
                        )
                    ),
                    Show({
                        get when() { return hasRole(); },
                        children: () => h('div',
                            {
                                class: 'flex min-w-0 flex-col gap-1 rounded-tile border border-line bg-sunk p-3',
                                'data-fact': 'role'
                            },
                            h('dt', { class: 'text-ui-xs text-muted' }, () => locale.t('admin.minters.fact.role')),
                            h('dd', { class: 'flex items-start gap-1' },
                                h('span', { class: 'tally min-w-0 flex-1 break-all text-ui-sm text-text', dir: 'ltr' },
                                    () => role()
                                ),
                                IconButton({
                                    icon: 'copy',
                                    get label() { return locale.t('admin.minters.copyRole'); },
                                    variant: 'ghost',
                                    size: 'sm',
                                    get onClick() { return copyRole; }
                                })
                            )
                        )
                    }),
                    Show({
                        get when() { return ready(); },
                        children: () => [
                            h('div',
                                {
                                    class: 'flex min-w-0 flex-col gap-1 rounded-tile border border-line bg-sunk p-3',
                                    'data-fact': 'minter'
                                },
                                h('dt', { class: 'text-ui-xs text-muted' }, () => locale.t('admin.minters.fact.minter')),
                                h('dd',
                                    {
                                        class: () => `text-ui-sm font-semibold ${ held() ? 'text-live' : 'text-danger' }`
                                    },
                                    () => locale.t(held() ? 'admin.minters.holds.yes' : 'admin.minters.holds.no')
                                )
                            ),
                            h('div',
                                {
                                    class: 'flex min-w-0 flex-col gap-1 rounded-tile border border-line bg-sunk p-3',
                                    'data-fact': 'admin'
                                },
                                h('dt', { class: 'text-ui-xs text-muted' }, () => locale.t('admin.minters.fact.admin')),
                                h('dd',
                                    {
                                        class: () => `text-ui-sm font-semibold ${ adminHeld() ? 'text-text' : 'text-muted' }`
                                    },
                                    () => locale.t(adminHeld() ? 'admin.minters.admin.yes' : 'admin.minters.admin.no')
                                )
                            )
                        ]
                    })
                ),
                Show({
                    get when() { return waiting(); },
                    children: () => h('p', { class: 'facts text-ui-sm text-muted', 'data-waiting': true },
                        h('span', {},
                            () => locale.t('admin.minters.sentAt'),
                            ' ',
                            When({ get at() { return sentAt(); } })
                        ),
                        Show({
                            get when() { return sentLink(); },
                            children: (href) => h('a',
                                {
                                    class: 'inline-flex min-h-11 items-center font-semibold text-accent hover:underline md:min-h-0',
                                    target: '_blank',
                                    rel: 'noopener noreferrer',
                                    href: () => href()
                                },
                                () => locale.t('vault.tx')
                            )
                        })
                    )
                }),
                Show({
                    get when() { return failed(); },
                    children: () => h('p', { class: 'facts text-ui-sm text-danger', 'data-failure': true, role: 'alert' },
                        h('span', {}, () => failedWhy()),
                        h('span', { class: 'text-faint' }, When({ get at() { return failedAt(); } })),
                        Show({
                            get when() { return failedLink(); },
                            children: (href) => h('a',
                                {
                                    class: 'inline-flex min-h-11 items-center font-semibold text-accent hover:underline md:min-h-0',
                                    target: '_blank',
                                    rel: 'noopener noreferrer',
                                    href: () => href()
                                },
                                () => locale.t('vault.tx')
                            )
                        })
                    )
                }),
                Show({
                    get when() { return acts(); },
                    children: () => h('div', { class: 'flex flex-col gap-2', 'data-actions': true },
                        h('div', { class: 'flex flex-wrap items-center gap-2' },
                            Show({
                                get when() { return canGrant(); },
                                children: () => Button({
                                    variant: 'primary',
                                    leading: 'key',
                                    get disabled() { return props.locked || !adminHeld(); },
                                    get loading() { return grantWorking(); },
                                    get onClick() { return props.onGrant; },
                                    children: () => locale.t('admin.minters.grant')
                                })
                            }),
                            Show({
                                get when() { return canRevoke(); },
                                children: () => Button({
                                    variant: 'destructive',
                                    leading: 'block',
                                    get disabled() { return props.locked || !adminHeld(); },
                                    get loading() { return revokeWorking(); },
                                    get onClick() { return props.onRevoke; },
                                    children: () => locale.t('admin.minters.revoke')
                                })
                            })
                        ),
                        Show({
                            get when() { return lacksAdmin(); },
                            children: () => h('p',
                                { class: 'flex items-start gap-1.5 text-ui-xs text-muted', 'data-lacks-admin': true },
                                Icon({ name: 'info', get size() { return 14; }, class: 'mt-0.5 shrink-0' }),
                                h('span', {}, () => locale.t('admin.minters.lacksAdmin'))
                            )
                        })
                    )
                })
            ]
        });
    });
}
