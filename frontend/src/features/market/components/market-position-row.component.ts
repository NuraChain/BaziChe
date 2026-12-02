import { createMemo, h, Show, componentScope } from 'azerothjs';

import type { MarketPositionView } from '../../../shared/api/api.ts';
import type { GameId } from '../../../shared/data/games.ts';
import { choiceName } from '../lib/market.ts';
import { nuraOf } from '../../wallet/lib/nura.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useCatalogue } from '../../games/stores/catalogue.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useRealtime } from '../../../shared/api/realtime.store.ts';
import Badge from '../../../shared/ui/badge.component.ts';
import type { Tone } from '../../../shared/ui/variants.ts';

const STATE_WORD: Record<MarketPositionView['state'], MessageKey> = {
    prepared: 'market.position.prepared',
    sent: 'market.position.sent',
    confirmed: 'market.position.confirmed',
    reverted: 'market.position.reverted',
    expired: 'market.position.expired'
};

const STATE_TONE: Record<MarketPositionView['state'], Tone> = {
    prepared: 'neutral',
    sent: 'accent',
    confirmed: 'accent',
    reverted: 'danger',
    expired: 'neutral'
};

/** One of the reader's positions: what it backed, and where it stands or what it came to. */
export default function MarketPositionRow(props: { position: MarketPositionView; game?: boolean; now: number })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const people = usePeople();
        const catalogue = useCatalogue();
        const live = useRealtime();

        const figure = (wei: string) => locale.n(nuraOf(wei), { maximumFractionDigits: 4 });
        const position = createMemo(() => props.position);
        const words = createMemo(() => { const positionNow = position(); return locale.t('market.position', {
            amount: figure(positionNow.amount),
            name: choiceName(positionNow.choice, locale.t, (handle) => people.byHandle(handle), false)
        }); });
        const gameShown = createMemo(() => props.game === true);
        const gameWords = createMemo(() => { const positionNow = position(); return locale.t('market.list.game', {
            game: locale.t(catalogue.byId(positionNow.game as GameId).nameKey),
            when: locale.date(Date.parse(positionNow.at), { dateStyle: 'medium', timeStyle: 'short' })
        }); });
        const waiting = createMemo(() => { const positionNow = position(); return positionNow.result === 'won' && positionNow.claimedAt === undefined && positionNow.claimableAt !== undefined
            && live.toLocal(Date.parse(positionNow.claimableAt)) > props.now; });
        const result = createMemo(() => (() =>
        {
            if (position().result === 'won')
            {
                if (position().claimedAt !== undefined)
                {
                    return position().paid === undefined
                        ? locale.t('market.result.claimedNothing')
                        : locale.t('market.result.claimed', { amount: figure(position().paid!) });
                }

                return locale.t('market.result.won', { amount: figure(position().payout ?? '0') });
            }

            if (position().result === 'refund')
            {
                return position().claimedAt !== undefined
                    ? locale.t('market.result.claimed', { amount: figure(position().paid ?? position().amount) })
                    : locale.t('market.result.refund', { amount: figure(position().payout ?? position().amount) });
            }

            return position().result === 'lost' ? locale.t('market.result.lost') : locale.t(STATE_WORD[position().state]);
        })());
        const tone = createMemo(() =>
        {
            const positionNow = position();
            return positionNow.result === 'won'
                ? 'live'
                : positionNow.result === 'lost'
                    ? 'neutral'
                    : positionNow.result === 'refund' ? 'gold' : STATE_TONE[positionNow.state];
        });
        const claimWhen = createMemo(() => { const positionNow = position(); return waiting() && positionNow.claimableAt !== undefined
            ? locale.t('market.result.claimFrom', { when: locale.relative(Math.max(live.toLocal(Date.parse(positionNow.claimableAt)), props.now + 1000), { now: props.now }) })
            : ''; });

        return h('div',
            {
                class: 'flex min-h-14 items-center gap-3 px-4 py-3',
                'data-position': () => position().state,
                'data-result': () => position().result ?? ''
            },
            h('span', { class: 'flex min-w-0 flex-1 flex-col gap-0.5' },
                h('span', { class: 'text-ui-sm text-text', 'data-position-words': true, dir: () => locale.dir() },
                    () => words()
                ),
                Show({
                    get when() { return gameShown(); },
                    children: () => h('span', { class: 'text-ui-xs text-faint' }, () => gameWords())
                }),
                Show({
                    get when() { return waiting(); },
                    children: () => h('span', { class: 'text-ui-xs text-muted', 'data-claim-from': true },
                        () => claimWhen()
                    )
                })
            ),
            Badge({ dot: true, get text() { return result(); }, get tone() { return tone(); } })
        );
    });
}
