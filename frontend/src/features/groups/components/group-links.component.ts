import { onMount, createMemo, h, Show, For, componentScope } from 'azerothjs';

import { attempt } from '../../../shared/lib/attempt.ts';
import { copyText } from '../../../shared/lib/clipboard.ts';
import { whyGroup } from '../lib/group-refusal.ts';
import { useGroupAdmin, type GroupLink } from '../stores/group-admin.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import ConfirmSheet from '../../../shared/ui/confirm-sheet.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import EmptyState from '../../../shared/ui/empty-state.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import GroupLinkRow from './group-link-row.component.ts';
import GroupLinkSheet from './group-link-sheet.component.ts';

/**
 * A group's invite links, newest first, each copied while it works and stopped behind a question. A
 * new one is made in a sheet and drawn once the server has made it, because its address is the
 * server's to draw; a revoke is drawn at the press and taken back with the refusal's words.
 */
export default function GroupLinks()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const admin = useGroupAdmin();
        const overlay = useOverlay();
        onMount(() => {
            admin.want('links');
        });
        const links = createMemo(() => admin.links());
        const reading = createMemo(() => admin.linksReading() === 'reading' && links().length === 0);
        const failed = createMemo(() => admin.linksReading() === 'failed' && links().length === 0);
        const none = createMemo(() => admin.linksReading() === 'read' && links().length === 0);
        const make = () => void overlay.open(GroupLinkSheet, {}, { label: locale.t('groups.linkNewTitle') });

        const copy = (link: GroupLink) => void copyText(link.link, 'groups.linkCopied', { dedupe: `group-link:${ link.id }` });

        const revoke = async (link: GroupLink) =>
        {
            const asked = overlay.open(ConfirmSheet, {
                title: locale.t('groups.linkRevokeTitle'),
                lead: locale.t('groups.linkRevokeLead'),
                confirm: locale.t('groups.linkRevoke'),
                destructive: true
            }, { label: locale.t('groups.linkRevokeTitle') });

            if ((await asked.closed) === true)
            {
                await attempt(admin.revokeLink(link.id), locale.t('groups.linkStopped'), whyGroup);
            }
        };

        return h('section', { class: 'flex flex-col gap-3', 'aria-label': () => locale.t('groups.tab.links') },
            h('div', { class: 'flex justify-end' },
                Button({
                    variant: 'primary',
                    size: 'sm',
                    leading: 'add',
                    get onClick() { return make; },
                    children: () => locale.t('groups.linkNew')
                })
            ),
            Show({
                get when() { return reading(); },
                children: () => h('div', { class: 'flex flex-col gap-2', 'data-reading': true },
                    h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                    Skeleton({ class: 'h-20 w-full rounded-tile' })
                )
            }),
            Show({
                get when() { return failed(); },
                children: () => ErrorState({
                    compact: true,
                    get error() { return admin.linksFailure(); },
                    get title() { return locale.t('state.errorTitle'); },
                    get lead() { return locale.t('state.errorLead'); },
                    onRetry: () => void admin.refresh()
                })
            }),
            Show({
                get when() { return none(); },
                children: () => EmptyState({ icon: 'invite', get title() { return locale.t('groups.linksEmpty'); }, class: 'py-8' })
            }),
            h('ul',
                {
                    class: 'flex flex-col divide-y divide-line rounded-panel border border-line bg-field empty:hidden',
                    'aria-label': () => locale.t('groups.tab.links')
                },
                For({
                    get each() { return links(); },
                    key: (link) => link.id,
                    children: (link) => h('li', {},
                        GroupLinkRow({
                            get link() { return link(); },
                            get onCopy() { return copy; },
                            onRevoke: (one) => void revoke(one)
                        })
                    )
                })
            )
        );
    });
}
