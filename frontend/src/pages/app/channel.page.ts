import { untrack, useHead, useParams, onMount, createMemo, createEffect, Switch, h, Show, For, Match, componentScope } from 'azerothjs';

import ConfirmSheet from '../../components/app/confirm-sheet.component.ts';
import Page from '../../components/app/page.component.ts';
import ChannelComposer from '../../components/channels/channel-composer.component.ts';
import ChannelFace from '../../components/channels/channel-face.component.ts';
import ChannelForm from '../../components/channels/channel-form.component.ts';
import ChannelInvite from '../../components/channels/channel-invite.component.ts';
import ChannelMembers from '../../components/channels/channel-members.component.ts';
import ChannelPostView from '../../components/channels/channel-post.component.ts';
import Button from '../../components/ui/button.component.ts';
import EmptyState from '../../components/ui/empty-state.component.ts';
import ErrorState from '../../components/ui/error-state.component.ts';
import LoadMore from '../../components/ui/load-more.component.ts';
import Skeleton from '../../components/ui/skeleton.component.ts';
import Icon from '../../icons/icon.component.ts';
import { attempt } from '../../lib/attempt.ts';
import { useAccount } from '../../stores/account.store.ts';
import { useChannels } from '../../stores/channels.store.ts';
import { useLocale } from '../../stores/locale.store.ts';
import { useOverlay } from '../../stores/overlay.store.ts';
import { useShell } from '../../stores/shell.store.ts';

/**
 * A channel: its face, its members' count, Join or Leave, Invite, that it is not end to end
 * encrypted and what that means, its posts, and for the owner and the admins a composer.
 */
export default function ChannelPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const channels = useChannels();
        const account = useAccount();
        const overlay = useOverlay();
        const shell = useShell();
        const params = useParams();
        onMount(() => {
            const slug = untrack(() => params().slug ?? '');

            channels.open(slug);
            const release = shell.claimTitle(() => name());

            return () =>
            {
                release();

                if (untrack(channels.openSlug) === slug)
                {
                    channels.close();
                }
            };
        });
        const channel = createMemo(() => channels.viewing());
        const loading = createMemo(() => channels.viewReading() === 'reading' && channel() === null);
        const failed = createMemo(() => channels.viewReading() === 'failed' && channel() === null);
        const missing = createMemo(() => !loading() && !failed() && channel() === null);
        const name = createMemo(() =>
        {
            const channelNow = channel();
            return channelNow !== null
                ? channelNow.name
                : locale.t(missing() ? 'channels.notFound' : failed() ? 'state.errorTitle' : 'common.loading');
        });
        useHead({ title: () => name() });
        const joined = createMemo(() => channel()?.role !== undefined);
        const speaks = createMemo(() =>
        {
            const channelNow = channel();
            return channelNow?.role === 'owner' || channelNow?.role === 'admin';
        });
        const owns = createMemo(() => channel()?.role === 'owner');
        const posts = createMemo(() => channels.posts());
        const me = createMemo(() => account.user()?.handle ?? '');
        const postsReading = createMemo(() => channels.postsReading() === 'reading' && posts().length === 0);
        const quiet = createMemo(() => channels.postsReading() === 'read' && posts().length === 0);
        /** What is read on the page is read: the mark moves when the newest post here changes. */
        createEffect(() => {
            const newest = posts().at(-1)?.id;
            const slug = channel()?.slug;

            if (newest !== undefined && slug !== undefined && joined())
            {
                void channels.markRead(slug).catch(() => undefined);
            }
        });
        const join = () =>
        {
            if (channel() !== null)
            {
                void attempt(channels.join(channel()!.slug), locale.t('channels.joined', { name: channel()!.name }));
            }
        };

        const leave = async () =>
        {
            if (channel() === null)
            {
                return;
            }

            const one = channel()!;
            const yes = await overlay.open(ConfirmSheet, {
                title: locale.t('channels.leaveTitle', { name: one.name }),
                lead: locale.t(owns() ? (one.memberCount <= 1 ? 'channels.leaveLast' : 'channels.ownerLeaving') : 'channels.leaveLead'),
                confirm: locale.t('channels.leave'),
                destructive: true
            }, { label: locale.t('channels.leaveTitle', { name: one.name }) }).closed;

            if (yes === true)
            {
                await attempt(channels.leave(one.slug));
            }
        };

        const invite = async () =>
        {
            if (channel() === null)
            {
                return;
            }

            const one = channel()!;
            const members = await channels.members(one.slug).catch(() => []);

            overlay.open(ChannelInvite, { channel: one, members: members.map((member) => member.handle) }, { label: locale.t('channels.invite') });
        };

        const members = () =>
        {
            if (channel() !== null)
            {
                overlay.open(ChannelMembers, { channel: channel()! }, { label: locale.t('channels.membersButton') });
            }
        };

        const edit = () =>
        {
            if (channel() !== null)
            {
                overlay.open(ChannelForm, { channel: channel()! }, { label: locale.t('channels.edit') });
            }
        };

        return Page({
            get label() { return name(); },
            onRefresh: () => void channels.refresh(),
            children: () => Switch({
                fallback: () =>
                {
                    const channelNow = channel();
                    return h('div',
                        {
                            class: 'mx-auto flex w-full max-w-2xl flex-col gap-5',
                            'data-channel-page': () => channel()?.slug ?? ''
                        },
                        h('header', { class: 'flex flex-col items-center gap-3 text-center' },
                            ChannelFace({
                                get name() { return channel()?.name ?? ''; },
                                get photo() { return channel()?.photo; },
                                get seed() { return channel()?.slug ?? ''; },
                                size: 'lg'
                            }),
                            h('div', { class: 'flex flex-col gap-1' },
                                h('h1', { class: 'title text-ui-2xl text-text', dir: 'auto' }, () => channel()?.name),
                                h('p', { class: 'text-ui-sm text-muted', 'data-members': true },
                                    [
                                        locale.plural(
                                            'channels.members',
                                            channelNow?.memberCount ?? 0,
                                            { count: locale.n(channelNow?.memberCount ?? 0) }
                                        ),
                                        locale.t(
                                            channelNow?.privacy === 'private' ? 'channels.private' : 'channels.public'
                                        )
                                    ].join(' · ')
                                )
                            ),
                            Show({
                                get when() { return (channel()?.bio ?? '') !== ''; },
                                children: () => h('p',
                                    {
                                        class: 'max-w-prose whitespace-pre-line text-ui-base text-text',
                                        dir: 'auto',
                                        'data-bio': true
                                    },
                                    () => channel()?.bio
                                )
                            }),
                            h('div', { class: 'flex flex-wrap justify-center gap-2' },
                                Show({
                                    get when() { return !joined(); },
                                    children: () => Button({
                                        variant: 'primary',
                                        leading: 'add',
                                        get onClick() { return join; },
                                        children: () => locale.t('channels.join')
                                    })
                                }),
                                Show({
                                    get when() { return joined(); },
                                    children: () => Button({
                                        variant: 'secondary',
                                        leading: 'friend-add',
                                        onClick: () => void invite(),
                                        children: () => locale.t('channels.invite')
                                    })
                                }),
                                Show({
                                    get when() { return joined(); },
                                    children: () => Button({
                                        variant: 'secondary',
                                        leading: 'people',
                                        get onClick() { return members; },
                                        children: () => locale.t('channels.membersButton')
                                    })
                                }),
                                Show({
                                    get when() { return speaks(); },
                                    children: () => Button({
                                        variant: 'secondary',
                                        leading: 'edit',
                                        get onClick() { return edit; },
                                        children: () => locale.t('channels.edit')
                                    })
                                }),
                                Show({
                                    get when() { return joined(); },
                                    children: () => Button({
                                        variant: 'ghost',
                                        onClick: () => void leave(),
                                        children: () => locale.t('channels.leave')
                                    })
                                })
                            ),
                            h('p',
                                {
                                    class: 'flex items-start gap-1.5 rounded-tile border border-line bg-field px-3 py-2 text-start text-ui-xs text-muted',
                                    'data-not-sealed': true
                                },
                                Icon({ name: 'info', get size() { return 14; }, class: 'mt-0.5 shrink-0' }),
                                h('span', {}, () => locale.t('channels.notSealed'))
                            )
                        ),
                        Show({
                            get when() { return channels.older(); },
                            children: () => LoadMore({
                                get label() { return locale.t('channels.older'); },
                                get loading() { return false; },
                                onMore: () => void channels.readOlder()
                            })
                        }),
                        Switch({
                            fallback: () => h('ol', { class: 'flex flex-col gap-3', 'aria-label': () => locale.t('channels.posts') },
                                For({
                                    get each() { return posts(); },
                                    key: (post) => post.id,
                                    children: (post) => h('li', {},
                                        ChannelPostView({
                                            get post() { return post(); },
                                            get slug() { return channel()?.slug ?? ''; },
                                            get member() { return joined(); },
                                            get speaks() { return speaks(); },
                                            get me() { return me(); }
                                        })
                                    )
                                })
                            ),
                            children: () => [
                                Match({
                                    get when() { return postsReading(); },
                                    children: () => h('div', { class: 'flex flex-col gap-3', 'data-reading': true },
                                        h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                                        Skeleton({
                                            get lines() { return 3; },
                                            class: 'rounded-panel border border-line p-3'
                                        }),
                                        Skeleton({
                                            get lines() { return 2; },
                                            class: 'rounded-panel border border-line p-3'
                                        })
                                    )
                                }),
                                Match({
                                    get when() { return quiet(); },
                                    children: () => EmptyState({
                                        icon: 'megaphone',
                                        get title() { return locale.t('channels.noPosts'); },
                                        get lead() { return speaks() ? locale.t('channels.noPostsLead') : undefined; },
                                        class: 'py-8'
                                    })
                                })
                            ]
                        }),
                        Show({
                            get when() { return speaks(); },
                            children: () => h('div', { class: 'sticky bottom-0 bg-void/95 py-2 backdrop-blur-md' },
                                ChannelComposer({ get slug() { return channel()?.slug ?? ''; } })
                            )
                        })
                    );
                },
                children: () => [
                    Match({
                        get when() { return loading(); },
                        children: () => h('div',
                            { class: 'mx-auto flex w-full max-w-2xl flex-col items-center gap-3', 'data-reading': true },
                            h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                            Skeleton({ class: 'h-20 w-20 rounded-full' }),
                            Skeleton({ class: 'h-6 w-48' }),
                            Skeleton({ class: 'h-4 w-32' })
                        )
                    }),
                    Match({
                        get when() { return failed(); },
                        children: () => ErrorState({
                            get error() { return channels.viewFailure(); },
                            onRetry: () => void channels.refresh()
                        })
                    }),
                    Match({
                        get when() { return missing(); },
                        children: () => EmptyState({
                            icon: 'megaphone',
                            heading: true,
                            get title() { return locale.t('channels.notFound'); },
                            get lead() { return locale.t('channels.notFoundLead'); },
                            get action() { return locale.t('app.nav.chats'); },
                            to: '/app/chats',
                            class: 'py-12'
                        })
                    })
                ]
            })
        });
    });
}
