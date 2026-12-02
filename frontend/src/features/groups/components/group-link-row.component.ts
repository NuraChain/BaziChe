import { createMemo, h, Show, For, componentScope } from 'azerothjs';

import { handleParts } from '../../social/lib/handle-parts.ts';
import type { GroupLink } from '../stores/group-admin.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Badge from '../../../shared/ui/badge.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';

/**
 * One invite link: its address to copy while it works, a line of facts (its uses, how long it lasts,
 * whether it asks first, who made it), why it stopped once it has, and the way to stop it.
 */
export default function GroupLinkRow(props: { link: GroupLink; onCopy: (link: GroupLink) => void; onRevoke: (link: GroupLink) => void })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const live = createMemo(() => props.link.live);
        const address = createMemo(() => props.link.link);
        const shown = createMemo(() => live() ? 'min-w-0 flex-1 truncate text-ui-sm text-text' : 'min-w-0 flex-1 truncate text-ui-sm text-faint line-through');
        /** Several languages count nought with the form for one, so a link nobody used has a sentence of its own. */
        const uses = createMemo(() => props.link.most !== undefined
            ? locale.t('groups.linkUsesOf', { count: locale.n(props.link.uses), most: locale.n(props.link.most) })
            : (props.link.uses === 0 ? locale.t('groups.linkUnused') : locale.plural('groups.linkUses', props.link.uses)));
        const lasts = createMemo(() => props.link.ends === undefined
            ? locale.t('groups.linkForever')
            : locale.t('groups.linkEnds', { when: locale.date(Date.parse(props.link.ends), { dateStyle: 'medium', timeStyle: 'short' }) }));
        const asks = createMemo(() => props.link.approval);
        /** Who made it, the handle a part of its own: inside a Persian sentence an unset handle runs the wrong way, "dana.w@". */
        const maker = createMemo(() => props.link.by === undefined ? [] : handleParts(locale.t('groups.linkBy', { who: '{who}' }), { who: `@${ props.link.by }` }));
        const made = createMemo(() => maker().length > 0);
        const stopped = createMemo(() => props.link.revoked !== undefined
            ? locale.t('groups.linkRevoked')
            : (props.link.most !== undefined && props.link.uses >= props.link.most ? locale.t('groups.linkUsedUp') : locale.t('groups.linkEnded')));

        return h('div', { class: 'flex flex-col gap-1 p-3', 'data-live': () => live() ? 'true' : 'false' },
            h('div', { class: 'flex min-w-0 items-center gap-2' },
                h('span', { dir: 'ltr', class: () => shown() }, () => address()),
                Show({
                    get when() { return live(); },
                    fallback: () => Badge({ dot: true, get text() { return stopped(); }, tone: 'neutral' }),
                    children: () => IconButton({
                        icon: 'copy',
                        get label() { return locale.t('groups.linkCopy'); },
                        variant: 'ghost',
                        size: 'sm',
                        onClick: () => props.onCopy(props.link)
                    })
                })
            ),
            h('div', { class: 'flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1' },
                h('p', { class: 'facts min-w-0 flex-1 text-ui-xs text-muted' },
                    h('span', {}, () => uses()),
                    Show({ get when() { return live(); }, children: () => h('span', {}, () => lasts()) }),
                    Show({
                        get when() { return asks(); },
                        children: () => h('span', {}, () => locale.t('groups.linkAsks'))
                    }),
                    Show({
                        get when() { return made(); },
                        children: () => h('span', { 'data-maker': true },
                            For({
                                get each() { return maker(); },
                                key: (part) => String(part.at),
                                children: (part) => h('span', { dir: () => part().handle ? 'ltr' : undefined },
                                    () => part().text
                                )
                            })
                        )
                    })
                ),
                Show({
                    get when() { return live(); },
                    children: () => Button({
                        variant: 'destructive-ghost',
                        size: 'sm',
                        class: 'shrink-0',
                        onClick: () => props.onRevoke(props.link),
                        children: () => locale.t('groups.linkRevoke')
                    })
                })
            )
        );
    });
}
