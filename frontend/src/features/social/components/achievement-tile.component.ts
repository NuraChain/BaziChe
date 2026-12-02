import { createMemo, h, Show, componentScope } from 'azerothjs';

import Icon from '../../../shared/icons/icon.component.ts';
import type { IconName } from '../../../shared/icons/registry.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { AchievementRarity, AchievementTier } from '../../../shared/api/api.ts';
import type { MessageKey } from '../../../locales/en.ts';
import type { LocalizedText } from '../../../shared/lib/text.ts';
import NftMark from '../../shop/components/nft-mark.component.ts';
import Badge from '../../../shared/ui/badge.component.ts';
import { MEDAL } from '../../../shared/ui/variants.ts';

const RARITY: Record<AchievementRarity, { key: MessageKey; tone: 'neutral' | 'accent' | 'gold' }> = {
    normal: { key: 'rarity.normal', tone: 'neutral' },
    rare: { key: 'rarity.rare', tone: 'accent' },
    legendary: { key: 'rarity.legendary', tone: 'gold' }
};

export interface Medal
{
    name: LocalizedText;
    blurb: LocalizedText;
    icon: string;
    tier: AchievementTier;
    rarity?: AchievementRarity;
    holders?: number;
    earnedAt?: string;

    /** A legendary achievement minted, or being minted, into its earner's wallet. */
    nft?: { state: 'minting' | 'minted'; hash?: string };
}

export default function AchievementTile(props: { achievement: Medal; class?: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const earned = createMemo(() => props.achievement.earnedAt !== undefined);

        return h('div', { class: () => [ 'flex items-center gap-3 p-3', props.class ?? '' ].join(' ') },
            h('span',
                { 'aria-hidden': 'true', class: MEDAL, 'data-tier': () => earned() ? props.achievement.tier : 'locked' },
                Icon({ get name() { return props.achievement.icon as IconName; }, get size() { return 20; } })
            ),
            h('div', { class: 'min-w-0 flex-1' },
                h('p',
                    {
                        class: () => ['truncate text-ui-sm font-semibold', earned() ? 'text-text' : 'text-muted'].join(' ')
                    },
                    () => locale.text(props.achievement.name)
                ),
                h('p', { class: 'line-clamp-2 text-ui-2xs text-muted' }, () => locale.text(props.achievement.blurb)),
                Show({
                    get when() { return props.achievement.rarity !== undefined; },
                    children: () => h('p', { class: 'mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-ui-2xs text-faint' },
                        Badge({
                            dot: true,
                            size: 'sm',
                            get text() { return locale.t(RARITY[props.achievement.rarity ?? 'normal'].key); },
                            get tone() { return RARITY[props.achievement.rarity ?? 'normal'].tone; }
                        }),
                        h('span', {},
                            h('span', { class: 'tally' },
                                () => locale.n(
                                    props.achievement.holders ?? 0,
                                    {
                                        style: 'percent',
                                        maximumFractionDigits: (props.achievement.holders ?? 0) < 0.01 ? 1 : 0
                                    }
                                )
                            ),
                            ' ',
                            () => locale.t('rarity.holders')
                        ),
                        NftMark({ get mark() { return props.achievement.nft; } })
                    )
                })
            ),
            Show({
                get when() { return earned(); },
                fallback: () => h('span',
                    { class: 'flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sunk text-faint' },
                    Icon({ name: 'lock', get size() { return 13; } }),
                    h('span', { class: 'sr-only' }, () => locale.t('achievements.locked'))
                ),
                children: () => h('span', { class: 'flex shrink-0 flex-col items-end gap-1' },
                    h('span', { class: 'flex h-7 w-7 items-center justify-center rounded-full bg-live/15 text-live' },
                        Icon({ name: 'selected', get size() { return 14; } }),
                        h('span', { class: 'sr-only' }, () => locale.t('achievements.earnedOne'))
                    ),
                    h('span', { class: 'text-ui-2xs text-faint' },
                        () => locale.date(new Date(props.achievement.earnedAt!), { dateStyle: 'medium' })
                    )
                )
            })
        );
    });
}
