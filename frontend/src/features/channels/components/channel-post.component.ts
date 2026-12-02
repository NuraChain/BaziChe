import { createSignal, createMemo, h, Show, For, componentScope } from 'azerothjs';

import type { ChannelPost } from '../../../shared/api/api.ts';
import type { Message } from '../../chat/data/chat.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { whyFailed } from '../../../shared/lib/failure.ts';
import { useChannels } from '../stores/channels.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import FileNote from '../../chat/components/file-note.component.ts';
import RichText from '../../chat/components/rich-text.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';

/**
 * One post in a channel: who posted it and when, its words, its photo, video or file (drawn by the
 * chat's own file view, so its size is said before anything is fetched), or a poll the reader can
 * answer while it is open. The owner and the admins may delete it.
 */
export default function ChannelPostView(props: {
    post: ChannelPost;
    slug: string;

    /** The reader is in the channel, and may vote. */
    member: boolean;

    /** The reader may delete posts. */
    speaks: boolean;
    me: string;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const channels = useChannels();
        const people = usePeople();
        const toasts = useToasts();
        const [choosing, setChoosing] = createSignal([] as number[]);
        const [busy, setBusy] = createSignal(false);
        const post = createMemo(() => props.post);
        const poll = createMemo(() => post().poll ?? null);
        const author = createMemo(() => (() =>
        {
            const person = post().from === undefined ? null : people.byHandle(post().from!);

            return person === null ? (post().from ?? '') : locale.text(person.displayName);
        })());
        const time = createMemo(() => locale.date(Date.parse(post().at), { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }));
        /** A file post as the chat's file view takes one: what it needs of a message, and nothing sealed. */
        const message = createMemo(() => { const postNow = post(); return ({
            id: postNow.id,
            conversationId: postNow.channelId,
            from: postNow.from ?? '',
            kind: 'file',
            text: postNow.text,
            at: Date.parse(postNow.at),
            ref: null,
            ...(postNow.file === undefined ? {} : { file: postNow.file })
        }) satisfies Message; });
        /** Each answer with its place, which is what a vote names. */
        const answers = createMemo(() => (poll()?.answers ?? []).map((answer, at) => ({ ...answer, at })));
        const voted = createMemo(() =>
        {
            const pollNow = poll();
            return pollNow !== null && pollNow.mine.length > 0;
        });
        /** Results show once the reader has voted, the poll is closed, or they are only looking. */
        const results = createMemo(() =>
        {
            const pollNow = poll();
            return pollNow !== null && (voted() || pollNow.closed || !props.member);
        });
        const mine = createMemo(() => props.post.from === props.me);
        const run = async (work: Promise<unknown>) =>
        {
            if (busy())
            {
                return;
            }

            setBusy.set(true);

            try
            {
                await work;
            }
            catch (error)
            {
                toasts.show({ kind: 'warning', text: locale.t(whyFailed(error)) });
            }
            finally
            {
                setBusy.set(false);
            }
        };

        const pick = (choice: number) =>
        {
            if (poll() === null)
            {
                return;
            }

            if (!poll()!.multiple)
            {
                void run(channels.vote(props.slug, post().id, [choice]));
                return;
            }

            setChoosing.set(choosing().includes(choice) ? choosing().filter((one) => one !== choice) : [...choosing(), choice].sort((a, b) => a - b));
        };

        const share = (votes: number) => { const pollNow = poll(); return pollNow === null || pollNow.voters === 0 ? 0 : Math.round((votes / pollNow.voters) * 100); };

        return h('article',
            {
                class: 'flex flex-col gap-2 rounded-panel border border-line bg-field p-3',
                'data-post': () => post().id,
                'data-kind': () => post().kind
            },
            h('header', { class: 'flex items-center gap-2 text-ui-xs text-muted' },
                h('span', { class: 'truncate font-semibold text-text', dir: 'auto' }, () => author()),
                h('time', { datetime: () => post().at }, () => time()),
                Show({
                    get when() { return props.speaks; },
                    children: () => IconButton({
                        icon: 'trash',
                        get label() { return locale.t('channels.deletePost'); },
                        variant: 'ghost',
                        size: 'sm',
                        class: 'ms-auto rounded-full!',
                        onClick: () => void run(channels.removePost(props.slug, post().id))
                    })
                })
            ),
            Show({
                get when()
                {
                    const postNow = post();
                    return postNow.kind === 'file' && postNow.file !== undefined;
                },
                children: () => FileNote({
                    get message() { return message(); },
                    get mine() { return false; },
                    reserve: '',
                    get trail() { return false; }
                })
            }),
            Show({
                get when() { return post().text.trim() !== ''; },
                children: () => RichText({ get text() { return locale.text(post().text); } })
            }),
            Show({
                get when() { return poll() !== null; },
                children: () =>
                {
                    const pollNow = poll();
                    return h('div',
                        {
                            class: 'flex flex-col gap-2',
                            role: 'group',
                            'data-poll': true,
                            'aria-label': () => poll()?.question ?? ''
                        },
                        h('p', { class: 'text-ui-base font-semibold text-text', dir: 'auto' }, () => poll()?.question),
                        h('p', { class: 'flex items-center gap-1.5 text-ui-2xs text-muted' },
                            Icon({ name: 'poll', get size() { return 12; } }),
                            [
                            locale.t(pollNow?.anonymous === true ? 'channels.poll.anonymous' : 'channels.poll.public'),
                            pollNow?.multiple === true ? locale.t('channels.poll.multiple') : '',
                            pollNow?.closed === true ? locale.t('channels.poll.closed') : ''
                        ].filter(Boolean).join(
                                ' · '
                            )
                        ),
                        h('ul', { class: 'flex flex-col gap-1.5' },
                            For({
                                get each() { return answers(); },
                                key: (answer) => `${ answer.at }`,
                                children: (answer) => h('li', {},
                                    Show({
                                        get when() { return results(); },
                                        fallback: () => h('button',
                                            {
                                                type: 'button',
                                                class: () => [
                                                    'flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-tile border px-3 py-2 text-start text-ui-sm transition-colors',
                                                    choosing().includes(answer().at)
                                                        ? 'border-accent bg-accent/10 text-text'
                                                        : 'border-line hover:bg-raised/60'
                                                ].join(' '),
                                                'aria-pressed': () => poll()?.multiple === true
                                                    ? choosing().includes(answer().at)
                                                    : undefined,
                                                disabled: () => busy(),
                                                'data-answer': () => answer().at,
                                                onClick: () => pick(answer().at)
                                            },
                                            h('span',
                                                {
                                                    'aria-hidden': 'true',
                                                    class: () => [
                                                        'flex h-4 w-4 shrink-0 items-center justify-center border',
                                                        poll()?.multiple === true ? 'rounded' : 'rounded-full',
                                                        choosing().includes(answer().at)
                                                            ? 'border-accent-fill bg-accent-fill text-accent-ink'
                                                            : 'border-line-strong'
                                                    ].join(' ')
                                                },
                                                Show({
                                                    get when() { return choosing().includes(answer().at); },
                                                    children: () => Icon({ name: 'selected', get size() { return 12; } })
                                                })
                                            ),
                                            h('span', { dir: 'auto' }, () => answer().text)
                                        ),
                                        children: () => h('div',
                                            {
                                                class: 'relative overflow-hidden rounded-tile border border-line px-3 py-2 text-ui-sm',
                                                'data-result': () => answer().at
                                            },
                                            h('span',
                                                {
                                                    class: 'absolute inset-y-0 start-0 bg-accent/15',
                                                    'aria-hidden': 'true',
                                                    style: () => `width: ${ share(answer().votes) }%`
                                                }
                                            ),
                                            h('span', { class: 'relative flex items-center gap-2' },
                                                Show({
                                                    get when() { return poll()?.mine.includes(answer().at) === true; },
                                                    children: () => Icon({
                                                        name: 'selected',
                                                        get size() { return 14; },
                                                        class: 'text-accent'
                                                    })
                                                }),
                                                h('span', { class: 'line-clamp-2 min-w-0 flex-1', dir: 'auto' },
                                                    () => answer().text
                                                ),
                                                h('span', { class: 'font-semibold tabular-nums' },
                                                    () => locale.n(share(answer().votes)),
                                                    '%'
                                                )
                                            ),
                                            Show({
                                                get when()
                                                {
                                                    const answerNow = answer();
                                                    return answerNow.voters !== undefined && answerNow.voters.length > 0;
                                                },
                                                children: () => h('span',
                                                    {
                                                        class: 'relative mt-1 block truncate text-ui-2xs text-muted',
                                                        dir: 'auto'
                                                    },
                                                    () => locale.list(
                                                        (answer().voters ?? []).map((handle) => people.byHandle(handle)?.displayName ?? handle)
                                                    )
                                                )
                                            })
                                        )
                                    })
                                )
                            })
                        ),
                        h('div', { class: 'flex flex-wrap items-center gap-x-3 gap-y-1 text-ui-xs text-muted' },
                            h('span', { 'data-voters': true },
                                () =>
                                {
                                    const pollNow = poll();
                                    return locale.plural(
                                        'channels.poll.voters',
                                        pollNow?.voters ?? 0,
                                        { count: locale.n(pollNow?.voters ?? 0) }
                                    );
                                }
                            ),
                            Show({
                                get when() { return !results() && poll()?.multiple === true && choosing().length > 0; },
                                children: () => h('button',
                                    {
                                        type: 'button',
                                        class: 'cursor-pointer font-semibold text-accent hover:underline',
                                        disabled: () => busy(),
                                        onClick: () => void run(channels.vote(props.slug, post().id, choosing()))
                                    },
                                    () => locale.t('channels.poll.vote')
                                )
                            }),
                            Show({
                                get when() { return voted() && props.member && poll()?.closed !== true; },
                                children: () => h('button',
                                    {
                                        type: 'button',
                                        class: 'cursor-pointer font-semibold text-accent hover:underline',
                                        disabled: () => busy(),
                                        onClick: () => void run(channels.vote(props.slug, post().id, []))
                                    },
                                    () => locale.t('channels.poll.retract')
                                )
                            }),
                            Show({
                                get when() { return (mine() || props.speaks) && poll()?.closed !== true; },
                                children: () => h('button',
                                    {
                                        type: 'button',
                                        class: 'cursor-pointer font-semibold hover:underline',
                                        disabled: () => busy(),
                                        onClick: () => void run(channels.closePoll(props.slug, post().id))
                                    },
                                    () => locale.t('channels.poll.close')
                                )
                            })
                        )
                    );
                }
            })
        );
    });
}
