import { untrack, createMemo, createEffect, onMount, h, For, Show, componentScope } from 'azerothjs';

import type { PartyInvite as Invitation } from '../../../shared/api/api.ts';
import type { GameId } from '../../../shared/data/games.ts';
import { countdown } from '../../../shared/lib/countdown.ts';
import { playWith } from '../../games/lib/play-with.ts';
import { useCatalogue } from '../../games/stores/catalogue.store.ts';
import { useDevice } from '../../../shared/stores/device.store.ts';
import { useLobby } from '../../games/stores/lobby.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay, type OverlayEntry } from '../../../shared/stores/overlay.store.ts';
import { useParty } from '../stores/party.store.ts';
import { usePeople } from '../stores/people.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import { INVITE_MS } from '../../../../../backend/src/contract.ts';
import GameIcon from '../../games/components/game-icon.component.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import Button from '../../../shared/ui/button.component.ts';

type Drawable = Invitation & { game: GameId };

const TOASTS = '[role="region"][data-placement]:not([data-party-invites])';

const sheeted = (entries: OverlayEntry[], phone: boolean) =>
    entries.some((entry) => entry.phase !== 'closing' && (entry.kind === 'sheet' || (entry.kind === 'auto' && phone)));

export default function PartyInvite()
{
    return componentScope(() =>
    {
        const party = useParty();
        const people = usePeople();
        const locale = useLocale();
        const device = useDevice();
        const lobby = useLobby();
        const toasts = useToasts();
        const overlay = useOverlay();
        const catalogue = useCatalogue();

        let region: HTMLElement | null = null;

        const drawable = (invite: Invitation): invite is Drawable => catalogue.games.some((game) => game.id === invite.game);
        const invites = createMemo(() => party.invites().filter(drawable));
        const waiting = createMemo(() => invites().length > 0);
        const raised = createMemo(() => toasts.lifted() || sheeted(overlay.items(), device.posture() === 'phone'));
        const top = createMemo(() => raised() || lobby.openId() !== '');
        const crowded = createMemo(() => waiting() && raised() === top());
        const shown = createMemo(() =>
        {
            const invitesNow = invites();
            return top() ? invitesNow.slice(0, 1) : invitesNow;
        });
        const others = createMemo(() => invites().length - shown().length);
        const counted = createMemo(() => others() > 0);
        const clear = () =>
        {
            const theirs = document.querySelector<HTMLElement>(TOASTS);
            const room = crowded() && region !== null ? region.offsetHeight : 0;

            if (room === 0)
            {
                theirs?.style.removeProperty('translate');
            }
            else
            {
                theirs?.style.setProperty('translate', `0 ${ top() ? room : -room }px`);
            }
        };

        const accept = (partyId: string, from: string) =>
        {
            void party.accept(partyId).then((teamed) =>
            {
                if (teamed)
                {
                    playWith(from, true);
                }
            });
        };
        createEffect(() => {
            void crowded();
            void top();
            clear();
        });
        onMount(() => {
            const watch = typeof ResizeObserver === 'undefined' || region === null ? null : new ResizeObserver(clear);

            if (region !== null)
            {
                watch?.observe(region);
            }

            return () =>
            {
                watch?.disconnect();
                document.querySelector<HTMLElement>(TOASTS)?.style.removeProperty('translate');
            };
        });

        return h('div',
            {
                class: 'group/party fixed inset-x-0 z-(--z-toast) flex max-block-[45dvh] flex-col items-center gap-2 overflow-y-auto overscroll-contain [scrollbar-width:none] px-3 py-1 pointer-events-none data-[placement=bottom]:inset-be-[calc(var(--nav-room)+0.5rem)] data-[placement=bottom]:flex-col-reverse data-[placement=top]:inset-bs-[calc(env(safe-area-inset-top,0px)+0.5rem)] rail:data-[placement=bottom]:inset-be-3 rail:data-[placement=bottom]:items-end rail:data-[placement=bottom]:px-4 sidebar:data-[placement=bottom]:inset-be-3 sidebar:data-[placement=bottom]:items-end sidebar:data-[placement=bottom]:px-4',
                'data-party-invites': true,
                role: 'region',
                'aria-live': 'polite',
                ref: (element: HTMLDivElement) => region = element,
                'data-placement': () => top() ? 'top' : 'bottom',
                'data-posture': () => device.posture(),
                'aria-label': () => locale.t('party.invite.region')
            },
            For({
                get each() { return shown(); },
                key: (invite) => invite.id,
                children: (invite) => h('div',
                    {
                        class: 'pointer-events-auto relative flex inline-full max-inline-[26rem] shrink-0 flex-col gap-3 overflow-hidden rounded-panel border border-line bg-lifted p-3 [box-shadow:var(--shadow-3)] animate-toast-in group-data-[placement=top]/party:flex-row group-data-[placement=top]/party:items-center group-data-[placement=top]/party:gap-2 group-data-[placement=top]/party:p-2',
                        role: 'status',
                        'data-invite': () => invite().id
                    },
                    h('div', { class: 'flex min-w-0 flex-1 items-center gap-3 group-data-[placement=top]/party:gap-2' },
                        h('span', { class: 'flex shrink-0', 'aria-hidden': 'true' },
                            Avatar({
                                get person() { return people.byHandle(invite().from); },
                                size: 'md',
                                class: 'group-data-[placement=top]/party:h-8 group-data-[placement=top]/party:w-8 group-data-[placement=top]/party:text-ui-xs'
                            })
                        ),
                        h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                            h('span', { class: 'flex min-w-0 items-center gap-1.5' },
                                h('span', { class: 'truncate text-ui-base font-semibold text-text', dir: 'auto' },
                                    () =>
                                    {
                                        const inviteNow = invite();
                                        return people.byHandle(inviteNow.from)?.displayName ?? inviteNow.from;
                                    }
                                ),
                                Show({
                                    get when() { return counted(); },
                                    children: () => h('span',
                                        {
                                            class: 'tally inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-accent-fill px-1 text-ui-2xs font-bold leading-none text-accent-ink',
                                            'data-more': true,
                                            'aria-hidden': 'true'
                                        },
                                        ' +',
                                        () => locale.n(others())
                                    )
                                })
                            ),
                            h('span',
                                { class: 'truncate text-ui-sm text-muted group-data-[placement=top]/party:sr-only' },
                                () => locale.t(
                                    'party.invite.asks',
                                    { game: locale.t(catalogue.byId(invite().game).nameKey) }
                                )
                            ),
                            Show({
                                get when() { return counted(); },
                                children: () => h('span', { class: 'sr-only' },
                                    () => locale.plural('party.invite.more', others())
                                )
                            }),
                            h('span',
                                {
                                    class: 'hidden truncate text-ui-sm text-muted group-data-[placement=top]/party:block',
                                    'aria-hidden': 'true'
                                },
                                () => locale.t(catalogue.byId(invite().game).nameKey)
                            )
                        ),
                        GameIcon({
                            get game() { return invite().game; },
                            class: 'h-9 w-9 shrink-0 group-data-[placement=top]/party:hidden'
                        })
                    ),
                    h('div', { class: 'flex shrink-0 items-center gap-2' },
                        Button({
                            variant: 'primary',
                            size: 'sm',
                            class: 'flex-1 whitespace-nowrap group-data-[placement=top]/party:flex-none',
                            get loading() { return party.working(invite().id); },
                            onClick: () =>
                            {
                                const inviteNow = invite();
                                return accept(inviteNow.id, inviteNow.from);
                            },
                            children: () => locale.t('party.teamUp')
                        }),
                        Button({
                            variant: 'ghost',
                            size: 'sm',
                            class: 'flex-1 whitespace-nowrap group-data-[placement=top]/party:flex-none',
                            get disabled() { return party.working(invite().id); },
                            onClick: () => void party.decline(invite().id),
                            children: () => locale.t('party.invite.decline')
                        })
                    ),
                    h('span', { class: 'absolute inset-x-0 inset-be-0 block-[2px] bg-line/60', 'aria-hidden': 'true' },
                        h('span',
                            {
                                class: 'block block-full origin-left rtl:origin-right bg-accent [animation:toast-bar_var(--left)_linear_forwards]',
                                'data-clock': true,
                                style: () => untrack(() => countdown(party.remaining(invite().remainingMs), INVITE_MS))
                            }
                        )
                    )
                )
            })
        );
    });
}
