import { useNavigate, createMemo, onMount, Show, h, For, componentScope } from 'azerothjs';

import type { Message, MessageLock } from '../data/chat.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useCatalogue } from '../../games/stores/catalogue.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { attachHold } from '../../../shared/lib/hold.ts';
import { boxOf } from '../../../shared/lib/anchor.ts';
import { fitBar, roomBeside } from '../lib/hover-bar.ts';
import { aboutPerson } from '../../social/lib/person-menu.ts';
import { attachSwipeReply } from '../lib/swipe-reply.ts';
import { QUICK_REACTIONS } from '../data/emoji.ts';
import { isEmoji } from '../lib/body.ts';
import { useDevice } from '../../../shared/stores/device.store.ts';
import { useEmojiPop } from '../stores/emoji-pop.store.ts';
import { useSettings } from '../../account/stores/settings.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import { gistOf } from './gist.ts';
import { callMissed, lineSaid } from './line-said.ts';
import AlbumGrid from './album-grid.component.ts';
import FileNote from './file-note.component.ts';
import LazyVoiceNote from './lazy-voice-note.component.ts';
import ReactionRow from './reaction-row.component.ts';
import RichText from './rich-text.component.ts';
import { jumboOf } from '../lib/markdown-dom.ts';
import { STATUS_ICON, STATUS_WORDS } from './status.ts';
import type { MenuPoint } from './actions.ts';
import { LOCKED } from './locked.ts';

const ALARMING: MessageLock[] = ['bad-signature', 'tampered'];

const JOINED = {
    right: { top: 'rounded-tr-md', bottom: 'rounded-br-md', tail: 'rounded-br-[0.3rem]' },
    left: { top: 'rounded-tl-md', bottom: 'rounded-bl-md', tail: 'rounded-bl-[0.3rem]' }
};

export default function MessageBubble(props: {
    message: Message;

    /** An album's photos and videos, in their places, drawn here as one grid; `message` is the first of them. */
    items?: readonly Message[];
    me: string;
    first?: boolean;
    last?: boolean;
    avatar?: boolean;
    onActions?: (message: Message, pick?: boolean) => void;
    onMenu?: (message: Message, at: MenuPoint, anchor: HTMLElement) => void;
    onReply?: (message: Message) => void;
    onReact?: (message: Message, emoji: string) => void;
    onRetry?: (message: Message) => void;
    onDiscard?: (message: Message) => void;
    quoteOf?: (id: string) => Message | undefined;
    onJump?: (id: string) => void;
    replying?: boolean;

    /** The line the thread's search has brought the reader to. */
    found?: boolean;

    /** Its menu is open, and the bar beside it steps aside so that the two do not stand on each other. */
    menued?: boolean;

    /** Calls the other person again: a call's line offers it where the thread can call them. */
    onCall?: () => void;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const catalogue = useCatalogue();
        const toasts = useToasts();
        const people = usePeople();
        const { navigate } = useNavigate();
        const mine = createMemo(() => props.message.from === props.me);
        const first = createMemo(() => props.first !== false);
        const last = createMemo(() => props.last !== false);
        const crowd = createMemo(() => props.avatar === true && !mine());
        const joined = createMemo(() => JOINED[mine() === (locale.dir() === 'rtl') ? 'left' : 'right']);
        const corners = createMemo(() =>
        {
            const joinedNow = joined();
            return [ first() ? '' : joinedNow.top, last() ? joinedNow.tail : joinedNow.bottom ].filter(Boolean).join(' ');
        });
        const time = createMemo(() => locale.date(props.message.at, { hour: 'numeric', minute: '2-digit' }));
        /** The time, and that whoever wrote the line has changed it since. */
        const stamp = createMemo(() =>
        {
            const timeNow = time();
            return props.message.edited === undefined ? timeNow : `${ locale.t('chat.edited') } ${ timeNow }`;
        });
        const worded = createMemo(() => props.message.kind === 'text');
        const voiced = createMemo(() => props.message.kind === 'voice' && props.message.voice !== undefined);
        const filed = createMemo(() => props.message.kind === 'file' && props.message.file !== undefined);
        const grouped = createMemo(() => filed() && (props.items?.length ?? 0) > 1);
        /** The words under a photo, a video or a file, when its sender wrote any. */
        const captioned = createMemo(() => filed() && props.message.text.trim() !== '');
        /**
         * `auto` reads the words, and passes over a file, which is drawn in the page's direction: its
         * size, its kind and an album's Download all are the page's, and read first they turned an album
         * round once it was fetched. A file with no words has nothing for `auto` to read.
         */
        const direction = createMemo(() => voiced() ? 'ltr' : (filed() && !captioned() ? locale.dir() : 'auto'));
        const typed = createMemo(() => worded() || props.message.kind === 'voice' || props.message.kind === 'file');
        const noted = createMemo(() => props.message.kind === 'system');
        /** A call's line, pressed to call again. */
        const calling = createMemo(() => noted() && props.onCall !== undefined && props.message.line?.key === 'chat.line.call');
        const missed = createMemo(() => props.message.line !== undefined && callMissed(props.message.line, props.me));
        const scored = createMemo(() => props.message.kind === 'result');
        const invited = createMemo(() => props.message.kind === 'invite');
        const answering = createMemo(() => props.message.reply !== undefined);
        let row: HTMLElement | null = null;

        let cue: HTMLElement | null = null;

        let toolbar: HTMLElement | null = null;

        let unhold: (() => void) | null = null;

        let unswipe: (() => void) | null = null;

        const holds = (element: HTMLElement) =>
        {
            unhold?.();
            unhold = props.onActions === undefined ? null : attachHold(element, () =>
            {
                if (props.message.outgoing === undefined)
                {
                    props.onActions?.(props.message);
                }
            });
        };

        const device = useDevice();

        const pop = useEmojiPop();

        const settings = useSettings();
        const quick = createMemo(() => [...new Set([...(Array.isArray(settings.settings().recentEmoji) ? settings.settings().recentEmoji : []).filter(isEmoji), ...QUICK_REACTIONS])].slice(0, 3));
        const pickFor = (anchor: HTMLElement | null) =>
        {
            if (device.coarse() || anchor === null)
            {
                props.onActions?.(props.message, true);
                return;
            }

            pop.toggle({ anchor, pick: (emoji) => props.onReact?.(props.message, emoji), side: 'top', align: mine() ? 'end' : 'start', keep: false });
        };

        /**
         * Lays the hover bar beside its line, measured each time it is about to show. A line too wide to
         * leave the whole bar room beside it gets less of the bar: the quick reactions go first, then the
         * picker, then Reply, and More always stays, as does every part that holds the keyboard. Until
         * it is first laid the bar rests just inside the foot of its line, so wherever it is laid the
         * thread can scroll no further than before: a bar hanging below the newest line made the
         * thread's reach shrink at the first hover, and the browser's clamp of that scroll closed a menu
         * opened on the line. And until then it is neither shown nor pressable (`data-laid`), because a
         * row can be hovered with nothing having laid its bar: Firefox counts a line drawn under a
         * pointer that has not moved since the page loaded as hovered and says the pointer entered only
         * at its next move, and a line's bar is drawn once the server has the line, under a pointer that
         * may already be in its row. Shown there, the bar lay over the start of its line, a voice
         * message's play button with it, and took the press.
         */
        const fit = () =>
        {
            const bar = toolbar;
            const column = bar?.parentElement ?? null;

            if (bar === null || column === null || row === null)
            {
                return;
            }

            const room = roomBeside(boxOf(row), boxOf(column));
            const parts = [...bar.querySelectorAll<HTMLElement>(':scope > *')].slice(0, -1);

            for (const part of parts)
            {
                part.style.display = '';
            }

            for (const part of parts)
            {
                if (bar.offsetWidth <= room || part.contains(document.activeElement))
                {
                    break;
                }

                part.style.display = 'none';
            }

            const place = fitBar(boxOf(row), boxOf(column), { width: bar.offsetWidth, height: bar.offsetHeight });

            bar.style.left = `${ Math.round(place.x) }px`;
            bar.style.top = `${ Math.round(place.y) }px`;
            bar.style.bottom = 'auto';
            bar.setAttribute('data-laid', '');
        };

        /** The first move inside a row lays a bar that no entering has laid, and the moves after it measure nothing. */
        const layUnlaid = () =>
        {
            if (toolbar !== null && !toolbar.hasAttribute('data-laid'))
            {
                fit();
            }
        };

        /** A right click opens the line's menu at the pointer, except on a link or a selection, which the browser's own menu serves. */
        const menu = (event: MouseEvent) =>
        {
            if (props.onMenu === undefined || !typed() || locked() !== null || !settled() || device.coarse() || row === null)
            {
                return;
            }

            const link = event.target instanceof Element ? event.target.closest('a') : null;
            const chosen = window.getSelection();

            if (link !== null || (chosen !== null && !chosen.isCollapsed && row.contains(chosen.anchorNode)))
            {
                return;
            }

            event.preventDefault();
            props.onMenu(props.message, { x: event.clientX, y: event.clientY }, row);
        };
        onMount(() => {
            if (row !== null && props.onReply !== undefined)
            {
                unswipe = attachSwipeReply(row, cue, () => locale.dir() === 'rtl', () =>
                {
                    if (props.message.outgoing === undefined)
                    {
                        props.onReply?.(props.message);
                    }
                });
            }

            return () =>
            {
                unhold?.();
                unswipe?.();
            };
        });
        const person = createMemo(() => people.byHandle(props.message.from) ?? null);
        const firstName = createMemo(() =>
        {
            const personNow = person();
            return personNow === null ? props.message.from : personNow.displayName.split(' ')[0];
        });
        const nameOf = (handle: string) =>
        {
            const person = people.byHandle(handle);

            return person === null ? handle : locale.text(person.displayName);
        };
        const said = createMemo(() => (() =>
        {
            const line = props.message.line;
            if (line === undefined)
            {
                return locale.text(props.message.text);
            }
            return lineSaid(line, props.me, nameOf, locale);
        })());
        const winners = createMemo(() => props.message.ref?.winners ?? []);
        const others = createMemo(() => winners().filter((handle) => handle !== props.me).map(nameOf));
        const won = createMemo(() => scored() && winners().length > 0);
        const drew = createMemo(() => scored() && props.message.line?.key === 'chat.line.result.draw');
        const locked = createMemo(() => props.message.locked ?? null);
        const relayed = createMemo(() => props.message.forwarded === true && locked() === null);
        const quoted = createMemo(() => props.message.reply === undefined ? undefined : props.quoteOf?.(props.message.reply));
        const quoteName = createMemo(() => ((): string =>
        {
            if (quoted() === undefined || quoted()!.kind === 'deleted')
            {
                return '';
            }

            return quoted()!.from === props.me ? locale.t('common.you') : nameOf(quoted()!.from);
        })());
        const quoteText = createMemo(() => (() =>
        {
            if (quoted() === undefined)
            {
                return locale.t('chat.quoteMissing');
            }

            if (quoted()!.kind === 'deleted')
            {
                return locale.t('chat.quoteDeleted');
            }

            return quoted()!.locked === undefined ? gistOf(quoted()!, locale) : locale.t(LOCKED[quoted()!.locked!]);
        })());
        const reactions = createMemo(() => props.message.reactions ?? []);
        const reacted = createMemo(() => reactions().length > 0 && props.onReact !== undefined);
        const jumbo = createMemo(() => worded() && props.message.reply === undefined && props.message.forwarded !== true && jumboOf(said()));
        const alarming = createMemo(() =>
        {
            const lockedNow = locked();
            return lockedNow !== null && ALARMING.includes(lockedNow);
        });
        const ticked = createMemo(() => mine() && typed() && locked() === null);
        const seen = createMemo(() => props.message.read === true);
        const settled = createMemo(() => props.message.outgoing === undefined);
        const failed = createMemo(() => props.message.outgoing === 'failed');
        const status = createMemo(() => props.message.outgoing ?? (seen() ? 'read' : 'sent'));
        const game = createMemo(() => props.message.ref?.game === undefined ? null : catalogue.byId(props.message.ref.game));
        const headline = createMemo(() => (() =>
        {
            const played = game() === null ? '' : locale.t(game()!.nameKey);

            if (others().length === winners().length)
            {
                return locale.plural('chat.result.title', others().length, { winners: locale.list(others()), game: played });
            }

            return others().length === 0
                ? locale.t('chat.result.you', { game: played })
                : locale.t('chat.result.youAnd', { others: locale.list(others()), game: played });
        })());
        const sitDown = () =>
        {
            if (game() === null)
            {
                return;
            }
            const tableId = props.message.ref?.tableId;
            if (tableId === undefined)
            {
                toasts.show({ kind: 'info', text: locale.t('chat.invite.closed') });
                return;
            }
            navigate(`/app/play/${ tableId }`);
        };

        return Show({
            get when() { return typed(); },
            fallback: () => Show({
                get when() { return noted(); },
                fallback: () => h('div',
                    {
                        class: () => [
                            'flex w-full max-w-[22rem] flex-col gap-3 rounded-panel border p-3',
                            won() ? 'border-win/40 bg-win/5' : (drew() ? 'border-gold/40 bg-gold/5' : (scored() ? 'border-line bg-field' : 'border-accent/40 bg-accent/5')),
                            mine() ? 'ms-auto' : ''
                        ].filter(Boolean).join(' ')
                    },
                    h('div', { class: 'flex items-center gap-2.5' },
                        h('span',
                            {
                                class: () => [
                                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                                    won()
                                        ? 'bg-win/20 text-win'
                                        : drew()
                                            ? 'bg-gold/20 text-gold'
                                            : scored() ? 'bg-raised text-muted' : 'bg-accent/20 text-accent'
                                ].join(' ')
                            },
                            Icon({
                                get name() { return won() ? 'trophy' : drew() ? 'equal' : scored() ? 'clock' : 'seat'; },
                                get size() { return 18; }
                            })
                        ),
                        h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                            h('span', { class: 'truncate text-ui-base font-semibold text-text' },
                                () =>
                                {
                                    const gameNow = game();
                                    return won()
                                        ? headline()
                                        : scored()
                                            ? gameNow === null ? '' : locale.t(gameNow.nameKey)
                                            : locale.t(
                                                mine() ? 'chat.invite.titleMine' : 'chat.invite.title',
                                                {
                                                    name: firstName(),
                                                    game: gameNow === null ? '' : locale.t(gameNow.nameKey)
                                                }
                                            );
                                }
                            ),
                            h('span', { class: 'truncate text-ui-xs text-muted' }, () => said())
                        )
                    ),
                    Show({
                        get when() { return invited(); },
                        children: () => Button({
                            variant: 'primary',
                            size: 'sm',
                            block: true,
                            leading: 'seat',
                            get onClick() { return sitDown; },
                            children: () => locale.t('chat.invite.join')
                        })
                    })
                ),
                children: () => Show({
                    get when() { return calling(); },
                    fallback: () => h('p',
                        {
                            class: 'mx-auto max-w-[26rem] rounded-full bg-raised/60 px-3 py-1 text-center text-ui-xs text-muted'
                        },
                        () => said()
                    ),
                    children: () => h('button',
                        {
                            type: 'button',
                            class: 'mx-auto flex max-w-[26rem] items-center gap-1.5 rounded-full bg-raised/60 px-3 py-1 text-ui-xs text-muted transition-colors hover:bg-raised hover:text-text coarse:min-h-11',
                            'data-call-again': true,
                            'aria-label': () => locale.t('chat.call.again', { line: said() }),
                            onClick: () => props.onCall?.()
                        },
                        Icon({
                            get name() { return missed() ? 'call-missed' : 'call'; },
                            get size() { return 14; },
                            get class() { return missed() ? 'shrink-0 text-danger' : 'shrink-0 text-accent'; }
                        }),
                        h('span', {}, () => said())
                    )
                })
            }),
            children: () => h('div',
                {
                    ref: (element: HTMLDivElement) => row = element,
                    class: () => [ 'group/row relative flex w-full touch-pan-y items-end gap-2', mine() ? 'flex-row-reverse' : '' ].filter(Boolean).join(' '),
                    'data-message': props.message.id,
                    onContextmenu: menu,
                    onPointerenter: fit,
                    onPointermove: layUnlaid,
                    onFocusin: fit
                },
                Show({
                    get when() { return props.onReply !== undefined; },
                    children: () => h('span',
                        {
                            class: 'pointer-events-none absolute end-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-raised text-accent opacity-0',
                            'aria-hidden': 'true',
                            ref: (element: HTMLSpanElement) => cue = element
                        },
                        Icon({ name: 'reply', get size() { return 16; }, class: 'icon-flip' })
                    )
                }),
                Show({
                    get when() { return crowd(); },
                    children: () => h('span', { class: 'flex w-8 shrink-0 self-end' },
                        Show({
                            get when() { return last(); },
                            children: () => h('button',
                                {
                                    type: 'button',
                                    'data-inline': true,
                                    class: 'shrink-0 cursor-pointer rounded-full',
                                    'aria-haspopup': 'dialog',
                                    'aria-label': () =>
                                    {
                                        const personNow = person();
                                        return locale.t(
                                            'actions.about',
                                            {
                                                name: personNow === null
                                                    ? props.message.from
                                                    : locale.text(personNow.displayName)
                                            }
                                        );
                                    },
                                    onClick: () => aboutPerson(props.message.from)
                                },
                                Avatar({ get person() { return person(); }, size: 'sm' })
                            )
                        })
                    )
                }),
                h('div',
                    {
                        class: () => [
                            'relative flex min-w-0 max-w-[min(36rem,80%)] flex-col pointer-fine:max-w-[min(36rem,80%,calc(100%_-_5.5rem))]',
                            mine() ? 'items-end' : 'items-start'
                        ].join(' ')
                    },
                    Show({
                        get when() { return crowd() && first(); },
                        children: () => h('span',
                            {
                                class: 'mb-1 px-3 text-ui-2xs font-semibold',
                                dir: 'auto',
                                style: () => `color: hsl(${ person()?.hue ?? 210 } 72% 72%)`
                            },
                            () => firstName()
                        )
                    }),
                    Show({
                        get when() { return relayed(); },
                        children: () => h('span', { class: 'mb-0.5 flex items-center gap-1 px-3 text-ui-2xs font-medium text-muted' },
                            Icon({ name: 'forward', get size() { return 12; }, class: 'icon-flip' }),
                            () => locale.t('chat.forwarded')
                        )
                    }),
                    Show({
                        get when() { return locked() === null; },
                        fallback: () => h('span',
                            {
                                class: () => [
                                    'flex items-start gap-2 rounded-tile border border-dashed px-3 py-2 text-ui-sm',
                                    alarming()
                                        ? 'border-danger/50 bg-danger/10 text-danger'
                                        : 'border-line bg-field text-muted'
                                ].join(' '),
                                role: () => alarming() ? 'alert' : undefined
                            },
                            Icon({
                                get name() { return alarming() ? 'alert' : 'lock'; },
                                get size() { return 15; },
                                class: 'mt-0.5 shrink-0'
                            }),
                            h('span', {}, () => locale.t(LOCKED[locked() ?? 'no-key']))
                        ),
                        children: () => h('span',
                            {
                                ref: holds,
                                dir: () => direction(),
                                'data-found': () => props.found === true ? '' : undefined,
                                class: () => [
                                        'bubble relative flex max-w-full flex-col rounded-[1.125rem] px-3 pb-1.5 pt-1.5 text-ui-base leading-snug transition-shadow duration-150',
                                        props.replying === true ? 'ring-2 ring-accent ring-offset-2 ring-offset-void' : (props.found === true ? 'ring-2 ring-gold ring-offset-2 ring-offset-void' : ''),
                                        props.onActions === undefined ? '' : 'holdable',
                                        jumbo() ? 'bg-transparent text-text' : (mine() ? 'bg-accent-fill text-accent-ink' : 'border border-line bg-field text-text'),
                                        corners()
                                    ].filter(Boolean).join(' ')
                            },
                            Show({
                                get when() { return answering(); },
                                children: () => h('button',
                                    {
                                        type: 'button',
                                        class: () => [
                                            'mb-1 flex min-w-0 max-w-full cursor-pointer flex-col items-start gap-0.5 rounded-tile border-s-[3px] px-2 py-1 text-start transition-colors',
                                            mine()
                                                ? 'border-accent-ink/60 bg-black/15 hover:bg-black/25'
                                                : 'border-accent bg-raised/70 hover:bg-raised'
                                        ].join(' '),
                                        'aria-label': () => locale.t('chat.jumpToQuote'),
                                        onClick: () => props.onJump?.(props.message.reply ?? '')
                                    },
                                    Show({
                                        get when() { return quoteName() !== ''; },
                                        children: () => h('span',
                                            {
                                                dir: 'auto',
                                                class: () => [
                                                    'max-w-full truncate text-ui-2xs font-semibold',
                                                    mine() ? 'text-accent-ink' : 'text-accent'
                                                ].join(' ')
                                            },
                                            () => quoteName()
                                        )
                                    }),
                                    h('span',
                                        {
                                            dir: 'auto',
                                            class: () => [
                                                'line-clamp-2 max-w-full text-ui-xs',
                                                mine() ? 'text-accent-ink/90' : 'text-muted'
                                            ].join(' ')
                                        },
                                        () => quoteText()
                                    )
                                )
                            }),
                            Show({
                                get when() { return voiced(); },
                                fallback: () => Show({
                                    get when() { return filed(); },
                                    fallback: () => RichText({
                                        get text() { return said(); },
                                        get mine() { return mine(); },
                                        get reserve() { return stamp(); },
                                        get trail() { return ticked(); }
                                    }),
                                    children: () => [
                                        Show({
                                            get when() { return grouped(); },
                                            fallback: () => FileNote({
                                                get message() { return props.message; },
                                                get mine() { return mine(); },
                                                get reserve() { return captioned() ? '' : stamp(); },
                                                get trail() { return ticked(); }
                                            }),
                                            children: () => AlbumGrid({
                                                get items() { return props.items ?? []; },
                                                get mine() { return mine(); },
                                                get reserve() { return captioned() ? '' : stamp(); },
                                                get trail() { return ticked(); }
                                            })
                                        }),
                                        Show({
                                            get when() { return captioned(); },
                                            children: () => RichText({
                                                get text() { return said(); },
                                                get mine() { return mine(); },
                                                get reserve() { return stamp(); },
                                                get trail() { return ticked(); },
                                                class: 'mt-1'
                                            })
                                        })
                                    ]
                                }),
                                children: () => LazyVoiceNote({
                                    get message() { return props.message; },
                                    get mine() { return mine(); },
                                    get reserve() { return stamp(); },
                                    get trail() { return ticked(); }
                                })
                            }),
                            h('time',
                                {
                                    class: () => [
                                        'absolute bottom-1 end-3 text-ui-2xs leading-none',
                                        mine() && !jumbo() ? 'text-accent-ink/90' : 'text-faint'
                                    ].join(' '),
                                    datetime: () => new Date(props.message.at).toISOString()
                                },
                                h('span', { class: 'inline-flex items-center gap-0.5', dir: () => locale.dir() },
                                    () => stamp(),
                                    Show({
                                        get when() { return ticked(); },
                                        children: () => h('span',
                                            {
                                                class: () => seen()
                                                    ? jumbo() ? 'flex text-accent' : 'flex text-accent-ink'
                                                    : 'flex',
                                                'data-status': () => status()
                                            },
                                            Icon({
                                                get name() { return STATUS_ICON[status()]; },
                                                get size() { return 14; }
                                            }),
                                            h('span', { class: 'sr-only' }, () => locale.t(STATUS_WORDS[status()]))
                                        )
                                    })
                                )
                            )
                        )
                    }),
                    Show({
                        get when()
                        {
                            return props.onActions !== undefined && locked() === null && settled() && !device.coarse();
                        },
                        children: () => h('div',
                            {
                                ref: (element: HTMLDivElement) => toolbar = element,
                                class: () => [
                                        'pointer-events-none absolute bottom-1 left-0 z-10 hidden w-max items-center gap-0.5 rounded-full border border-line-strong bg-lifted shadow-lg shadow-black/30 opacity-0 transition-opacity duration-150 data-laid:group-hover/row:pointer-events-auto data-laid:group-hover/row:opacity-100 focus-within:pointer-events-auto focus-within:opacity-100 pointer-fine:flex motion-reduce:transition-none',
                                        pop.current()?.anchor === toolbar && toolbar !== null ? 'pointer-events-auto opacity-100' : '',
                                        props.menued === true ? 'invisible' : ''
                                    ].filter(Boolean).join(' ')
                            },
                            Show({
                                get when() { return props.onReact !== undefined; },
                                children: () => h('span', { class: 'hidden items-center gap-0.5 @min-[32rem]/thread:flex' },
                                    For({
                                        get each() { return quick(); },
                                        key: (emoji) => emoji,
                                        children: (emoji) => h('button',
                                            {
                                                type: 'button',
                                                class: 'flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-ui-lg transition-transform duration-150 hover:scale-115 hover:bg-raised motion-reduce:transition-none motion-reduce:hover:scale-100',
                                                'aria-label': () => locale.t('chat.reactWith', { emoji: emoji() }),
                                                onClick: () => props.onReact?.(props.message, emoji())
                                            },
                                            () => emoji()
                                        )
                                    }),
                                    h('span', { class: 'mx-0.5 h-5 w-px bg-line', 'aria-hidden': 'true' })
                                )
                            }),
                            Show({
                                get when() { return props.onReact !== undefined; },
                                children: () => IconButton({
                                    icon: 'react',
                                    get label() { return locale.t('chat.react'); },
                                    variant: 'ghost',
                                    size: 'sm',
                                    class: 'rounded-full!',
                                    onClick: () => pickFor(toolbar)
                                })
                            }),
                            Show({
                                get when() { return props.onReply !== undefined; },
                                children: () => IconButton({
                                    icon: 'reply',
                                    get label() { return locale.t('chat.reply'); },
                                    variant: 'ghost',
                                    size: 'sm',
                                    flip: true,
                                    class: 'rounded-full!',
                                    onClick: () => props.onReply?.(props.message)
                                })
                            }),
                            IconButton({
                                icon: 'more',
                                get label() { return locale.t('chat.more'); },
                                variant: 'ghost',
                                size: 'sm',
                                class: 'rounded-full!',
                                onClick: () => props.onActions?.(props.message)
                            })
                        )
                    }),
                    Show({
                        get when() { return failed(); },
                        children: () => h('span',
                            {
                                class: 'mt-1 flex flex-wrap items-center justify-end gap-x-2 text-ui-xs text-danger',
                                role: 'status'
                            },
                            Icon({ name: 'alert', get size() { return 14; }, class: 'shrink-0' }),
                            () => locale.t('chat.unsent'),
                            h('button',
                                {
                                    type: 'button',
                                    class: 'cursor-pointer font-semibold hover:underline coarse:min-h-11 coarse:px-1.5',
                                    onClick: () => props.onRetry?.(props.message)
                                },
                                () => locale.t('common.retry')
                            ),
                            h('button',
                                {
                                    type: 'button',
                                    class: 'cursor-pointer font-semibold text-muted hover:underline coarse:min-h-11 coarse:px-1.5',
                                    onClick: () => props.onDiscard?.(props.message)
                                },
                                () => locale.t('chat.delete')
                            )
                        )
                    }),
                    Show({
                        get when() { return reacted(); },
                        children: () => ReactionRow({
                            get reactions() { return reactions(); },
                            get me() { return props.me; },
                            get end() { return mine(); },
                            onToggle: (emoji) => props.onReact?.(props.message, emoji),
                            onAdd: (anchor) => pickFor(anchor)
                        })
                    })
                )
            )
        });
    });
}
