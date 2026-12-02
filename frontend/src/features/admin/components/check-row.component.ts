import { createMemo, h, For, Show, componentScope } from 'azerothjs';

import type { AdminCheck } from '../../../../../backend/src/contract.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { aboutOf, codeOf, FAMILY_MARKS, headlineOf, resolvedOf, sideOf } from '../../wallet/lib/check-words.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Button from '../../../shared/ui/button.component.ts';
import Said from './said.component.ts';
import When from '../../../shared/ui/when.component.ts';

const TONES = {
    open: 'bg-danger/15 text-danger',
    closed: 'bg-raised text-muted'
} as const;

export default function CheckRow(props: { check: AdminCheck; onClose?: () => void })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const open = createMemo(() => props.check.resolvedAt === undefined);
        const closed = createMemo(() => !open());
        const closable = createMemo(() => open() && props.onClose !== undefined);
        const tone = createMemo(() => open() ? TONES.open : TONES.closed);
        const headline = createMemo(() => headlineOf(props.check, locale));
        const closeLabel = createMemo(() =>
        {
            const headlineNow = headline();
            return locale.t(
                'admin.checks.closeLabel',
                { what: props.check.family === 'contract' ? headlineNow : `${ headlineNow } ${ codeOf(props.check) }` }
            );
        });
        const about = createMemo(() => aboutOf(props.check, locale));
        const here = createMemo(() => sideOf(props.check, 'db', locale));
        const there = createMemo(() => sideOf(props.check, 'chain', locale));
        const said = createMemo(() => here().length > 0);
        const resolved = createMemo(() => resolvedOf(props.check, locale));
        const reason = createMemo(() => props.check.reason ?? '');
        const reasoned = createMemo(() => reason() !== '');
        const resolvedAt = createMemo(() => props.check.resolvedAt ?? '');

        return h('div',
            { class: 'flex gap-3 px-4 py-3.5', 'data-check': () => props.check.id, 'data-kind': () => props.check.kind },
            h('span',
                {
                    'aria-hidden': 'true',
                    class: () => `mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${ tone() }`
                },
                Icon({ get name() { return FAMILY_MARKS[props.check.family]; }, get size() { return 18; } })
            ),
            h('div', { class: 'flex min-w-0 flex-1 flex-col gap-2' },
                h('div', { class: 'flex flex-wrap items-start justify-between gap-x-3 gap-y-2' },
                    h('div', { class: 'flex min-w-0 flex-[1_1_16rem] flex-col gap-1' },
                        h('p', { class: 'text-ui-base font-semibold text-text', 'data-headline': true },
                            () => headline()
                        ),
                        h('p', { class: 'facts text-ui-xs text-muted', 'data-about': true },
                            For({
                                get each() { return about(); },
                                key: (one) => one.key,
                                children: (one) => h('span', {}, Said({ get parts() { return one().parts; } }))
                            })
                        )
                    ),
                    Show({
                        get when() { return closable(); },
                        children: () => Button({
                            variant: 'outline',
                            size: 'sm',
                            get label() { return closeLabel(); },
                            onClick: () => props.onClose?.(),
                            children: () => locale.t('admin.checks.close')
                        })
                    })
                ),
                h('dl', { class: 'grid gap-2 @xl:grid-cols-2' },
                    Show({
                        get when() { return said(); },
                        children: () => h('div', { class: 'flex flex-col gap-0.5 rounded-tile bg-sunk px-3 py-2', 'data-side': 'db' },
                            h('dt', { class: 'text-ui-2xs font-semibold text-faint' },
                                () => locale.t('admin.checks.here')
                            ),
                            h('dd', { class: 'facts text-ui-sm text-text [&>span:first-child]:first-letter:uppercase' },
                                For({
                                    get each() { return here(); },
                                    key: (one) => one.key,
                                    children: (one) => h('span', {}, Said({ get parts() { return one().parts; } }))
                                })
                            )
                        )
                    }),
                    h('div', { class: 'flex flex-col gap-0.5 rounded-tile bg-sunk px-3 py-2', 'data-side': 'chain' },
                        h('dt', { class: 'text-ui-2xs font-semibold text-faint' }, () => locale.t('admin.checks.chain')),
                        h('dd', { class: 'facts text-ui-sm text-text [&>span:first-child]:first-letter:uppercase' },
                            For({
                                get each() { return there(); },
                                key: (one) => one.key,
                                children: (one) => h('span', {}, Said({ get parts() { return one().parts; } }))
                            })
                        )
                    )
                ),
                h('p', { class: 'facts text-ui-xs text-faint', 'data-seen': true },
                    h('span', {},
                        () => locale.t('admin.checks.firstSeen'),
                        ' ',
                        When({ get at() { return props.check.firstSeen; } })
                    ),
                    h('span', {},
                        () => locale.t('admin.checks.lastSeen'),
                        ' ',
                        When({ get at() { return props.check.lastSeen; } })
                    )
                ),
                Show({
                    get when() { return closed(); },
                    children: () => h('div', { class: 'flex flex-col gap-1', 'data-resolved': () => props.check.resolution },
                        h('p', { class: 'facts text-ui-xs text-muted' },
                            h('span', { class: 'font-semibold text-text' },
                                Said({ get parts() { return resolved(); } })
                            ),
                            When({ get at() { return resolvedAt(); } })
                        ),
                        Show({
                            get when() { return reasoned(); },
                            children: () => h('p',
                                {
                                    class: 'border-s-2 border-line-strong ps-3 text-ui-sm text-muted',
                                    dir: 'auto',
                                    'data-reason': true
                                },
                                () => reason()
                            )
                        })
                    )
                })
            )
        );
    });
}
