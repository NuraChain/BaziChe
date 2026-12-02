import { createMemo, h, Show, componentScope } from 'azerothjs';

import type { DonationView } from '../../../shared/api/api.ts';
import type { GameId } from '../../../shared/data/games.ts';
import { nuraOf } from '../../wallet/lib/nura.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useCatalogue } from '../../games/stores/catalogue.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import Badge from '../../../shared/ui/badge.component.ts';
import type { Tone } from '../../../shared/ui/variants.ts';

const STATE_WORD: Record<DonationView['state'], MessageKey> = {
    prepared: 'donate.state.prepared',
    sent: 'donate.state.sent',
    confirmed: 'donate.state.confirmed',
    reverted: 'donate.state.reverted',
    expired: 'donate.state.expired',
    failed: 'donate.state.failed'
};

const STATE_TONE: Record<DonationView['state'], Tone> = {
    prepared: 'neutral',
    sent: 'accent',
    confirmed: 'live',
    reverted: 'danger',
    expired: 'neutral',
    failed: 'danger'
};

export default function DonationRow(props: { gift: DonationView })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const people = usePeople();
        const catalogue = useCatalogue();
        const given = createMemo(() => props.gift.from === undefined);
        const who = createMemo(() => props.gift.from ?? props.gift.to ?? '');
        const person = createMemo(() => people.byHandle(who()));
        const words = createMemo(() => locale.t(given() ? 'donate.history.to' : 'donate.history.from', {
            name: person()?.displayName ?? who(),
            amount: locale.n(nuraOf(props.gift.amount), { maximumFractionDigits: 4 }),
            game: locale.t(catalogue.byId(props.gift.game as GameId).nameKey)
        }));
        const when = createMemo(() => locale.date(Date.parse(props.gift.at), { dateStyle: 'medium', timeStyle: 'short' }));
        const stateWord = createMemo(() => locale.t(STATE_WORD[props.gift.state]));
        const tone = createMemo(() => STATE_TONE[props.gift.state]);

        return h('div', { class: 'flex min-h-14 items-center gap-3 px-4 py-3', 'data-donation': () => props.gift.state },
            Avatar({ get person() { return person(); }, size: 'sm' }),
            h('span', { class: 'flex min-w-0 flex-1 flex-col gap-0.5' },
                h('span', { class: 'text-ui-sm text-text', 'data-donation-words': true, dir: () => locale.dir() },
                    () => words()
                ),
                h('time', { class: 'text-ui-xs text-faint', datetime: () => props.gift.at }, () => when())
            ),
            Show({
                get when() { return given(); },
                children: () => Badge({ dot: true, get text() { return stateWord(); }, get tone() { return tone(); } })
            })
        );
    });
}
