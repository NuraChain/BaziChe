import type { GameId } from '../../../shared/data/games.ts';
import { batch, Link, onCleanup, untrack, useHead, useNavigate, useParams, useRoute, createSignal, createMemo, createEffect, onMount, h, Show, Switch, For, Match, componentScope } from 'azerothjs';

import Page from '../../../shared/ui/page.component.ts';
import { gameNameOf, groupNameOf, othersOf, sealSentenceOf, titleOf } from '../components/chat-title.ts';
import { seenOf } from '../components/chat-time.ts';
import { searchedWords, searchLines } from '../components/search-lines.ts';
import ThreadSearch from '../components/thread-search.component.ts';
import PinBar from '../components/pin-bar.component.ts';
import LazyVoiceChatHead from '../../calls/components/lazy-voice-chat-head.component.ts';
import { mayIn, mayOn } from '../../../../../backend/src/contract.ts';
import { openGallery } from '../lib/gallery.ts';
import { mutedWordsOf } from '../../groups/lib/group-mute.ts';
import { sendBlockOf } from '../../../shared/crypto/seal-state.ts';
import { attachStick, centreOn, isNearBottom } from '../../../shared/lib/stick.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import { haptic } from '../../../shared/lib/haptics.ts';
import { threadRows } from '../lib/thread.ts';
import ChatPane from '../components/chat-pane.component.ts';
import Composer from '../components/composer.component.ts';
import DayDivider from '../components/day-divider.component.ts';
import MessageBubble from '../components/message-bubble.component.ts';
import SealNotice from '../components/seal-notice.component.ts';
import QuietNote from '../components/quiet-note.component.ts';
import GroupCrest from '../../groups/components/group-crest.component.ts';
import OpenHereSheet from '../../games/components/open-here-sheet.component.ts';
import PersonActions from '../../social/components/person-actions.component.ts';
import ConfirmSheet from '../../../shared/ui/confirm-sheet.component.ts';
import ForwardSheet from '../components/forward-sheet.component.ts';
import MessageMenu from '../components/message-menu.component.ts';
import { deleteAsked, type LineHandlers, type MenuPoint } from '../components/actions.ts';
import type { Message } from '../data/chat.ts';
import { gistOf } from '../components/gist.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { placeCall } from '../../calls/lib/place-call.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import AvatarGroup from '../../../shared/ui/avatar-group.component.ts';
import Badge from '../../../shared/ui/badge.component.ts';
import Tooltip from '../../../shared/ui/tooltip.component.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import EmptyState from '../../../shared/ui/empty-state.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import LoadMore from '../../../shared/ui/load-more.component.ts';
import { CHAT_WELL } from '../../../shared/ui/variants.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useCatalogue } from '../../games/stores/catalogue.store.ts';
import { useChat } from '../stores/chat.store.ts';
import { useGroups } from '../../groups/stores/groups.store.ts';
import { useDevice } from '../../../shared/stores/device.store.ts';
import { useDevices } from '../../account/stores/devices.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { usePresence } from '../../social/stores/presence.store.ts';
import { useRealtime } from '../../../shared/api/realtime.store.ts';
import { useSeal } from '../../wallet/stores/seal.store.ts';
import { leave, useShell } from '../../../shared/stores/shell.store.ts';
import { useSocial } from '../../social/stores/social.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';

const CHATS = '/app/chats';

const MINUTE_MS = 60_000;

/** How many lines a thread reads back to reach its first unread one before it opens on what it has. */
const REACH_BACK = 200;

/** How far below the thread's top its first unread line is put: clear of the day's pill that floats there. */
const UNREAD_AT = 56;

export default function ChatPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const social = useSocial();
        const chat = useChat();
        const people = usePeople();
        const groups = useGroups();
        const presence = usePresence();
        const live = useRealtime();
        const catalogue = useCatalogue();

        const gameName = (game: GameId) => locale.t(catalogue.byId(game).nameKey);
        const overlay = useOverlay();
        const shell = useShell();
        const toasts = useToasts();

        onCleanup(toasts.lift());

        const device = useDevice();
        const params = useParams();
        const route = useRoute();

        let list: HTMLElement | null = null;

        let unstick: (() => void) | null = null;

        let placing = false;

        let captured = false;

        let asked = -1;
        const [listed, setListed] = createSignal(false);
        const [placed, setPlaced] = createSignal(false);
        const [waiting, setWaiting] = createSignal(0);
        /** What "last seen" is said against, moved on once a minute. */
        const [minute, setMinute] = createSignal(runtime().clock.now());
        /** The thread's own search: whether it is open, what is typed, and which line found is shown, the newest being 0. */
        const [searching, setSearching] = createSignal(false);
        const [sought, setSought] = createSignal('');
        const [at, setAt] = createSignal(0);
        /** The line the search last brought on screen, so a line arriving meanwhile does not bring it again. */
        let shownFor = '';

        /** Which pinned line the bar shows, the newest being 0. */
        const [pinAt, setPinAt] = createSignal(0);
        /** A pin pressed in the bar until its line is on screen: a new one at each press, so one pin pressed twice is gone to twice. */
        const [pinGoing, setPinGoing] = createSignal(null as { id: string } | null);
        let pinBrought: { id: string } | null = null;

        let finder: HTMLElement | null = null;

        let opener: HTMLElement | null = null;

        /** Each line's words as the search reads them, kept while the words are the same: folding a long thread at every key is the cost this saves. */
        const words = new Map<string, { text: string; value: string }>();

        const wordsOf = (message: Message) =>
        {
            const held = words.get(message.id);

            if (held !== undefined && held.text === message.text)
            {
                return held.value;
            }

            const value = searchedWords(message);

            words.set(message.id, { text: message.text, value });

            return value;
        };

        /** Takes the scroller as it is drawn, which on a link opened cold is after the page mounted. */
        /**
         * The header and the composer float over the thread as the island does, so the thread is told
         * how tall each is (`--chat-head`, `--chat-foot` on their column) and keeps that much room at
         * its ends: the first and the last line can always be scrolled clear of them.
         */
        const room = (name: string) => (element: HTMLElement) =>
        {
            const write = () => element.parentElement?.style.setProperty(name, `${ element.offsetHeight }px`);

            write();
            if (typeof ResizeObserver !== 'undefined')
            {
                new ResizeObserver(write).observe(element);
            }
        };

        const hold = (element: HTMLElement) =>
        {
            unstick?.();
            list = element;

            const keep = () => remember(element);
            const off = attachStick(element, (value) => setNear.set(value));

            element.addEventListener('scroll', keep, { passive: true });
            unstick = () =>
            {
                off();
                element.removeEventListener('scroll', keep);
            };
            setListed.set(true);
        };

        /**
         * Keeps where the reader is in this thread once it has been placed: how far above its end, or
         * nothing at its end. Kept as they scroll rather than when the page goes, so whatever the page
         * holds while it is torn down never decides it.
         */
        const remember = (element: HTMLElement) =>
        {
            if (!untrack(() => placed()))
            {
                return;
            }

            chat.keepPlace(id, isNearBottom(element) ? null : element.scrollHeight - element.scrollTop);
        };
        const [near, setNear] = createSignal(true);
        const [looking, setLooking] = createSignal(typeof document === 'undefined' || document.visibilityState !== 'hidden');
        /**
         * The conversation this page was built for, and never the address after it. The router builds a
         * page for each conversation; one that followed the address turned "not found" while it was
         * being left, and drew its thread again when the reader came straight back to it.
         */
        const id = untrack(() => params().id ?? '');
        const conversation = createMemo(() => chat.conversation(id) ?? null);
        const quiet = createMemo(() => conversation()?.quiet === true);
        const here = createMemo(() => conversation() !== null);
        const missing = createMemo(() => conversation() === null && !chat.listLoading() && chat.conversations().length > 0);
        const me = createMemo(() => chat.me());
        const others = createMemo(() =>
        {
            const conversationNow = conversation();
            return conversationNow === null ? [] : othersOf(conversationNow, me(), people.byHandle);
        });
        const group = createMemo(() =>
        {
            const conversationNow = conversation();
            return conversationNow?.groupId === undefined || conversationNow?.groupId === null
                ? null
                : groups.byId(conversationNow.groupId) ?? null;
        });
        /** When a mute on the reader ends, on this device's clock: none while there is no mute, or one that lasts until it is lifted. */
        const muteEnds = createMemo(() =>
        {
            const groupNow = group();
            return groupNow?.muted?.until === undefined ? null : live.toLocal(Date.parse(groupNow.muted.until));
        });
        /** The moment a mute was last weighed against, moved on as it runs out, because nothing rings when it does. */
        const [weighed, setWeighed] = createSignal(runtime().clock.now());
        const silenced = createMemo(() =>
        {
            const muteEndsNow = muteEnds();
            return group()?.muted !== undefined && (muteEndsNow === null || muteEndsNow > weighed());
        });
        const standing = createMemo(() =>
        {
            const groupNow = group();
            return groupNow?.role === undefined
                ? null
                : { role: groupNow.role, rights: groupNow.rights ?? [], muted: silenced() };
        });
        /** The reader is in the room's group and may not write in it: muted, or the members keep to reading. */
        const closed = createMemo(() =>
        {
            const groupNow = group();
            const standingNow = standing();
            return groupNow !== null && standingNow !== null && !mayIn(standingNow, groupNow.switches, 'send');
        });
        const shutWords = createMemo(() =>
        {
            const groupNow = group();
            return groupNow?.muted !== undefined && silenced()
                ? mutedWordsOf(locale, groupNow.muted)
                : locale.t('group.refused.group-quiet');
        });
        /** What is said when the reader reaches for a photo, a video, a file or a voice message the group keeps to its staff. */
        const mediaWords = createMemo(() => { const groupNow = group(); const standingNow = standing(); return groupNow !== null && standingNow !== null && !closed() && !mayIn(standingNow, groupNow.switches, 'media')
            ? locale.t('chat.mediaShut')
            : undefined; });
        /** Where the reader may pin: either of the two in a direct chat, whoever the group lets in a group's, nobody at a table. */
        const pinsHere = createMemo(() =>
        {
            const groupNow = group();
            const standingNow = standing();
            return conversation()?.kind === 'direct' || (groupNow !== null && standingNow !== null && mayIn(standingNow, groupNow.switches, 'pin'));
        });
        const pins = createMemo(() => chat.linePins());
        const pinShown = createMemo(() =>
        {
            const pinsNow = pins();
            return pinsNow.length === 0 ? -1 : Math.min(pinAt(), pinsNow.length - 1);
        });
        /** The pin the bar shows, while there is one and the search does not stand in its place. */
        const pinned = createMemo(() =>
        {
            const pinShownNow = pinShown();
            return pinShownNow === -1 || searching() ? null : pins()[pinShownNow];
        });
        let unmute: () => void = () => undefined;
        createEffect(() => {
            const ends = muteEnds();

            untrack(() =>
            {
                unmute();
                unmute = ends === null
                    ? () => undefined
                    : runtime().clock.after(Math.max(0, ends - runtime().clock.now()), () => setWeighed.set(Math.max(runtime().clock.now(), ends)));
            });
        });
        onCleanup(() => unmute());
        const title = createMemo(() => { const conversationNow = conversation(); return conversationNow === null
            ? locale.t(missing() ? 'chat.notFound' : 'common.loading')
            : locale.text(titleOf(conversationNow, me(), people.byHandle, { group: groupNameOf(conversationNow, groups.byId), game: gameNameOf(conversationNow, gameName) })); });
        const seal = useSeal();
        const devices = useDevices();
        const all = createMemo(() => chat.messages());
        const messages = createMemo(() => all().filter((message) => message.kind !== 'deleted'));
        const stop = createMemo(() => sendBlockOf({
            sealability: seal.sealability(),
            readiness: devices.readiness(),
            known: devices.known(),
            pending: seal.loading()
        }));
        const noticed = createMemo(() => !quiet() && !closed() && !seal.loading() && stop() !== null);
        const writable = createMemo(() => !quiet() && !closed());
        const loading = createMemo(() => chat.threadLoading() && messages().length === 0);
        const failed = createMemo(() => chat.threadError() !== null);
        const silent = createMemo(() => messages().length === 0);
        const lost = createMemo(() => failed() && silent());
        const rows = createMemo(() => threadRows(messages()));
        const typing = createMemo(() => chat.typing(id));
        const online = createMemo(() => others().filter((person) => presence.isOnline(person.id)).length);
        const muted = createMemo(() => social.isMuted('conversation', id));
        /** The one other person here, when there is one and the room is not a group's. */
        const peer = createMemo(() =>
        {
            const othersNow = others();
            return group() === null && othersNow.length === 1 ? othersNow[0] : null;
        });
        /** They are not among those here by a snapshot in hand: with no snapshot nobody can be said to have gone. */
        const absent = createMemo(() =>
        {
            const peerNow = peer();
            return peerNow !== null && presence.ready() && !presence.of(peerNow.id).known;
        });
        /** When they were last seen, on this device's clock, whenever the server lets the reader know it. */
        const gone = createMemo(() =>
        {
            const peerNow = peer();
            return absent() && peerNow?.lastSeenAt !== undefined ? live.toLocal(Date.parse(peerNow.lastSeenAt)) : null;
        });
        const subtitle = createMemo(() => ((): string =>
        {
            if (typing().length > 0)
            {
                return locale.t('chats.typing');
            }
            if (group() !== null || others().length > 1)
            {
                return `${ locale.plural('chat.members', others().length + 1) } · ${ locale.plural('chat.online', online()) }`;
            }
            const only = others()[0];
            if (only === undefined)
            {
                return '';
            }
            const state = presence.of(only.id);
            if (!state.known)
            {
                return gone() === null ? `@${ only.handle }` : seenOf(locale, gone()!, minute());
            }
            return locale.t(state.state === 'away' ? 'common.away' : 'common.online');
        })());
        /** Whom to ask the server about again: a name in hand goes stale where "last seen" is concerned. */
        const stale = createMemo(() =>
        {
            const peerNow = peer();
            return absent() && peerNow !== null ? peerNow.handle : '';
        });
        createEffect(() => {
            const handle = stale();

            if (handle !== '')
            {
                untrack(() => void people.look(handle));
            }
        });
        /** What the search found: the lines on screen first, then every other line of this room this browser has opened. */
        const found = createMemo(() => searching() ? searchLines([...messages(), ...chat.archive()], id, sought(), wordsOf) : []);
        const shown = createMemo(() =>
        {
            const foundNow = found();
            return foundNow.length === 0 ? -1 : Math.min(at(), foundNow.length - 1);
        });
        const target = createMemo(() =>
        {
            const shownNow = shown();
            return shownNow === -1 ? '' : found()[shownNow].id;
        });
        const said = createMemo(() => { const shownNow = shown(); return sought().trim() === ''
            ? ''
            : (shownNow === -1 ? locale.t('chat.search.none') : locale.t('chat.search.count', { at: shownNow + 1, count: found().length })); });
        const openSearch = () =>
        {
            if (searching())
            {
                finder?.querySelector<HTMLInputElement>('input')?.focus();
                return;
            }

            setSearching.set(true);
        };

        const closeSearch = () =>
        {
            batch(() =>
            {
                shownFor = '';
                setAt.set(0);
                setSought.set('');
                setSearching.set(false);
            });

            queueMicrotask(() => opener?.querySelector('button')?.focus());
        };

        /**
         * New words start from the newest line again, in one write, or the effect below runs between
         * the two and brings the old words' line on screen. The line already shown is not brought again
         * for a letter more that still finds it.
         */
        const seek = (value: string) =>
        {
            batch(() =>
            {
                setAt.set(0);
                setSought.set(value);
            });
        };

        /** Brings the line found on screen, reading back a page at a time while it is older than what is drawn. */
        createEffect(() => {
            const wanted = target();
            const drawn = messages().some((message) => message.id === wanted);

            if (wanted === '' || wanted === shownFor)
            {
                return;
            }

            if (!drawn)
            {
                untrack(() =>
                {
                    if (chat.hasEarlier() && !chat.earlierLoading())
                    {
                        chat.earlier();
                    }
                });
                return;
            }

            shownFor = wanted;

            requestAnimationFrame(() =>
            {
                const row = list?.querySelector(`[data-message="${ wanted }"]`);

                if (row !== null && row !== undefined)
                {
                    flash(row);
                }
            });
        });
        /** Brings a pin pressed in the bar on screen, reading back a page at a time while it is older than what is drawn. */
        createEffect(() => {
            const press = pinGoing();

            if (press === null || press === pinBrought)
            {
                return;
            }

            if (!messages().some((message) => message.id === press.id))
            {
                untrack(() =>
                {
                    if (chat.earlierLoading())
                    {
                        return;
                    }

                    if (chat.hasEarlier())
                    {
                        chat.earlier();
                        return;
                    }

                    pinBrought = press;
                    toasts.show({ kind: 'info', text: locale.t('chat.pins.gone'), dedupe: 'chat-pin' });
                });
                return;
            }

            pinBrought = press;

            requestAnimationFrame(() =>
            {
                const row = list?.querySelector(`[data-message="${ press.id }"]`);

                if (row !== null && row !== undefined)
                {
                    flash(row);
                }
            });
        });
        useHead({ title: () => title() });
        onMount(() => {
            const release = shell.claimTitle(() => title());
            const look = () => setLooking.set(document.visibilityState !== 'hidden');
            const untick = runtime().clock.every(MINUTE_MS, () => setMinute.set(runtime().clock.now()));

            // A messenger's own search, in place of the browser's: the browser finds only the lines drawn.
            const find = (event: KeyboardEvent) =>
            {
                if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.code === 'KeyF')
                {
                    event.preventDefault();
                    openSearch();
                }
            };

            document.addEventListener('visibilitychange', look);
            document.addEventListener('keydown', find);

            return () =>
            {
                document.removeEventListener('visibilitychange', look);
                document.removeEventListener('keydown', find);
                untick();
                unstick?.();
                release();

                if (untrack(chat.openId) === id)
                {
                    chat.closeThread();
                }
            };
        });
        createEffect(() => {
            const tail = messages()[messages().length - 1]?.id ?? '';
            const typists = typing().length;

            if (list !== null && untrack(() => near()) && (tail !== '' || typists > 0))
            {
                list.scrollTop = list.scrollHeight;
            }
        });
        createEffect(() => {
            if (!captured && conversation() !== null)
            {
                captured = true;
                setWaiting.set(untrack(() => chat.unread(id)));
            }
        });
        /** How many of the lines held are somebody else's, which is what the server counts as unread. */
        const theirs = createMemo(() => messages().filter((message) => message.from !== me()).length);
        /**
         * The first line the reader had not read when the thread opened, counted back from the end the
         * way the server counts what is unread; the first line held when there are fewer than that.
         */
        const firstUnread = createMemo(() => ((): string | null =>
        {
            if (waiting() <= 0)
            {
                return null;
            }

            let count = 0;

            for (let index = messages().length - 1; index >= 0; index -= 1)
            {
                if (messages()[index].from !== me())
                {
                    count += 1;

                    if (count === waiting())
                    {
                        return messages()[index].id;
                    }
                }
            }

            return messages()[0]?.id ?? null;
        })());
        /**
         * Puts the thread where the reader belongs once its lines are drawn: on the first unread line,
         * read back for as far as `REACH_BACK`, or where they left it, or at the end. Nothing is marked
         * read until then.
         */
        createEffect(() => {
            const count = messages().length;
            const short = waiting() > theirs();
            const busy = chat.threadLoading() || chat.earlierLoading();
            const more = chat.hasEarlier();
            const ready = listed();

            if (placing || !ready || list === null || count === 0 || busy)
            {
                return;
            }

            if (short && more && count < REACH_BACK)
            {
                if (asked !== count)
                {
                    asked = count;
                    chat.earlier();
                }
                return;
            }

            placing = true;

            requestAnimationFrame(() =>
            {
                const target = list;

                if (target === null)
                {
                    return;
                }

                const line = target.querySelector<HTMLElement>('[data-unread]');
                const kept = chat.placeOf(id);

                if (line !== null)
                {
                    target.scrollTop += line.getBoundingClientRect().top - target.getBoundingClientRect().top - UNREAD_AT;
                }
                else
                {
                    target.scrollTop = kept === undefined ? target.scrollHeight : target.scrollHeight - kept;
                }

                setNear.set(isNearBottom(target));
                setPlaced.set(true);
                remember(target);
            });
        });
        const away = createMemo(() => placed() && !near());
        const below = createMemo(() => chat.unread(id));
        const toLatest = createMemo(() =>
        {
            const belowNow = below();
            return belowNow > 0
                ? `${ locale.t('chat.toLatest') } (${ locale.plural('common.unread', belowNow) })`
                : locale.t('chat.toLatest');
        });
        const toEnd = () =>
        {
            list?.scrollTo({ top: list.scrollHeight, behavior: untrack(device.reducedMotion) ? 'auto' : 'smooth' });
        };

        /** A line drawn at the end once the thread is placed rises into it; one read in above does not. */
        const arrive = (element: HTMLElement, lineId: string) =>
        {
            if (!untrack(() => placed()) || untrack(device.reducedMotion) || typeof element.animate !== 'function')
            {
                return;
            }

            if (untrack(() => { const messagesNow = messages(); return messagesNow[messagesNow.length - 1]?.id; }) !== lineId)
            {
                return;
            }

            element.animate(
                [{ opacity: 0, transform: 'translateY(0.5rem)' }, { opacity: 1, transform: 'none' }],
                { duration: 180, easing: 'cubic-bezier(0.2, 0, 0, 1)' }
            );
        };
        createEffect(() => {
            const here = route().pathname;
            const mine = id;

            if (mine !== '' && here.startsWith(`${ CHATS }/`))
            {
                chat.openThread(mine);
            }
        });
        let anchor: { first: string; from: number } | null = null;

        const showEarlier = () =>
        {
            if (list !== null)
            {
                anchor = { first: messages()[0]?.id ?? '', from: list.scrollHeight - list.scrollTop };
            }
            chat.earlier();
        };
        createEffect(() => {
            const first = messages()[0]?.id ?? '';
            const held = anchor;

            if (held !== null && first !== held.first)
            {
                anchor = null;
                requestAnimationFrame(() =>
                {
                    if (list !== null)
                    {
                        keepPlace(list, held.from);
                    }
                });
            }
        });
        const keepPlace = (target: HTMLElement, from: number) =>
        {
            const apply = () =>
            {
                target.scrollTop = target.scrollHeight - from;
            };

            apply();

            if (typeof ResizeObserver === 'undefined' || target.firstElementChild === null)
            {
                return;
            }

            const watch = new ResizeObserver(apply);
            const release = () =>
            {
                watch.disconnect();
                target.removeEventListener('wheel', release);
                target.removeEventListener('touchstart', release);
            };

            watch.observe(target.firstElementChild);
            target.addEventListener('wheel', release, { passive: true });
            target.addEventListener('touchstart', release, { passive: true });
            runtime().clock.after(1200, release);
        };
        const readable = createMemo(() => conversation() === null ? '' : id);
        const heard = createMemo(() => [...messages()].reverse().find((message) => message.from !== me())?.id ?? '');
        let marked: string | null = null;
        createEffect(() => {
            if (readable() !== '' && placed() && !chat.threadLoading() && looking() && near() && heard() !== marked)
            {
                marked = heard();
                chat.markRead(readable());
            }
        });
        const send = () =>
        {
            setNear.set(true);

            void chat.send(id, chat.draft(id))
                .then(() => haptic('tick'))
                .catch((error) =>
                {
                    toasts.show({ kind: 'warning', text: sealSentenceOf(error, locale.t), dedupe: `chat-send-${ id }` });
                });
        };

        const retry = (message: Message) =>
        {
            setNear.set(true);

            void chat.retry(message)
                .then(() => haptic('tick'))
                .catch((error) =>
                {
                    toasts.show({ kind: 'warning', text: sealSentenceOf(error, locale.t), dedupe: `chat-send-${ id }` });
                });
        };

        const discard = (message: Message) => chat.discard(message);

        const warn = (error: unknown) =>
        {
            toasts.show({ kind: 'error', text: sealSentenceOf(error, locale.t), dedupe: `chat-act-${ id }` });
        };

        const nameOf = (handle: string) =>
        {
            if (handle === me())
            {
                return locale.t('common.you');
            }

            const person = people.byHandle(handle);

            return person === null ? handle : locale.text(person.displayName);
        };

        const quoteOf = (quoted: string) => all().find((message) => message.id === quoted);
        const replying = createMemo(() => ((): { name: string; text: string } | null =>
        {
            const target = chat.replyTo(id);

            return target === null ? null : { name: target.from === me() ? locale.t('chat.yourself') : nameOf(target.from), text: gistOf(target, locale) };
        })());
        const reply = (message: Message) =>
        {
            chat.cancelEdit(id);
            chat.setReplyTo(id, message);
            requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>('#chat-thread textarea')?.focus());
        };

        /** Puts a line of the reader's in the composer to be changed, the caret after its last word. */
        const edit = (message: Message) =>
        {
            chat.beginEdit(id, message);
            requestAnimationFrame(() =>
            {
                const field = document.querySelector<HTMLTextAreaElement>('#chat-thread textarea');

                field?.focus();
                field?.setSelectionRange(field.value.length, field.value.length);
            });
        };

        /** Up in an empty composer: the reader's newest line that may still be changed. */
        const editLast = () =>
        {
            const last = [...messages()].reverse().find((message) => chat.editable(message));

            if (last !== undefined)
            {
                edit(last);
            }
        };

        const save = () =>
        {
            void chat.saveEdit(id).then(() => haptic('tick')).catch(warn);
        };
        const editingNow = createMemo(() => chat.editing(id));
        const react = (message: Message, emoji: string) =>
        {
            void chat.react(message, emoji).then(() => haptic('tick')).catch(warn);
        };

        const flash = (target: Element) =>
        {
            const bubble = target.querySelector('.bubble');
            const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

            if (list !== null)
            {
                setNear.set(centreOn(list, target, !still));
            }
            bubble?.animate(
                [{ boxShadow: '0 0 0 3px var(--color-accent)' }, { boxShadow: '0 0 0 3px transparent' }],
                { duration: still ? 1 : 1400, easing: 'ease-out' }
            );
        };

        const jump = (quoted: string) =>
        {
            const index = messages().findIndex((message) => message.id === quoted);

            if (index === -1)
            {
                toasts.show({ kind: 'info', text: locale.t(quoteOf(quoted)?.kind === 'deleted' ? 'chat.quoteDeleted' : 'chat.quoteMissing'), dedupe: 'chat-jump' });
                return;
            }

            requestAnimationFrame(() =>
            {
                const target = list?.querySelector(`[data-message="${ quoted }"]`);
                if (target !== null && target !== undefined)
                {
                    flash(target);
                }
            });
        };

        const remove = async (message: Message) =>
        {
            const asked = deleteAsked(message, locale.t);
            const yes = await overlay.open(ConfirmSheet, { ...asked, destructive: true }, { label: asked.title }).closed;

            if (yes === true)
            {
                await chat.remove(message).catch(warn);
            }
        };

        const pin = (message: Message) =>
        {
            setPinAt.set(0);
            void chat.pinLine(message).catch(warn);
        };

        const unpin = (message: Message) =>
        {
            void chat.unpinLine(message).catch(warn);
        };

        /** Takes the thread to the pin the bar shows, and the bar on to the one pinned before it. */
        const goPin = () =>
        {
            const line = pins()[pinShown()];

            if (line !== undefined)
            {
                setPinGoing.set({ id: line.id });
                setPinAt.set((pinShown() + 1) % pins().length);
            }
        };

        /** Somebody else's line, of words or a file, by somebody ranked below the reader in a group whose staff may take it away. */
        const takable = (message: Message) =>
            { const groupNow = group(); const standingNow = standing(); return groupNow !== null && standingNow !== null && message.from !== me()
            && (message.kind === 'text' || message.kind === 'voice' || message.kind === 'file')
            && mayOn(standingNow, groupNow.switches, 'delete', message.rank ?? null); };

        const take = async (message: Message) =>
        {
            const asked = deleteAsked(message, locale.t, people.byHandle(message.from)?.displayName ?? message.from);
            const yes = await overlay.open(ConfirmSheet, { ...asked, destructive: true }, { label: asked.title }).closed;

            if (yes === true)
            {
                await chat.remove(message).catch(warn);
            }
        };

        /** What can be done with a line here, for its sheet and its menu alike: nothing that writes, where the reader may not. */
        const handlersOf = (message: Message): LineHandlers => { const quietNow = quiet(); const closedNow = closed(); return ({
            ...(quietNow || closedNow ? {} : { onReply: () => reply(message) }),
            ...(quietNow || closedNow || !chat.editable(message) ? {} : { onEdit: () => edit(message) }),
            ...(!pinsHere() ? {} : pins().some((one) => one.id === message.id) ? { onUnpin: () => unpin(message) } : { onPin: () => pin(message) }),
            onForward: () => overlay.open(ForwardSheet, { message }, { label: locale.t('chat.forwardTitle') }),
            onDelete: () => void remove(message),
            ...(takable(message) ? { onTake: () => void take(message) } : {}),
            onPerson: () => overlay.open(
                PersonActions,
                {
                    personId: message.from,
                    ...(message.edited !== undefined && message.edited.frankingKey !== ''
                        ? {
                            disclose: {
                                conversationId: message.conversationId,
                                messageId: message.edited.id,
                                text: message.edited.plain,
                                frankingKey: message.edited.frankingKey
                            }
                        }
                        : (message.frankingKey === undefined ? {} : {
                            disclose: {
                                conversationId: message.conversationId,
                                messageId: message.id,
                                text: message.plain ?? message.text,
                                frankingKey: message.frankingKey
                            }
                        }))
                },
                { label: locale.t('actions.title') }
            )
        }); };

        const actions = (message: Message, pick?: boolean) =>
        {
            void import('../components/message-actions.component.ts').then((module) => overlay.open(
                module.default,
                { message, me: me(), pick: pick === true, onReact: (emoji: string) => react(message, emoji), ...handlersOf(message) },
                { label: locale.t('chat.messageActions') }
            ));
        };
        const [menu, setMenu] = createSignal(null as { message: Message; at: MenuPoint; anchor: HTMLElement } | null);
        const openMenu = (message: Message, at: MenuPoint, anchor: HTMLElement) =>
        {
            setMenu.set({ message, at, anchor });
        };

        const startGame = () =>
        {
            overlay.open(
                OpenHereSheet,
                { conversationId: id },
                { label: locale.t('openHere.title') }
            );
        };

        const { back, replace } = useNavigate();

        const goBack = () => leave({ back, replace }, shell.depth(), '/app/chats');

        const about = (personId: string) => overlay.open(PersonActions, { personId }, { label: locale.t('actions.title') });
        const split = createMemo(() => device.posture() === 'sidebar');
        const crowd = createMemo(() => group() !== null || others().length > 1 || conversation()?.kind === 'game');
        const other = createMemo(() =>
        {
            const othersNow = others();
            return othersNow.length === 1 ? othersNow[0] : null;
        });
        const callable = createMemo(() =>
        {
            const otherNow = other();
            return conversation()?.kind === 'direct' && otherNow !== null && social.relation(otherNow.id) === 'friend';
        });
        const grouped = createMemo(() => group() !== null);
        /** The group lets the reader begin its voice chat; pressed, it begins one or joins the one running, as the server does. */
        const voiceBegins = createMemo(() =>
        {
            const groupNow = group();
            const standingNow = standing();
            return groupNow !== null && standingNow !== null && mayIn(standingNow, groupNow.switches, 'call');
        });
        const voiceJoins = createMemo(() =>
        {
            const groupNow = group();
            const standingNow = standing();
            return groupNow !== null && standingNow !== null && mayIn(standingNow, groupNow.switches, 'joinCall');
        });
        const callee = createMemo(() => other()?.displayName ?? '');
        const callBack = () => void placeCall(id);

        return Page({
            get padded() { return false; },
            fill: true,
            get label() { return title(); },
            class: 'flex',
            children: () => h('div', { class: 'flex h-full min-h-0 w-full' },
                Show({ get when() { return split(); }, children: () => ChatPane({ get active() { return id; } }) }),
                h('section', { id: 'chat-thread', class: '@container flex min-w-0 flex-1 flex-col' },
                    Show({
                        get when() { return here(); },
                        fallback: () => Show({
                            get when() { return missing(); },
                            fallback: () => h('p', { class: 'm-auto px-4 py-10 text-center text-ui-base text-muted' },
                                () => locale.t('common.loading')
                            ),
                            children: () => h('div', { class: 'px-4 py-10' },
                                EmptyState({
                                    icon: 'chats',
                                    heading: true,
                                    get title() { return locale.t('chat.notFound'); },
                                    get action() { return locale.t('app.nav.chats'); },
                                    to: '/app/chats'
                                })
                            )
                        }),
                        children: () => h('div', { class: 'relative flex h-full min-h-0 flex-col' },
                            h('div',
                                {
                                    class: 'safe-t pointer-events-none absolute inset-x-0 top-0 z-topbar flex flex-col gap-2 px-2 pt-2 sm:px-3',
                                    'data-chat-head': true,
                                    ref: room('--chat-head')
                                },
                                h('header',
                                    {
                                        class: 'pointer-events-auto flex min-h-14 items-center gap-1.5 rounded-[1.75rem] border border-line/70 bg-void/35 shadow-[var(--shadow-2)] backdrop-blur-xl backdrop-saturate-150 px-1.5 py-1'
                                    },
                                    Show({
                                        get when() { return !split(); },
                                        children: () => IconButton({
                                            icon: 'back',
                                            get label() { return locale.t('app.nav.back'); },
                                            flip: true,
                                            get onClick() { return goBack; }
                                        })
                                    }),
                                    Show({
                                        get when() { return group(); },
                                        fallback: () => Show({
                                            get when() { return other(); },
                                            fallback: () => AvatarGroup({
                                                get people() { return others(); },
                                                size: 'sm',
                                                get max() { return 2; },
                                                class: 'w-9 shrink-0'
                                            }),
                                            children: (peer) => h('button',
                                                {
                                                    type: 'button',
                                                    class: 'flex h-11 w-10 shrink-0 cursor-pointer items-center justify-center',
                                                    'aria-haspopup': 'dialog',
                                                    onClick: () => about(peer().id)
                                                },
                                                Avatar({
                                                    get person() { return peer(); },
                                                    size: 'sm',
                                                    get presence() { return presence.dot(peer().id); }
                                                })
                                            )
                                        }),
                                        children: (crew) => Link({
                                            get to() { return `/app/groups/${ crew().id }`; },
                                            class: 'flex h-11 w-10 shrink-0 items-center justify-center',
                                            get 'aria-label'() { return locale.t('chat.openGroup'); },
                                            children: () => GroupCrest({
                                                get crest() { return crew().crest; },
                                                get hue() { return crew().hue; },
                                                get photo() { return crew().photo; },
                                                size: 'sm'
                                            })
                                        })
                                    }),
                                    h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                                        h('h1', { class: 'truncate text-ui-md font-semibold text-text', dir: 'auto' },
                                            () => title()
                                        ),
                                        h('span',
                                            {
                                                dir: 'auto',
                                                class: () => [
                                                    'line-clamp-2 break-words text-balance text-ui-xs',
                                                    typing().length > 0 ? 'text-live' : 'text-muted'
                                                ].join(' ')
                                            },
                                            () => subtitle()
                                        )
                                    ),
                                    Show({
                                        get when() { return callable(); },
                                        children: () => h('span', { class: 'contents', 'data-head-call': true },
                                            IconButton({
                                                icon: 'call',
                                                get label() { return locale.t('call.action', { name: callee() }); },
                                                variant: 'ghost',
                                                get onClick() { return callBack; }
                                            })
                                        )
                                    }),
                                    Show({
                                        get when() { return voiceBegins(); },
                                        children: () => h('span', { class: 'contents', 'data-head-voice': true },
                                            IconButton({
                                                icon: 'call',
                                                get label() { return locale.t('call.voiceChat.action'); },
                                                variant: 'ghost',
                                                get onClick() { return callBack; }
                                            })
                                        )
                                    }),
                                    h('span',
                                        { class: 'contents', ref: (element: HTMLSpanElement) => opener = element },
                                        IconButton({
                                            icon: 'search',
                                            get label() { return locale.t('chat.search.label'); },
                                            variant: 'ghost',
                                            get pressed() { return searching(); },
                                            onClick: () => searching() ? closeSearch() : openSearch()
                                        })
                                    ),
                                    h('span', { class: 'contents', 'data-head-gallery': true },
                                        IconButton({
                                            icon: 'image',
                                            get label() { return locale.t('chat.gallery.title'); },
                                            variant: 'ghost',
                                            onClick: () => openGallery(id)
                                        })
                                    ),
                                    IconButton({
                                        icon: 'dice',
                                        get label() { return locale.t('chat.gameMenu'); },
                                        variant: 'ghost',
                                        get onClick() { return startGame; }
                                    }),
                                    h('span', { class: 'hidden @md:contents', 'data-head-mute': true },
                                        IconButton({
                                            get icon() { return muted() ? 'sound-off' : 'sound'; },
                                            get label() { return locale.t(muted() ? 'chat.unmute' : 'chat.mute'); },
                                            variant: 'ghost',
                                            get pressed() { return muted(); },
                                            onClick: () => void attempt(social.toggleMute('conversation', id), { kind: 'info', text: locale.t(muted() ? 'chat.unmutedDone' : 'chat.mutedDone') })
                                        })
                                    ),
                                    h('span', { class: 'hidden @md:contents', 'data-head-more': true },
                                        Show({
                                            get when() { return other(); },
                                            children: (peer) => IconButton({
                                                icon: 'more',
                                                get label()
                                                {
                                                    return locale.t('actions.about', { name: peer().displayName });
                                                },
                                                variant: 'ghost',
                                                onClick: () => about(peer().id)
                                            })
                                        })
                                    )
                                ),
                                Show({
                                    get when() { return grouped(); },
                                    children: () => LazyVoiceChatHead({
                                        get room() { return id; },
                                        get joins() { return voiceJoins(); }
                                    })
                                }),
                                Show({
                                    get when() { return pinned(); },
                                    children: (line) => PinBar({
                                        get message() { return line(); },
                                        get at() { return pinShown(); },
                                        get count() { return pins().length; },
                                        get onGo() { return goPin; },
                                        get onUnpin() { return pinsHere() ? () => unpin(line()) : undefined; }
                                    })
                                }),
                                Show({
                                    get when() { return searching(); },
                                    children: () => h('div',
                                        {
                                            class: 'pointer-events-auto flex items-center rounded-[1.375rem] border border-line/70 bg-void/35 shadow-[var(--shadow-2)] backdrop-blur-xl backdrop-saturate-150 px-2 py-1.5',
                                            ref: (element: HTMLDivElement) => finder = element
                                        },
                                        ThreadSearch({
                                            get value() { return sought(); },
                                            get said() { return said(); },
                                            get older()
                                            {
                                                const shownNow = shown();
                                                return shownNow !== -1 && shownNow < found().length - 1;
                                            },
                                            get newer() { return shown() > 0; },
                                            get onInput() { return seek; },
                                            onOlder: () => setAt.set(Math.min(shown() + 1, found().length - 1)),
                                            onNewer: () => setAt.set(Math.max(shown() - 1, 0)),
                                            get onClose() { return closeSearch; }
                                        })
                                    )
                                })
                            ),
                            h('div', { class: 'relative flex min-h-0 flex-1 flex-col' },
                                h('div',
                                    {
                                        ref: hold,
                                        class: [
                                            CHAT_WELL,
                                            '@container/thread flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden px-3 sm:px-5'
                                        ].join(' ')
                                    },
                                    h('div',
                                        {
                                            class: 'mt-auto flex w-full flex-col pb-[calc(var(--chat-foot,0px)+0.75rem)] pt-[calc(var(--chat-head,0px)+1rem)]'
                                        },
                                        Show({
                                            get when()
                                            {
                                                return !chat.hasEarlier() && stop() === null && !seal.loading() && messages().length > 0;
                                            },
                                            children: () => h('div',
                                                {
                                                    class: 'mx-auto mb-2 max-w-md rounded-tile border border-line bg-field/80'
                                                },
                                                SealNotice({ get stop() { return null; } })
                                            )
                                        }),
                                        Show({
                                            get when() { return chat.hasEarlier(); },
                                            children: () => LoadMore({
                                                get label() { return locale.t('chat.earlier'); },
                                                icon: 'history',
                                                get loading() { return chat.earlierLoading(); },
                                                class: 'pb-2',
                                                get onMore() { return showEarlier; }
                                            })
                                        }),
                                        Switch({
                                            fallback: () => For({
                                                get each() { return rows(); },
                                                key: (row) => row.message.id,
                                                children: (row) => h('div',
                                                    {
                                                        ref: (element: HTMLDivElement) => arrive(
                                                            element,
                                                            row().message.id
                                                        ),
                                                        class: () => row().first ? 'pt-3' : 'pt-0.5'
                                                    },
                                                    Show({
                                                        get when()
                                                        {
                                                            const rowNow = row();
                                                            return rowNow.day ? rowNow.message.at : null;
                                                        },
                                                        children: (at) => DayDivider({ get at() { return at(); } })
                                                    }),
                                                    Show({
                                                        get when()
                                                        {
                                                            const firstUnreadNow = firstUnread();
                                                            return row().message.id === firstUnreadNow
                                                                ? firstUnreadNow
                                                                : null;
                                                        },
                                                        children: (unreadAt) => h('div',
                                                            {
                                                                class: 'my-2 flex items-center gap-3',
                                                                role: 'separator',
                                                                'aria-label': () => locale.t('chat.unreadLine'),
                                                                'data-unread': () => unreadAt()
                                                            },
                                                            h('span',
                                                                {
                                                                    class: 'h-px flex-1 bg-accent/40',
                                                                    'aria-hidden': 'true'
                                                                }
                                                            ),
                                                            h('span',
                                                                {
                                                                    class: 'rounded-full bg-accent/15 px-3 py-1 text-ui-2xs font-semibold text-accent',
                                                                    'aria-hidden': 'true'
                                                                },
                                                                () => locale.t('chat.unreadLine')
                                                            ),
                                                            h('span',
                                                                {
                                                                    class: 'h-px flex-1 bg-accent/40',
                                                                    'aria-hidden': 'true'
                                                                }
                                                            )
                                                        )
                                                    }),
                                                    MessageBubble({
                                                        get message() { return row().message; },
                                                        get items() { return row().items; },
                                                        get me() { return me(); },
                                                        get first() { return row().first; },
                                                        get last() { return row().last; },
                                                        get avatar() { return crowd(); },
                                                        get onActions() { return actions; },
                                                        get onMenu() { return openMenu; },
                                                        get onReply() { return quiet() ? undefined : reply; },
                                                        get onReact() { return quiet() ? undefined : react; },
                                                        get onRetry() { return retry; },
                                                        get onDiscard() { return discard; },
                                                        get quoteOf() { return quoteOf; },
                                                        get onJump() { return jump; },
                                                        get replying()
                                                        {
                                                            return chat.replyTo(id)?.id === row().message.id;
                                                        },
                                                        get found() { return row().message.id === target(); },
                                                        get menued() { return menu()?.message.id === row().message.id; },
                                                        get onCall() { return callable() ? callBack : undefined; }
                                                    })
                                                )
                                            }),
                                            children: () => [
                                                Match({
                                                    get when() { return loading(); },
                                                    children: () => h('div',
                                                        {
                                                            class: 'flex w-full flex-col gap-4 py-4',
                                                            'aria-hidden': 'true'
                                                        },
                                                        h('div',
                                                            {
                                                                class: 'flex animate-pulse flex-col items-start gap-1.5 motion-reduce:animate-none'
                                                            },
                                                            h('span',
                                                                { class: 'block h-10 w-44 rounded-[1.125rem] bg-field' }
                                                            ),
                                                            h('span',
                                                                { class: 'block h-10 w-28 rounded-[1.125rem] bg-field' }
                                                            )
                                                        ),
                                                        h('div',
                                                            {
                                                                class: 'flex animate-pulse flex-col items-end gap-1.5 motion-reduce:animate-none'
                                                            },
                                                            h('span',
                                                                {
                                                                    class: 'block h-10 w-52 rounded-[1.125rem] bg-accent-fill/25'
                                                                }
                                                            ),
                                                            h('span',
                                                                {
                                                                    class: 'block h-10 w-24 rounded-[1.125rem] bg-accent-fill/25'
                                                                }
                                                            )
                                                        )
                                                    )
                                                }),
                                                Match({
                                                    get when() { return lost(); },
                                                    children: () => h('div',
                                                        { class: 'flex flex-col items-center gap-3 py-16 text-center' },
                                                        h('p', { class: 'text-ui-base text-muted' },
                                                            () => locale.t('chat.loadFailed')
                                                        ),
                                                        Button({
                                                            variant: 'outline',
                                                            size: 'sm',
                                                            leading: 'refresh',
                                                            onClick: () => void chat.refresh(),
                                                            children: () => locale.t('common.retry')
                                                        })
                                                    )
                                                }),
                                                Match({
                                                    get when() { return silent(); },
                                                    children: () => h('div',
                                                        { class: 'flex flex-col items-center gap-3 py-16 text-center' },
                                                        Show({
                                                            get when() { return group(); },
                                                            fallback: () => Show({
                                                                get when() { return other(); },
                                                                fallback: () => AvatarGroup({
                                                                    get people() { return others(); },
                                                                    size: 'md',
                                                                    get max() { return 3; }
                                                                }),
                                                                children: (peer) => Avatar({ get person() { return peer(); }, size: 'xl' })
                                                            }),
                                                            children: (crew) => GroupCrest({
                                                                get crest() { return crew().crest; },
                                                                get hue() { return crew().hue; },
                                                                get photo() { return crew().photo; },
                                                                size: 'lg'
                                                            })
                                                        }),
                                                        h('p',
                                                            { class: 'text-ui-lg font-semibold text-text', dir: 'auto' },
                                                            () => title()
                                                        ),
                                                        h('p', { class: 'max-w-xs text-ui-sm text-muted' },
                                                            () => locale.t(
                                                                quiet() || closed()
                                                                    ? 'chat.emptyQuiet'
                                                                    : stop() === null ? 'chat.empty' : 'chat.emptyShut'
                                                            )
                                                        ),
                                                        Show({
                                                            get when() { return stop() === null && !seal.loading(); },
                                                            children: () => h('div',
                                                                {
                                                                    class: 'mt-1 max-w-md rounded-tile border border-line bg-field/80 text-start'
                                                                },
                                                                SealNotice({ get stop() { return null; } })
                                                            )
                                                        })
                                                    )
                                                })
                                            ]
                                        }),
                                        Show({
                                            get when() { return typing().length > 0; },
                                            children: () => h('div', { class: 'flex items-end gap-2 pt-3' },
                                                h('span',
                                                    {
                                                        class: 'flex items-center gap-1 rounded-[1.125rem] rounded-es-[0.3rem] border border-line bg-field px-3.5 py-3',
                                                        'aria-hidden': 'true'
                                                    },
                                                    h('span',
                                                        {
                                                            class: 'inline-1.5 block-1.5 rounded-[9999px] bg-muted animate-[typing-bob_1.2s_var(--ease-ui)_infinite] motion-reduce:animate-none motion-reduce:opacity-70'
                                                        }
                                                    ),
                                                    h('span',
                                                        {
                                                            class: 'inline-1.5 block-1.5 rounded-[9999px] bg-muted animate-[typing-bob_1.2s_var(--ease-ui)_0.15s_infinite] motion-reduce:animate-none motion-reduce:opacity-70'
                                                        }
                                                    ),
                                                    h('span',
                                                        {
                                                            class: 'inline-1.5 block-1.5 rounded-[9999px] bg-muted animate-[typing-bob_1.2s_var(--ease-ui)_0.3s_infinite] motion-reduce:animate-none motion-reduce:opacity-70'
                                                        }
                                                    )
                                                ),
                                                h('span', { class: 'sr-only' },
                                                    () =>
                                                    {
                                                        const typingNow = typing();
                                                        return locale.text(
                                                            people.byHandle(typingNow[0])?.displayName ?? { en: typingNow[0], fa: typingNow[0] }
                                                        );
                                                    },
                                                    ' ',
                                                    () => locale.t('chats.typing')
                                                )
                                            )
                                        })
                                    )
                                ),
                                Show({
                                    get when() { return away(); },
                                    children: () => Tooltip({
                                        get label() { return toLatest(); },
                                        side: 'top',
                                        class: 'absolute bottom-[calc(var(--chat-foot,0px)+0.75rem)] end-3 z-10 sm:end-5',
                                        children: () => h('button',
                                            {
                                                type: 'button',
                                                class: 'relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-line-strong bg-lifted text-text shadow-lg shadow-black/30 transition-colors hover:bg-raised',
                                                'data-jump': true,
                                                'aria-label': () => toLatest(),
                                                onClick: toEnd
                                            },
                                            Icon({ name: 'chevron-down', get size() { return 20; } }),
                                            h('span', { class: 'absolute -end-1 -top-1.5' },
                                                Badge({ get count() { return below(); }, tone: 'accent' })
                                            )
                                        )
                                    })
                                })
                            ),
                            h('div',
                                {
                                    class: 'pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col',
                                    'data-chat-foot': true,
                                    ref: room('--chat-foot')
                                },
                                Show({
                                    get when() { return quiet(); },
                                    children: () => h('div', { class: 'safe-b px-3 pb-2.5 sm:px-5' },
                                        h('div',
                                            {
                                                class: 'pointer-events-auto rounded-[1.375rem] border border-line/70 bg-void/35 shadow-[var(--shadow-2)] backdrop-blur-xl backdrop-saturate-150 px-3 py-2.5'
                                            },
                                            QuietNote({ class: 'w-full' })
                                        )
                                    )
                                }),
                                Show({
                                    get when() { return closed(); },
                                    children: () => h('div', { class: 'safe-b px-3 pb-2.5 sm:px-5' },
                                        h('div',
                                            {
                                                class: 'pointer-events-auto rounded-[1.375rem] border border-line/70 bg-void/35 shadow-[var(--shadow-2)] backdrop-blur-xl backdrop-saturate-150 px-3 py-2.5'
                                            },
                                            QuietNote({
                                                class: 'w-full',
                                                get title() { return shutWords(); },
                                                get lead() { return locale.t('chat.groupShutLead'); }
                                            })
                                        )
                                    )
                                }),
                                Show({
                                    get when() { return noticed(); },
                                    children: () => h('div', { class: 'px-3 pt-2 sm:px-5' },
                                        h('div',
                                            {
                                                class: 'pointer-events-auto w-full rounded-[1.375rem] border border-line/70 bg-void/35 shadow-[var(--shadow-2)] backdrop-blur-xl backdrop-saturate-150'
                                            },
                                            SealNotice({ get stop() { return stop(); } })
                                        )
                                    )
                                }),
                                Show({
                                    get when() { return writable(); },
                                    children: () => Composer({
                                        get value()
                                        {
                                            const editingNowNow = editingNow();
                                            return editingNowNow === null ? chat.draft(id) : editingNowNow.text;
                                        },
                                        get reply() { return replying(); },
                                        get editing() { return editingNow()?.message.text ?? null; },
                                        onCancelReply: () => chat.setReplyTo(id, null),
                                        onCancelEdit: () => chat.cancelEdit(id),
                                        get onUp() { return editLast; },
                                        get disabled() { return stop() !== null; },
                                        onInput: (value) => editingNow() === null
                                            ? chat.setDraft(id, value)
                                            : chat.editText(id, value),
                                        onSend: () => editingNow() === null ? send() : save(),
                                        get onGame() { return startGame; },
                                        get record() { return id; },
                                        get media() { return mediaWords(); },
                                        floating: true
                                    })
                                })
                            )
                        )
                    })
                ),
                Show({
                    get when() { return menu(); },
                    children: (open) => MessageMenu({
                        get at() { return open().at; },
                        get anchor() { return open().anchor; },
                        get message() { return open().message; },
                        get me() { return me(); },
                        get handlers() { return handlersOf(open().message); },
                        onReact: (emoji: string) => react(open().message, emoji),
                        onClose: () => setMenu.set(null)
                    })
                })
            )
        });
    });
}
