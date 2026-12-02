import AiBadge from './ai-badge.component.ts';
import { onCleanup, untrack, createSignal, createEffect, createMemo, h, Show, componentScope } from 'azerothjs';

import type { TableSeat } from '../../shared/api/api.ts';
import Icon from '../../shared/icons/icon.component.ts';
import { aboutPerson } from '../../features/social/lib/person-menu.ts';
import { runtime } from '../../lib/runtime.ts';
import { useAccount } from '../../features/account/stores/account.store.ts';
import { useDevice } from '../../stores/device.store.ts';
import { usePeople } from '../../features/social/stores/people.store.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';
import { usePresence } from '../../features/social/stores/presence.store.ts';
import { useVoice } from '../../features/calls/stores/voice.store.ts';
import Avatar from '../../shared/ui/avatar.component.ts';
import IconButton from '../../shared/ui/icon-button.component.ts';

export const CHAIR_OUT = 180;

export default function SeatCard(props: {
    seat: TableSeat;
    me: string;
    team?: string;
    side?: number;
    ink?: string;
    canInvite: boolean;
    canRemove: boolean;
    onInvite?: () => void;
    onRemove?: () => void;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const presence = usePresence();
        const people = usePeople();
        const voice = useVoice();
        const account = useAccount();
        const device = useDevice();
        const [gone, setGone] = createSignal('');
        let sat = untrack(() => props.seat.who ?? '');

        let forget: () => void = () => undefined;
        createEffect(() => {
            const now = props.seat.who ?? '';
            const before = sat;

            sat = now;

            untrack(() =>
            {
                forget();
                forget = () => undefined;

                if (before !== '' && now === '' && !device.reducedMotion())
                {
                    setGone.set(before);
                    forget = runtime().clock.after(CHAIR_OUT, () => setGone.set(''));
                }
                else
                {
                    setGone.set('');
                }
            });
        });
        onCleanup(() => forget());
        const leaving = createMemo(() => gone() !== '');
        const who = createMemo(() => leaving() ? gone() : (props.seat.who ?? ''));
        const filled = createMemo(() => who() !== '');
        const pending = createMemo(() => !filled() && props.seat.invited !== undefined);
        const handle = createMemo(() => filled() ? who() : (props.seat.invited ?? ''));
        const mine = createMemo(() => filled() && who() === props.me);
        const hosting = createMemo(() => !leaving() && props.seat.host === true);
        const inviting = createMemo(() => props.canInvite);
        const removable = createMemo(() => props.canRemove && filled() && !mine() && !leaving());
        const pressable = createMemo(() => filled() && !mine() && !leaving());
        const person = createMemo(() => { const handleNow = handle(); return mine()
            ? account.user()
            : (handleNow === '' ? null : (people.byHandle(handleNow) ?? null)); });
        const fullName = createMemo(() => { const personNow = person(); return mine()
            ? locale.t('common.you')
            : (personNow === null ? handle() : personNow.displayName); });
        const name = createMemo(() =>
        {
            const personNow = person();
            const fullNameNow = fullName();
            return mine() || personNow === null ? fullNameNow : personNow.displayName.split(' ')[0] || fullNameNow;
        });
        const ready = createMemo(() => filled() && !leaving() && props.seat.ready);
        const says = createMemo(() => pending()
            ? locale.t('play.lobby.invited')
            : (ready() ? locale.t('play.lobby.readyTag') : locale.t('play.lobby.notReady')));
        const standing = createMemo(() => pending() ? 'invited' : (ready() ? 'ready' : 'waiting'));

        return h('div',
            {
                class: 'lobby-chair',
                'data-state': () => filled() || pending() ? standing() : 'open',
                'data-leaving': () => leaving() ? 'true' : undefined,
                'data-side': () => props.side,
                style: () => props.ink === undefined ? undefined : `--ink: ${ props.ink }`
            },
            Show({
                get when() { return filled() || pending(); },
                fallback: () => Show({
                    get when() { return inviting(); },
                    fallback: () => h('span',
                        { class: 'lobby-chair-seat', role: 'img', 'aria-label': () => locale.t('play.lobby.open') },
                        h('span', { class: 'lobby-chair-face', 'data-open': 'true', 'data-theme': 'dark' },
                            Icon({ name: 'seat', get size() { return 18; } })
                        ),
                        h('span', { class: 'lobby-chair-name', 'data-theme': 'dark', 'aria-hidden': 'true' },
                            () => locale.t('play.lobby.open')
                        )
                    ),
                    children: () => h('button',
                        {
                            type: 'button',
                            class: 'lobby-chair-seat',
                            'data-invites': 'true',
                            onClick: () => props.onInvite?.()
                        },
                        h('span', { class: 'lobby-chair-face', 'data-open': 'true', 'data-theme': 'dark' },
                            Icon({ name: 'friend-add', get size() { return 18; } })
                        ),
                        h('span', { class: 'lobby-chair-name', 'data-theme': 'dark' },
                            () => locale.t('play.lobby.invite')
                        ),
                        h('span', { class: 'sr-only' }, () => locale.t('play.lobby.open'))
                    )
                }),
                children: () => h('span', { class: 'lobby-chair-seat', inert: () => leaving() },
                    h('span',
                        {
                            class: 'lobby-chair-face',
                            'data-speaking': () => filled() && voice.speaking(who()) ? 'true' : undefined
                        },
                        Avatar({
                            get person() { return person(); },
                            size: 'md',
                            ringOn: 'void',
                            get presence()
                            {
                                const personNow = person();
                                return pending() || personNow === null ? null : presence.dot(personNow.id);
                            }
                        }),
                        Show({
                            get when() { return hosting(); },
                            children: () => h('span',
                                {
                                    class: 'lobby-chair-host',
                                    role: 'img',
                                    'aria-label': () => locale.t('play.lobby.host')
                                },
                                Icon({ name: 'crest-crown', get size() { return 10; } })
                            )
                        }),
                        h('span',
                            {
                                class: 'lobby-chair-tick',
                                'aria-hidden': 'true',
                                'data-on': () => ready() ? 'true' : undefined
                            },
                            Icon({ name: 'selected', get size() { return 10; } })
                        )
                    ),
                    h('span', { class: 'lobby-chair-name', 'data-theme': 'dark', dir: 'auto' },
                        AiBadge({ get ai() { return props.seat.ai; } }),
                        ' ',
                        () => name()
                    ),
                    h('span', { class: 'table-plate-tag', 'data-tone': () => ready() ? 'live' : 'neutral' },
                        () => says()
                    ),
                    Show({
                        get when() { return props.team; },
                        children: (side) => h('span', { class: 'sr-only' }, () => side())
                    }),
                    Show({
                        get when() { return pressable(); },
                        children: () => h('button',
                            {
                                type: 'button',
                                class: 'lobby-chair-press',
                                'aria-haspopup': 'dialog',
                                'aria-label': () => locale.t('actions.about', { name: fullName() }),
                                onClick: () => aboutPerson(who(), undefined, props.seat.ai)
                            }
                        )
                    }),
                    Show({
                        get when() { return removable(); },
                        children: () => h('span', { class: 'lobby-chair-out' },
                            IconButton({
                                icon: 'close',
                                size: 'sm',
                                get label() { return locale.t('play.lobby.remove', { name: fullName() }); },
                                onClick: () => props.onRemove?.()
                            })
                        )
                    })
                )
            })
        );
    });
}
