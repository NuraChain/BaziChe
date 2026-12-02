import { createMemo, h, Show, componentScope } from 'azerothjs';

import Icon from '../../../shared/icons/icon.component.ts';
import type { IconName } from '../../../shared/icons/registry.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { AchievementFamily as Family } from '../../../shared/api/api.ts';
import { MEDAL } from '../../../shared/ui/variants.ts';

export default function AchievementFamily(props: { family: Family; onOpen: (family: Family) => void })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const next = createMemo(() => props.family.next ?? null);
        const share = createMemo(() =>
        {
            const nextNow = next();
            return nextNow === null ? 1 : Math.min(1, props.family.have / nextNow.need);
        });

        return h('button',
            {
                type: 'button',
                class: 'flex h-full w-full min-w-0 items-center gap-3 rounded-tile border border-line bg-field p-3 text-start transition-colors hover:bg-raised',
                onClick: () => props.onOpen(props.family)
            },
            h('span', { 'aria-hidden': 'true', class: MEDAL, 'data-tier': () => props.family.tier ?? 'locked' },
                Icon({ get name() { return props.family.icon as IconName; }, get size() { return 20; } })
            ),
            h('span', { class: 'flex min-w-0 flex-1 flex-col gap-1' },
                h('span', { class: 'flex items-baseline justify-between gap-2' },
                    h('span', { class: 'truncate text-ui-sm font-semibold text-text' },
                        () => locale.text(props.family.name)
                    ),
                    h('span', { class: 'tally shrink-0 text-ui-2xs font-semibold text-muted' },
                        () => locale.n(props.family.earned),
                        '/',
                        () => locale.n(props.family.total)
                    )
                ),
                h('span', { class: 'line-clamp-2 text-ui-2xs text-muted' },
                    () =>
                    {
                        const nextNow = next();
                        return nextNow === null ? locale.t('achievements.complete') : locale.text(nextNow!.blurb);
                    }
                ),
                h('span', { class: 'flex items-center gap-2', 'aria-hidden': 'true' },
                    h('span', { class: 'h-1.5 flex-1 overflow-hidden rounded-full bg-sunk' },
                        h('span',
                            {
                                class: () => [
                                    'block h-full rounded-full',
                                    next() === null ? 'bg-gold' : 'bg-accent'
                                ].join(' '),
                                style: () => `width: ${ share() * 100 }%`
                            }
                        )
                    ),
                    Show({
                        get when() { return next() !== null; },
                        children: () => h('span', { class: 'tally shrink-0 text-ui-2xs text-faint' },
                            () => locale.n(Math.min(props.family.have, next()!.need)),
                            '/',
                            () => locale.n(next()!.need)
                        )
                    })
                )
            ),
            Icon({ name: 'chevron-right', get size() { return 16; }, class: 'icon-flip shrink-0 text-faint' })
        );
    });
}
