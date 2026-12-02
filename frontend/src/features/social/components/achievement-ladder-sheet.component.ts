import { createResource, createMemo, h, Show, For, componentScope } from 'azerothjs';

import AchievementTile from './achievement-tile.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import { MEDAL } from '../../../shared/ui/variants.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import type { IconName } from '../../../shared/icons/registry.ts';
import { client } from '../../../shared/api/api.ts';
import type { AchievementFamily } from '../../../shared/api/api.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';

export default function AchievementLadderSheet(props: OverlayProps & { handle: string; family: AchievementFamily; signedOut?: boolean })
{
    return componentScope(() =>
    {
        const locale = useLocale();

        const ladder = createResource(
            () => ({ handle: props.handle, family: props.family.id, game: props.family.game }),
            (key) =>
            {
                const asked = { params: { handle: key.handle, family: key.family }, query: key.game === undefined ? {} : { game: key.game } };

                return props.signedOut === true ? client.public.ladder(asked) : client.social.ladder(asked);
            },
            { name: 'record.ladder' }
        );
        const rungs = createMemo(() => ladder.data()?.rungs ?? []);
        const summary = createMemo(() => ladder.data()?.family ?? props.family);

        return h('div', { class: 'flex flex-col gap-4 p-5' },
            h('header',
                {
                    class: 'sticky top-0 z-10 -mx-5 -mt-5 flex items-start gap-3 border-b border-line bg-lifted px-5 pb-4 pt-5',
                    'data-sticky': true
                },
                h('span', { 'aria-hidden': 'true', class: MEDAL, 'data-tier': () => summary().tier ?? 'locked' },
                    Icon({ get name() { return summary().icon as IconName; }, get size() { return 20; } })
                ),
                h('div', { class: 'min-w-0 flex-1' },
                    h('h2', { class: 'title text-ui-xl text-text' }, () => locale.text(summary().name)),
                    h('p', { class: 'mt-1 text-ui-sm text-muted' },
                        h('span', { class: 'tally font-semibold text-text' }, () => locale.n(summary().earned)),
                        ' ',
                        () => locale.t('achievements.of', { total: locale.n(summary().total) })
                    )
                ),
                IconButton({
                    icon: 'close',
                    get label() { return locale.t('common.close'); },
                    variant: 'ghost',
                    onClick: () => props.close()
                })
            ),
            Show({
                get when() { return ladder.loading() && rungs().length === 0; },
                children: () => Skeleton({ class: 'h-64 w-full rounded-panel' })
            }),
            Show({
                get when() { return ladder.error() !== null && rungs().length === 0; },
                children: () => ErrorState({ get error() { return ladder.error(); }, onRetry: () => void ladder.refetch() })
            }),
            Show({
                get when() { return rungs().length > 0; },
                children: () => h('ol', { class: 'divide-y divide-line rounded-panel border border-line bg-field' },
                    For({
                        get each() { return rungs(); },
                        key: (rung) => rung.step,
                        children: (rung) => h('li', {},
                            AchievementTile({ get achievement() { return ({ ...rung(), icon: summary().icon }); } })
                        )
                    })
                )
            })
        );
    });
}
