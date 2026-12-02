import { untrack, createMemo, h, Show, For, componentScope } from 'azerothjs';

import { countdown } from '../../../shared/lib/countdown.ts';
import { useAccount } from '../../account/stores/account.store.ts';
import { useCatalogue } from '../../games/stores/catalogue.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useParty } from '../stores/party.store.ts';
import { usePeople } from '../stores/people.store.ts';
import { INVITE_MS } from '../../../../../backend/src/contract.ts';
import GameIcon from '../../games/components/game-icon.component.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import Panel from '../../../shared/ui/panel.component.ts';

export default function PartyPanel()
{
    return componentScope(() =>
    {
        const party = useParty();
        const people = usePeople();
        const account = useAccount();
        const catalogue = useCatalogue();
        const locale = useLocale();
        const mine = createMemo(() => party.party());
        const id = createMemo(() => mine()?.id ?? '');
        const me = createMemo(() => account.user());
        const leading = createMemo(() =>
        {
            const mineNow = mine();
            return mineNow !== null && mineNow.leader === me()?.id;
        });
        const partner = createMemo(() =>
        {
            const mineNow = mine();
            return mineNow === null ? '' : leading() ? mineNow.member : mineNow.leader;
        });
        const partnerName = createMemo(() =>
        {
            const partnerNow = partner();
            return people.byHandle(partnerNow)?.displayName ?? partnerNow;
        });
        const waiting = createMemo(() => mine()?.stage === 'inviting');
        const says = createMemo(() => { const partnerNameNow = partnerName(); return waiting()
            ? locale.t('party.waiting', { name: partnerNameNow })
            : locale.t(leading() ? 'party.ready.leader' : 'party.ready.member', { name: partnerNameNow }); });
        const game = createMemo(() => catalogue.games.find((one) => one.id === mine()?.game) ?? null);
        const clocks = createMemo(() =>
        {
            const mineNow = mine();
            return waiting() && mineNow !== null ? [mineNow] : [];
        });

        return Panel({
            section: true,
            stack: 'md',
            get label() { return locale.t('team.yours'); },
            children: () => [
                h('div', { class: 'flex items-center justify-between gap-3' },
                    h('h3', { class: 'label text-ui-sm text-muted' }, () => locale.t('team.yours')),
                    Show({
                        get when() { return game(); },
                        children: (played) => h('span',
                            {
                                class: 'inline-flex min-w-0 items-center gap-1.5 rounded-full border border-line bg-raised py-0.5 pe-2.5 ps-1.5 text-ui-xs font-semibold text-muted'
                            },
                            GameIcon({ get game() { return played().id; }, class: 'h-4 w-4 shrink-0' }),
                            h('span', { class: 'truncate' }, () => locale.t(played().nameKey))
                        )
                    })
                ),
                h('ul', { class: 'flex flex-col gap-2' },
                    h('li', { class: 'flex items-center gap-3' },
                        h('span', { class: 'flex shrink-0', 'aria-hidden': 'true' },
                            Avatar({ get person() { return me(); }, size: 'md' })
                        ),
                        h('span', { class: 'min-w-0 truncate text-ui-base font-semibold text-text', dir: 'auto' },
                            () => me()?.displayName ?? ''
                        ),
                        h('span', { class: 'shrink-0 text-ui-xs text-faint' }, () => locale.t('common.you'))
                    ),
                    h('li',
                        {
                            class: () => waiting()
                                ? 'flex items-center gap-3 opacity-60'
                                : 'flex items-center gap-3'
                        },
                        h('span', { class: 'flex shrink-0', 'aria-hidden': 'true' },
                            Avatar({ get person() { return people.byHandle(partner()); }, size: 'md' })
                        ),
                        h('span', { class: 'min-w-0 truncate text-ui-base font-semibold text-text', dir: 'auto' },
                            () => partnerName()
                        )
                    )
                ),
                h('p', { class: 'text-ui-base text-text', role: 'status' }, () => says()),
                For({
                    get each() { return clocks(); },
                    key: (one) => one.id,
                    children: (one) => h('span',
                        { class: 'block block-[3px] overflow-hidden rounded-full bg-line/60', 'aria-hidden': 'true' },
                        h('span',
                            {
                                class: 'block block-full origin-left rtl:origin-right rounded-full bg-accent [animation:toast-bar_var(--left)_linear_forwards]',
                                'data-clock': true,
                                style: () => untrack(() => countdown(party.remaining(one().remainingMs), INVITE_MS))
                            }
                        )
                    )
                }),
                Button({
                    variant: 'destructive',
                    block: true,
                    get loading() { return party.working(id()); },
                    onClick: () => void party.leave(id()),
                    children: () => locale.t('party.leave')
                })
            ]
        });
    });
}
