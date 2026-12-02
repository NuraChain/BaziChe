import { Link, createMemo, h, Show, componentScope } from 'azerothjs';

import type { VaultGame } from '../../../shared/api/api.ts';
import type { GameId } from '../../../shared/data/games.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { explorerTx, nuraOf } from '../lib/nura.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useCatalogue } from '../../games/stores/catalogue.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import GameIcon from '../../games/components/game-icon.component.ts';
import Button from '../../../shared/ui/button.component.ts';

const WORD: Record<VaultGame['state'], MessageKey> = {
    locking: 'vault.games.locking',
    open: 'vault.games.playing',
    settling: 'vault.games.paying',
    settled: 'vault.games.won',
    refunding: 'vault.games.paying',
    refunded: 'vault.games.back',
    reclaimed: 'vault.games.reclaimed',
    failed: 'vault.games.back'
};

const STUCK = new Set<VaultGame['state']>(['open', 'settling', 'refunding']);

const PAID = new Set<VaultGame['state']>(['settling', 'settled', 'refunding', 'refunded', 'reclaimed']);

export default function VaultGameRow(props: {
    game: VaultGame;
    chainId: number;
    reclaimAfter: number;
    busy: boolean;
    onReclaim: (id: string) => void;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const catalogue = useCatalogue();
        const played = createMemo(() => props.game);
        const won = createMemo(() =>
        {
            const playedNow = played();
            return playedNow.state === 'settled' && playedNow.won === true;
        });
        const name = createMemo(() => locale.t(catalogue.byId(played().game as GameId).nameKey));
        const when = createMemo(() => locale.date(Date.parse(played().at), { dateStyle: 'medium', timeStyle: 'short' }));
        const outcome = createMemo(() =>
        {
            const playedNow = played();
            return playedNow.state === 'settled' && !won()
                ? locale.t('vault.games.lost')
                : locale.t(WORD[playedNow.state]);
        });
        const sum = createMemo(() =>
        {
            const playedNow = played();
            return locale.n(
                nuraOf(won() && playedNow.share !== undefined ? playedNow.share : playedNow.amount),
                { maximumFractionDigits: 4 }
            );
        });
        const hash = createMemo(() =>
        {
            const playedNow = played();
            return playedNow.closeTx ?? playedNow.openTx ?? null;
        });
        const link = createMemo(() =>
        {
            const hashNow = hash();
            return hashNow === null ? null : explorerTx(props.chainId, hashNow);
        });
        const stuck = createMemo(() =>
        {
            const playedNow = played();
            return STUCK.has(playedNow.state) && Date.parse(playedNow.at) + props.reclaimAfter * 1000 < runtime().clock.now();
        });
        const checkable = createMemo(() =>
        {
            const playedNow = played();
            return playedNow.match !== undefined && PAID.has(playedNow.state);
        });
        const checkTo = createMemo(() => `/app/me/wallet/check/${ played().match ?? '' }`);
        const acted = createMemo(() => link() !== null || stuck() || checkable());

        return h('div', { class: 'flex flex-col gap-2 px-4 py-3', 'data-state': () => played().state },
            h('div', { class: 'flex min-w-0 items-center gap-3' },
                GameIcon({ get game() { return played().game as GameId; }, class: 'size-9 shrink-0' }),
                h('div', { class: 'flex min-w-0 flex-1 flex-col gap-0.5' },
                    h('p', { class: 'truncate text-ui-sm font-semibold text-text' }, () => name()),
                    h('p', { class: 'truncate text-ui-xs text-muted' }, () => when())
                ),
                h('div', { class: 'flex shrink-0 flex-col items-end gap-0.5 text-end' },
                    h('p',
                        {
                            class: () => ['text-ui-xs font-semibold', won() ? 'text-win' : 'text-muted'].join(' ')
                        },
                        () => outcome()
                    ),
                    h('p', { class: 'text-ui-sm font-semibold text-text' },
                        h('span', { class: 'tally' }, () => sum()),
                        ' NURA'
                    )
                )
            ),
            Show({
                get when() { return acted(); },
                children: () => h('div', { class: 'flex flex-wrap items-center gap-2 ps-12' },
                    Show({
                        get when() { return link(); },
                        children: (href) => h('a',
                            {
                                class: 'inline-flex min-h-11 items-center gap-1 text-ui-xs font-semibold text-accent hover:underline',
                                target: '_blank',
                                rel: 'noopener noreferrer',
                                href: () => href()
                            },
                            () => locale.t('vault.tx'),
                            Icon({ name: 'forward', get size() { return 12; }, class: 'icon-flip' })
                        )
                    }),
                    Show({
                        get when() { return checkable(); },
                        children: () => Link({
                            to: () => checkTo(),
                            class: 'inline-flex min-h-11 items-center gap-1 text-ui-xs font-semibold text-accent hover:underline',
                            'data-check': true,
                            children: () => locale.t('match.check')
                        })
                    }),
                    Show({
                        get when() { return stuck(); },
                        children: () => Button({
                            variant: 'outline',
                            size: 'sm',
                            get loading() { return props.busy; },
                            onClick: () => props.onReclaim(played().id),
                            children: () => locale.t('vault.games.reclaim')
                        })
                    })
                )
            })
        );
    });
}
